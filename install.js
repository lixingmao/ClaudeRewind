#!/usr/bin/env node

const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const readline = require('readline');

class ClaudeRewindInstaller {
    constructor() {
        this.packageRoot = __dirname;
        this.rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });
    }

    async ask(question) {
        return new Promise((resolve) => {
            this.rl.question(question, (answer) => {
                resolve(answer.trim());
            });
        });
    }

    async install() {
        console.log('🔧 Claude Rewind Installation Wizard');
        console.log('=====================================\n');
        
        try {
            // 选择安装范围
            const scope = await this.selectInstallationScope();
            
            if (scope === 'user') {
                await this.installUserLevel();
            } else if (scope === 'project') {
                await this.installProjectLevel();
            } else {
                console.log('❌ Installation cancelled');
                return;
            }

            // 测试安装
            await this.testInstallation();
            
            console.log('\n✅ Claude Rewind installed successfully!');
            this.showUsageInstructions(scope);

        } catch (error) {
            console.error('❌ Installation failed:', error.message);
            process.exit(1);
        } finally {
            this.rl.close();
        }
    }

    async selectInstallationScope() {
        console.log('📍 Choose installation scope:');
        console.log('');
        console.log('1. User Level    - Install for all Claude Code projects (recommended)');
        console.log('2. Project Level - Install only for current project');
        console.log('3. Cancel        - Exit installation');
        console.log('');

        while (true) {
            const choice = await this.ask('Enter your choice (1/2/3): ');
            
            switch (choice) {
                case '1':
                    return 'user';
                case '2':
                    return 'project';
                case '3':
                    return 'cancel';
                default:
                    console.log('❌ Invalid choice. Please enter 1, 2, or 3.');
            }
        }
    }

    async installUserLevel() {
        console.log('\n🌐 Installing at user level...');
        
        const homeDir = os.homedir();
        const globalClaudeDir = path.join(homeDir, '.claude');
        const globalConfigPath = path.join(globalClaudeDir, 'config.json');

        // 创建全局 .claude 目录
        await fs.mkdir(globalClaudeDir, { recursive: true });
        console.log(`✅ Created global Claude directory: ${globalClaudeDir}`);

        // 读取或创建全局配置
        let globalConfig = {
            hooks: {},
            mcpServers: {}
        };

        try {
            const existingConfig = await fs.readFile(globalConfigPath, 'utf8');
            globalConfig = { ...globalConfig, ...JSON.parse(existingConfig) };
            console.log('📖 Found existing global configuration');
        } catch (error) {
            console.log('📝 Creating new global configuration');
        }

        // 添加 hooks
        if (!globalConfig.hooks) globalConfig.hooks = {};
        globalConfig.hooks['session-end'] = path.resolve(this.packageRoot, 'hooks/session-end.js');
        globalConfig.hooks['session-start'] = path.resolve(this.packageRoot, 'hooks/session-start.js');

        // 添加 MCP 服务器
        if (!globalConfig.mcpServers) globalConfig.mcpServers = {};
        globalConfig.mcpServers['claude-rewind'] = {
            command: 'node',
            args: [path.resolve(this.packageRoot, 'mcp/server.js')]
        };

        // 保存全局配置
        await fs.writeFile(globalConfigPath, JSON.stringify(globalConfig, null, 2), 'utf8');
        console.log('✅ Updated global Claude Code configuration');

        // 询问是否要初始化当前项目
        const initProject = await this.ask('\n❓ Initialize current project? (y/N): ');
        if (initProject.toLowerCase() === 'y' || initProject.toLowerCase() === 'yes') {
            await this.initializeCurrentProject();
        }
    }

    async installProjectLevel() {
        console.log('\n📁 Installing at project level...');
        
        const cwd = process.cwd();
        const projectClaudeDir = path.join(cwd, '.claude');
        const projectConfigPath = path.join(projectClaudeDir, 'config.json');

        console.log(`Installing in: ${cwd}`);

        // 创建项目 .claude 目录
        await fs.mkdir(projectClaudeDir, { recursive: true });

        // 创建项目级别配置
        let projectConfig = {
            hooks: {},
            mcpServers: {}
        };

        try {
            const existingConfig = await fs.readFile(projectConfigPath, 'utf8');
            projectConfig = { ...projectConfig, ...JSON.parse(existingConfig) };
            console.log('📖 Found existing project configuration');
        } catch (error) {
            console.log('📝 Creating new project configuration');
        }

        // 添加 hooks
        if (!projectConfig.hooks) projectConfig.hooks = {};
        projectConfig.hooks['session-end'] = path.resolve(this.packageRoot, 'hooks/session-end.js');
        projectConfig.hooks['session-start'] = path.resolve(this.packageRoot, 'hooks/session-start.js');

        // 添加 MCP 服务器
        if (!projectConfig.mcpServers) projectConfig.mcpServers = {};
        projectConfig.mcpServers['claude-rewind'] = {
            command: 'node',
            args: [path.resolve(this.packageRoot, 'mcp/server.js')]
        };

        // 保存项目配置
        await fs.writeFile(projectConfigPath, JSON.stringify(projectConfig, null, 2), 'utf8');
        console.log('✅ Created project-level Claude Code configuration');

        // 自动初始化项目
        await this.initializeCurrentProject();
    }

    async initializeCurrentProject() {
        console.log('\n⚙️  Initializing current project...');
        
        try {
            const { ProjectInitializer } = require('./lib/project-initializer');
            const initializer = new ProjectInitializer();
            
            const results = await initializer.initializeProject();
            
            if (results.gitignoreUpdated) {
                console.log('✅ Updated .gitignore with session backup exclusions');
            }
            
            if (results.sessionDirCreated) {
                console.log('✅ Created .claude-sessions directory');
            }
            
            if (results.errors.length > 0) {
                console.log('⚠️  Some initialization steps had warnings:');
                results.errors.forEach(error => {
                    console.log(`   - ${error.type}: ${error.error}`);
                });
            }

        } catch (error) {
            console.log(`⚠️  Project initialization had issues: ${error.message}`);
        }
    }

    async testInstallation() {
        console.log('\n🧪 Testing installation...');
        
        try {
            const { BackupEngine } = require('./core/backup-engine');
            const { ProjectInitializer } = require('./lib/project-initializer');
            
            // 测试核心组件
            const engine = new BackupEngine();
            const initializer = new ProjectInitializer();
            
            // 检查项目状态
            const status = await initializer.isProjectInitialized();
            
            console.log('✅ Core components loaded successfully');
            console.log(`✅ Project initialization status: ${status.initialized ? 'Ready' : 'Needs setup'}`);
            
        } catch (error) {
            throw new Error(`Installation test failed: ${error.message}`);
        }
    }

    showUsageInstructions(scope) {
        console.log('\n📚 Usage Instructions:');
        console.log('======================');
        
        if (scope === 'user') {
            console.log('🌐 User-level installation completed');
            console.log('   - All your Claude Code projects will have Claude Rewind available');
            console.log('   - Session-start hook will auto-initialize new projects');
            console.log('   - Session-end hook will auto-backup on session completion');
        } else {
            console.log('📁 Project-level installation completed');
            console.log('   - Claude Rewind is active for this project only');
            console.log('   - Project has been initialized and configured');
        }
        
        console.log('\n🎯 Available Features:');
        console.log('   - Automatic backups: Session-end hook creates snapshots');
        console.log('   - Slash commands: /rewind:status, /rewind:list, /rewind:restore, etc.');
        console.log('   - MCP integration: Natural language backup operations');
        console.log('   - CLI interface: node <path>/index.js <command>');
        
        console.log('\n🚀 Quick Start:');
        console.log('   - Start a Claude Code session (auto-initialization)');
        console.log('   - Use /rewind:status to check system status');
        console.log('   - Use /rewind:list to see backup sessions');
        console.log('   - End session to create automatic backup');
        
        console.log('\n📖 For more information, see README.md');
    }

    async uninstall() {
        console.log('🗑️  Claude Rewind Uninstallation');
        console.log('=================================\n');
        
        const confirm = await this.ask('❓ Are you sure you want to uninstall Claude Rewind? (y/N): ');
        if (confirm.toLowerCase() !== 'y' && confirm.toLowerCase() !== 'yes') {
            console.log('❌ Uninstallation cancelled');
            return;
        }

        const scope = await this.ask('❓ Remove from (1) User level, (2) Project level, or (3) Both? (1/2/3): ');
        
        try {
            if (scope === '1' || scope === '3') {
                await this.uninstallUserLevel();
            }
            
            if (scope === '2' || scope === '3') {
                await this.uninstallProjectLevel();
            }
            
            const removeBackups = await this.ask('❓ Remove backup sessions? (y/N): ');
            if (removeBackups.toLowerCase() === 'y' || removeBackups.toLowerCase() === 'yes') {
                await this.removeBackupSessions();
            }
            
            console.log('✅ Claude Rewind uninstalled successfully');
            
        } catch (error) {
            console.error('❌ Uninstallation failed:', error.message);
        } finally {
            this.rl.close();
        }
    }

    async uninstallUserLevel() {
        const homeDir = os.homedir();
        const globalConfigPath = path.join(homeDir, '.claude', 'config.json');
        
        try {
            const configData = await fs.readFile(globalConfigPath, 'utf8');
            const config = JSON.parse(configData);
            
            // 移除 hooks
            if (config.hooks) {
                delete config.hooks['session-end'];
                delete config.hooks['session-start'];
            }
            
            // 移除 MCP 服务器
            if (config.mcpServers) {
                delete config.mcpServers['claude-rewind'];
            }
            
            await fs.writeFile(globalConfigPath, JSON.stringify(config, null, 2), 'utf8');
            console.log('✅ Removed from user-level configuration');
            
        } catch (error) {
            console.log('⚠️  User-level configuration not found or already clean');
        }
    }

    async uninstallProjectLevel() {
        const projectConfigPath = path.join(process.cwd(), '.claude', 'config.json');
        
        try {
            const configData = await fs.readFile(projectConfigPath, 'utf8');
            const config = JSON.parse(configData);
            
            // 移除 hooks
            if (config.hooks) {
                delete config.hooks['session-end'];
                delete config.hooks['session-start'];
            }
            
            // 移除 MCP 服务器
            if (config.mcpServers) {
                delete config.mcpServers['claude-rewind'];
            }
            
            await fs.writeFile(projectConfigPath, JSON.stringify(config, null, 2), 'utf8');
            console.log('✅ Removed from project-level configuration');
            
        } catch (error) {
            console.log('⚠️  Project-level configuration not found or already clean');
        }
    }

    async removeBackupSessions() {
        const sessionDir = path.join(process.cwd(), '.claude-sessions');
        
        try {
            await fs.rm(sessionDir, { recursive: true, force: true });
            console.log('✅ Removed backup sessions');
        } catch (error) {
            console.log('⚠️  No backup sessions found to remove');
        }
    }
}

// 主入口
async function main() {
    const args = process.argv.slice(2);
    const installer = new ClaudeRewindInstaller();
    
    if (args.includes('--uninstall') || args.includes('-u')) {
        await installer.uninstall();
    } else {
        await installer.install();
    }
}

if (require.main === module) {
    main().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

module.exports = { ClaudeRewindInstaller };