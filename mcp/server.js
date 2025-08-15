#!/usr/bin/env node

const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { CallToolRequestSchema, ListToolsRequestSchema } = require('@modelcontextprotocol/sdk/types.js');

const { BackupEngine } = require('../core/backup-engine');
const { RestoreEngine } = require('../core/restore-engine');
const { Logger } = require('../lib/logger');

class ClaudeRewindMCPServer {
    constructor() {
        this.server = new Server(
            {
                name: 'claude-rewind',
                version: '1.0.0',
            },
            {
                capabilities: {
                    tools: {},
                    resources: {}
                },
            }
        );

        this.backupEngine = new BackupEngine();
        this.restoreEngine = new RestoreEngine();
        this.logger = new Logger('MCPServer');

        this.setupHandlers();
    }

    setupHandlers() {
        // List available tools
        this.server.setRequestHandler(ListToolsRequestSchema, async () => {
            return {
                tools: [
                    {
                        name: 'rewind_status',
                        description: '显示备份系统状态和统计信息',
                        inputSchema: {
                            type: 'object',
                            properties: {},
                            required: []
                        }
                    },
                    {
                        name: 'rewind_list',
                        description: '列出最近的会话备份',
                        inputSchema: {
                            type: 'object',
                            properties: {
                                count: {
                                    type: 'number',
                                    description: '显示的备份数量',
                                    default: 10
                                }
                            },
                            required: []
                        }
                    },
                    {
                        name: 'rewind_backup',
                        description: '手动创建当前会话的备份',
                        inputSchema: {
                            type: 'object',
                            properties: {},
                            required: []
                        }
                    },
                    {
                        name: 'rewind_restore',
                        description: '恢复到指定的备份会话',
                        inputSchema: {
                            type: 'object',
                            properties: {
                                session_id: {
                                    type: 'string',
                                    description: '会话ID，或使用"last"恢复最近的备份'
                                },
                                force: {
                                    type: 'boolean',
                                    description: '强制恢复，忽略冲突检测',
                                    default: false
                                },
                                skip_backup: {
                                    type: 'boolean',
                                    description: '跳过恢复前的自动备份',
                                    default: false
                                }
                            },
                            required: ['session_id']
                        }
                    },
                    {
                        name: 'rewind_info',
                        description: '显示指定备份会话的详细信息',
                        inputSchema: {
                            type: 'object',
                            properties: {
                                session_id: {
                                    type: 'string',
                                    description: '会话ID，或使用"last"查看最近的备份'
                                }
                            },
                            required: ['session_id']
                        }
                    },
                    {
                        name: 'rewind_delete',
                        description: '删除指定的备份会话',
                        inputSchema: {
                            type: 'object',
                            properties: {
                                session_id: {
                                    type: 'string',
                                    description: '要删除的会话ID'
                                }
                            },
                            required: ['session_id']
                        }
                    },
                    {
                        name: 'rewind_natural',
                        description: '使用自然语言操作备份系统',
                        inputSchema: {
                            type: 'object',
                            properties: {
                                query: {
                                    type: 'string',
                                    description: '自然语言查询，如"显示最近3个备份"、"恢复到昨天的备份"等'
                                }
                            },
                            required: ['query']
                        }
                    }
                ]
            };
        });

        // Handle tool calls
        this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
            const { name, arguments: args } = request.params;

            try {
                switch (name) {
                    case 'rewind_status':
                        return await this.handleStatus();
                    
                    case 'rewind_list':
                        return await this.handleList(args);
                    
                    case 'rewind_backup':
                        return await this.handleBackup();
                    
                    case 'rewind_restore':
                        return await this.handleRestore(args);
                    
                    case 'rewind_info':
                        return await this.handleInfo(args);
                    
                    case 'rewind_delete':
                        return await this.handleDelete(args);
                    
                    case 'rewind_natural':
                        return await this.handleNaturalLanguage(args);
                    
                    default:
                        throw new Error(`Unknown tool: ${name}`);
                }
            } catch (error) {
                this.logger.error(`Tool ${name} failed:`, error);
                return {
                    content: [
                        {
                            type: 'text',
                            text: `❌ 操作失败: ${error.message}`
                        }
                    ]
                };
            }
        });
    }

    async handleStatus() {
        const status = await this.restoreEngine.getStatus();
        
        const formatSize = (bytes) => {
            if (bytes === 0) return '0 B';
            const units = ['B', 'KB', 'MB', 'GB'];
            let size = bytes;
            let unit = 0;
            while (size >= 1024 && unit < units.length - 1) {
                size /= 1024;
                unit++;
            }
            return `${size.toFixed(1)} ${units[unit]}`;
        };

        let statusText = `## 📊 Claude Rewind 状态\n\n`;
        statusText += `**安装状态**: ${status.isInstalled ? '✅ 已安装' : '❌ 未安装'}\n`;
        statusText += `**备份数量**: ${status.sessionCount}\n`;
        statusText += `**总大小**: ${formatSize(status.totalSize)}\n`;
        statusText += `**存储位置**: ${status.sessionRoot}\n\n`;

        if (status.latestSession) {
            const latestTime = new Date(status.latestSession.timestamp).toLocaleString('zh-CN');
            statusText += `**最近备份**:\n`;
            statusText += `- 会话ID: ${status.latestSession.sessionId}\n`;
            statusText += `- 时间: ${latestTime}\n`;
            statusText += `- 文件数: ${status.latestSession.stats.linkedFiles}\n`;
            if (status.latestSession.git) {
                statusText += `- Git: ${status.latestSession.git.branch}@${status.latestSession.git.commit}\n`;
            }
        }

        return {
            content: [
                {
                    type: 'text',
                    text: statusText
                }
            ]
        };
    }

    async handleList(args = {}) {
        const count = args.count || 10;
        const sessions = await this.restoreEngine.listSessions(count);

        if (sessions.length === 0) {
            return {
                content: [
                    {
                        type: 'text',
                        text: '📝 没有找到备份会话'
                    }
                ]
            };
        }

        let listText = `## 📋 最近 ${sessions.length} 个备份会话\n\n`;
        
        sessions.forEach((session, index) => {
            const time = new Date(session.timestamp).toLocaleString('zh-CN');
            listText += `**${index + 1}. ${session.sessionId}**\n`;
            listText += `- 时间: ${time}\n`;
            listText += `- 文件数: ${session.stats.linkedFiles}/${session.stats.totalFiles}\n`;
            if (session.git) {
                listText += `- Git: ${session.git.branch}@${session.git.commit}${session.git.isDirty ? ' (有修改)' : ''}\n`;
            }
            listText += '\n';
        });

        return {
            content: [
                {
                    type: 'text',
                    text: listText
                }
            ]
        };
    }

    async handleBackup() {
        const result = await this.backupEngine.createBackup();

        if (result.success) {
            const formatSize = (bytes) => {
                if (bytes === 0) return '0 B';
                const units = ['B', 'KB', 'MB', 'GB'];
                let size = bytes;
                let unit = 0;
                while (size >= 1024 && unit < units.length - 1) {
                    size /= 1024;
                    unit++;
                }
                return `${size.toFixed(1)} ${units[unit]}`;
            };

            let backupText = `## ✅ 备份创建成功\n\n`;
            backupText += `**会话ID**: ${result.sessionId}\n`;
            backupText += `**文件数**: ${result.metadata.stats.linkedFiles}/${result.metadata.stats.totalFiles}\n`;
            backupText += `**大小**: ${formatSize(result.metadata.stats.totalSize)}\n`;
            backupText += `**用时**: ${result.duration}ms\n`;
            
            if (result.metadata.stats.hardlinks > 0) {
                backupText += `**硬链接**: ${result.metadata.stats.hardlinks}, **复制**: ${result.metadata.stats.copies}\n`;
            }
            
            if (result.metadata.git) {
                backupText += `**Git**: ${result.metadata.git.branch}@${result.metadata.git.commit}${result.metadata.git.isDirty ? ' (有修改)' : ''}\n`;
            }

            return {
                content: [
                    {
                        type: 'text',
                        text: backupText
                    }
                ]
            };
        } else {
            return {
                content: [
                    {
                        type: 'text',
                        text: `❌ 备份失败: ${result.error}`
                    }
                ]
            };
        }
    }

    async handleRestore(args) {
        const { session_id, force = false, skip_backup = false } = args;
        
        const result = await this.restoreEngine.restoreSession(session_id, {
            force,
            skipBackup: skip_backup
        });

        if (result.success) {
            let restoreText = `## ✅ 恢复成功\n\n`;
            restoreText += `**会话ID**: ${result.sessionId}\n`;
            restoreText += `**恢复文件**: ${result.restoreResult.restored}\n`;
            restoreText += `**跳过文件**: ${result.restoreResult.skipped}\n`;
            restoreText += `**失败文件**: ${result.restoreResult.failed}\n`;
            restoreText += `**用时**: ${result.duration}ms\n`;
            
            if (result.preRestoreBackup) {
                restoreText += `**恢复前备份**: ${result.preRestoreBackup}\n`;
            }

            if (result.restoreResult.errors.length > 0) {
                restoreText += `\n**警告**:\n`;
                result.restoreResult.errors.forEach(error => {
                    restoreText += `- ${error.file}: ${error.error}\n`;
                });
            }

            return {
                content: [
                    {
                        type: 'text',
                        text: restoreText
                    }
                ]
            };
        } else if (result.needsConfirmation) {
            let conflictText = `## ⚠️ 检测到冲突\n\n`;
            conflictText += `以下文件可能会被覆盖:\n\n`;
            
            result.conflicts.forEach(conflict => {
                if (conflict.type === 'modified') {
                    conflictText += `- **${conflict.file}** (已修改)\n`;
                } else if (conflict.type === 'new') {
                    conflictText += `- **${conflict.file}** (新文件)\n`;
                }
            });
            
            conflictText += `\n要强制恢复，请使用 \`force: true\` 参数。`;

            return {
                content: [
                    {
                        type: 'text',
                        text: conflictText
                    }
                ]
            };
        } else {
            return {
                content: [
                    {
                        type: 'text',
                        text: `❌ 恢复失败: ${result.error}`
                    }
                ]
            };
        }
    }

    async handleInfo(args) {
        const { session_id } = args;
        
        const info = await this.restoreEngine.getSessionInfo(session_id);
        const time = new Date(info.timestamp).toLocaleString('zh-CN');

        const formatSize = (bytes) => {
            if (bytes === 0) return '0 B';
            const units = ['B', 'KB', 'MB', 'GB'];
            let size = bytes;
            let unit = 0;
            while (size >= 1024 && unit < units.length - 1) {
                size /= 1024;
                unit++;
            }
            return `${size.toFixed(1)} ${units[unit]}`;
        };

        let infoText = `## 📄 会话详情\n\n`;
        infoText += `**会话ID**: ${info.sessionId}\n`;
        infoText += `**时间**: ${time}\n`;
        infoText += `**项目类型**: ${info.projectType}\n`;
        infoText += `**文件数**: ${info.stats.linkedFiles}/${info.stats.totalFiles}\n`;
        infoText += `**大小**: ${formatSize(info.stats.totalSize)}\n`;
        infoText += `**硬链接**: ${info.stats.hardlinks}, **复制**: ${info.stats.copies}\n`;
        
        if (info.stats.failedFiles > 0) {
            infoText += `**失败**: ${info.stats.failedFiles}\n`;
        }
        
        if (info.git) {
            infoText += `\n**Git 信息**:\n`;
            infoText += `- 分支: ${info.git.branch}\n`;
            infoText += `- 提交: ${info.git.commit}\n`;
            infoText += `- 状态: ${info.git.isDirty ? '有未提交修改' : '干净'}\n`;
        }

        return {
            content: [
                {
                    type: 'text',
                    text: infoText
                }
            ]
        };
    }

    async handleDelete(args) {
        const { session_id } = args;
        
        const result = await this.restoreEngine.deleteSession(session_id);

        if (result.success) {
            return {
                content: [
                    {
                        type: 'text',
                        text: `✅ 已删除会话: ${session_id}`
                    }
                ]
            };
        } else {
            return {
                content: [
                    {
                        type: 'text',
                        text: `❌ 删除失败: ${result.error}`
                    }
                ]
            };
        }
    }

    async handleNaturalLanguage(args) {
        const { query } = args;
        
        // 简单的自然语言解析
        const lowerQuery = query.toLowerCase();
        
        try {
            // 状态查询
            if (lowerQuery.includes('状态') || lowerQuery.includes('status')) {
                return await this.handleStatus();
            }
            
            // 列表查询
            if (lowerQuery.includes('列表') || lowerQuery.includes('list') || lowerQuery.includes('显示')) {
                const countMatch = lowerQuery.match(/(\d+)/);
                const count = countMatch ? parseInt(countMatch[1]) : 10;
                return await this.handleList({ count });
            }
            
            // 备份操作
            if (lowerQuery.includes('备份') || lowerQuery.includes('backup')) {
                return await this.handleBackup();
            }
            
            // 恢复操作
            if (lowerQuery.includes('恢复') || lowerQuery.includes('restore')) {
                if (lowerQuery.includes('最近') || lowerQuery.includes('last') || lowerQuery.includes('latest')) {
                    return await this.handleRestore({ session_id: 'last' });
                }
                // 尝试提取会话ID
                const sessionMatch = lowerQuery.match(/([0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{2}-[0-9]{2}-[0-9]{2}_[a-z0-9]+)/);
                if (sessionMatch) {
                    return await this.handleRestore({ session_id: sessionMatch[1] });
                }
                return await this.handleRestore({ session_id: 'last' });
            }
            
            // 信息查询
            if (lowerQuery.includes('信息') || lowerQuery.includes('详情') || lowerQuery.includes('info')) {
                if (lowerQuery.includes('最近') || lowerQuery.includes('last')) {
                    return await this.handleInfo({ session_id: 'last' });
                }
                const sessionMatch = lowerQuery.match(/([0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{2}-[0-9]{2}-[0-9]{2}_[a-z0-9]+)/);
                if (sessionMatch) {
                    return await this.handleInfo({ session_id: sessionMatch[1] });
                }
                return await this.handleInfo({ session_id: 'last' });
            }
            
            // 删除操作
            if (lowerQuery.includes('删除') || lowerQuery.includes('delete')) {
                const sessionMatch = lowerQuery.match(/([0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{2}-[0-9]{2}-[0-9]{2}_[a-z0-9]+)/);
                if (sessionMatch) {
                    return await this.handleDelete({ session_id: sessionMatch[1] });
                }
                throw new Error('请指定要删除的会话ID');
            }
            
            // 默认显示帮助
            return {
                content: [
                    {
                        type: 'text',
                        text: `## 🤖 Claude Rewind 自然语言支持\n\n支持的操作:\n- "显示状态" - 查看系统状态\n- "显示最近5个备份" - 列出备份\n- "创建备份" - 手动备份\n- "恢复到最近的备份" - 恢复操作\n- "显示最近备份的信息" - 查看详情\n- "删除会话 [ID]" - 删除备份\n\n您的查询: "${query}"\n未能识别，请尝试更具体的表达。`
                    }
                ]
            };
            
        } catch (error) {
            return {
                content: [
                    {
                        type: 'text',
                        text: `❌ 处理查询失败: ${error.message}`
                    }
                ]
            };
        }
    }

    async run() {
        const transport = new StdioServerTransport();
        await this.server.connect(transport);
        
        this.logger.info('Claude Rewind MCP Server started');
    }
}

// Start server if run directly
if (require.main === module) {
    const server = new ClaudeRewindMCPServer();
    server.run().catch(error => {
        console.error('MCP Server error:', error);
        process.exit(1);
    });
}

module.exports = { ClaudeRewindMCPServer };