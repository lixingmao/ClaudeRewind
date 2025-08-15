const fs = require('fs').promises;
const path = require('path');
const { Logger } = require('./logger');

class ProjectInitializer {
    constructor() {
        this.logger = new Logger('ProjectInitializer');
        this.sessionDirName = '.claude-sessions';
        this.gitignoreEntries = [
            '',
            '# Claude Rewind session backups',
            '.claude-sessions/',
            '!.claude-sessions/.gitkeep'
        ];
    }

    /**
     * 初始化项目级别的 Claude Rewind 配置
     */
    async initializeProject(projectPath = '.') {
        try {
            this.logger.info('Starting project initialization...');
            
            const results = {
                gitignoreUpdated: false,
                sessionDirCreated: false,
                errors: []
            };

            // 1. 检查并更新 .gitignore
            try {
                const gitignoreResult = await this.ensureGitignoreEntries(projectPath);
                results.gitignoreUpdated = gitignoreResult.updated;
            } catch (error) {
                results.errors.push({ type: 'gitignore', error: error.message });
                this.logger.warn('Failed to update .gitignore:', error);
            }

            // 2. 创建会话目录和 .gitkeep
            try {
                const sessionDirResult = await this.ensureSessionDirectory(projectPath);
                results.sessionDirCreated = sessionDirResult.created;
            } catch (error) {
                results.errors.push({ type: 'sessionDir', error: error.message });
                this.logger.warn('Failed to create session directory:', error);
            }

            // 3. 检查项目类型和特殊配置
            try {
                await this.detectAndConfigureProjectType(projectPath);
            } catch (error) {
                results.errors.push({ type: 'projectConfig', error: error.message });
                this.logger.warn('Failed to configure project type:', error);
            }

            this.logger.info('Project initialization completed', results);
            return results;

        } catch (error) {
            this.logger.error('Project initialization failed:', error);
            throw error;
        }
    }

    /**
     * 检查并更新 .gitignore 文件
     */
    async ensureGitignoreEntries(projectPath) {
        const gitignorePath = path.join(projectPath, '.gitignore');
        
        try {
            // 检查是否存在 .git 目录
            const gitDirPath = path.join(projectPath, '.git');
            try {
                await fs.access(gitDirPath);
            } catch (error) {
                // 不是 Git 项目，跳过 .gitignore 处理
                this.logger.debug('Not a git project, skipping .gitignore update');
                return { updated: false, reason: 'not_git_project' };
            }

            let gitignoreContent = '';
            let gitignoreExists = false;

            // 读取现有的 .gitignore
            try {
                gitignoreContent = await fs.readFile(gitignorePath, 'utf8');
                gitignoreExists = true;
            } catch (error) {
                if (error.code !== 'ENOENT') {
                    throw error;
                }
                // .gitignore 不存在，将创建新的
            }

            // 检查是否已经包含我们的条目
            const hasClaudeSessionsEntry = gitignoreContent.includes('.claude-sessions/');
            
            if (hasClaudeSessionsEntry) {
                this.logger.debug('.gitignore already contains Claude Rewind entries');
                return { updated: false, reason: 'already_exists' };
            }

            // 添加我们的条目
            const newContent = gitignoreExists 
                ? gitignoreContent + '\n' + this.gitignoreEntries.join('\n')
                : this.gitignoreEntries.slice(1).join('\n'); // 跳过第一个空行

            await fs.writeFile(gitignorePath, newContent, 'utf8');
            
            this.logger.info('.gitignore updated with Claude Rewind entries');
            return { updated: true };

        } catch (error) {
            this.logger.error('Failed to update .gitignore:', error);
            throw new Error(`Failed to update .gitignore: ${error.message}`);
        }
    }

    /**
     * 确保会话目录存在
     */
    async ensureSessionDirectory(projectPath) {
        const sessionDirPath = path.join(projectPath, this.sessionDirName);
        const gitkeepPath = path.join(sessionDirPath, '.gitkeep');

        try {
            // 检查目录是否存在
            try {
                const stat = await fs.stat(sessionDirPath);
                if (stat.isDirectory()) {
                    // 目录存在，检查 .gitkeep
                    try {
                        await fs.access(gitkeepPath);
                    } catch (error) {
                        // .gitkeep 不存在，创建它
                        await fs.writeFile(gitkeepPath, '# This file ensures the .claude-sessions directory is tracked by git\n', 'utf8');
                    }
                    return { created: false, reason: 'already_exists' };
                }
            } catch (error) {
                if (error.code !== 'ENOENT') {
                    throw error;
                }
            }

            // 创建目录
            await fs.mkdir(sessionDirPath, { recursive: true });
            
            // 创建 .gitkeep 文件
            await fs.writeFile(gitkeepPath, '# This file ensures the .claude-sessions directory is tracked by git\n', 'utf8');
            
            this.logger.info(`Created session directory: ${sessionDirPath}`);
            return { created: true };

        } catch (error) {
            this.logger.error('Failed to create session directory:', error);
            throw new Error(`Failed to create session directory: ${error.message}`);
        }
    }

    /**
     * 检测并配置项目类型
     */
    async detectAndConfigureProjectType(projectPath) {
        const detector = require('../core/project-detector');
        const projectInfo = await detector.detect(projectPath);

        // 根据项目类型添加特殊的忽略规则
        const specialIgnores = this.getProjectTypeIgnores(projectInfo.type);
        
        if (specialIgnores.length > 0) {
            await this.addSpecialIgnoreRules(projectPath, specialIgnores);
        }

        this.logger.debug(`Project type detected: ${projectInfo.type}`);
        return projectInfo;
    }

    /**
     * 获取特定项目类型的忽略规则
     */
    getProjectTypeIgnores(projectType) {
        const ignoreRules = {
            npm: [
                'node_modules/',
                'npm-debug.log*',
                '.npm'
            ],
            python: [
                '__pycache__/',
                '*.pyc',
                '*.pyo',
                '.pytest_cache/',
                'venv/',
                'env/'
            ],
            cargo: [
                'target/',
                'Cargo.lock'
            ],
            go: [
                'vendor/',
                '*.exe',
                '*.test'
            ],
            maven: [
                'target/',
                '*.jar',
                '*.war'
            ],
            gradle: [
                'build/',
                '.gradle/',
                'gradle-wrapper.jar'
            ]
        };

        return ignoreRules[projectType] || [];
    }

    /**
     * 添加特殊的忽略规则到 Claude Rewind 配置
     */
    async addSpecialIgnoreRules(projectPath, ignoreRules) {
        // 这里可以创建项目级别的配置文件
        const configPath = path.join(projectPath, '.claude-rewind.json');
        
        let config = {
            ignore: [],
            projectType: null,
            createdAt: new Date().toISOString()
        };

        try {
            const existingConfig = await fs.readFile(configPath, 'utf8');
            config = { ...config, ...JSON.parse(existingConfig) };
        } catch (error) {
            // 配置文件不存在，使用默认配置
        }

        // 合并忽略规则
        const existingIgnores = new Set(config.ignore);
        ignoreRules.forEach(rule => existingIgnores.add(rule));
        config.ignore = Array.from(existingIgnores);

        await fs.writeFile(configPath, JSON.stringify(config, null, 2), 'utf8');
        this.logger.debug(`Updated project config with ${ignoreRules.length} ignore rules`);
    }

    /**
     * 检查项目是否已初始化
     */
    async isProjectInitialized(projectPath = '.') {
        const sessionDirPath = path.join(projectPath, this.sessionDirName);
        const gitignorePath = path.join(projectPath, '.gitignore');

        try {
            // 检查会话目录及其内容
            let sessionDirExists = false;
            try {
                await fs.access(sessionDirPath);
                // 目录存在，检查是否有 .gitkeep 文件（表示正确初始化）
                await fs.access(path.join(sessionDirPath, '.gitkeep'));
                sessionDirExists = true;
            } catch (error) {
                sessionDirExists = false;
            }
            
            // 检查 .gitignore（如果是 Git 项目）
            let gitignoreOk = true;
            try {
                await fs.access(path.join(projectPath, '.git'));
                // 是 Git 项目，检查 .gitignore
                try {
                    const gitignoreContent = await fs.readFile(gitignorePath, 'utf8');
                    gitignoreOk = gitignoreContent.includes('.claude-sessions/');
                } catch (gitignoreError) {
                    // .gitignore 不存在或无法读取
                    gitignoreOk = false;
                }
            } catch (error) {
                // 不是 Git 项目
                gitignoreOk = true; // 对于非 Git 项目，这不是必需的
            }

            return {
                initialized: sessionDirExists && gitignoreOk,
                sessionDirExists,
                gitignoreOk
            };

        } catch (error) {
            this.logger.error('Failed to check initialization status:', error);
            return {
                initialized: false,
                sessionDirExists: false,
                gitignoreOk: false,
                error: error.message
            };
        }
    }
}

module.exports = { ProjectInitializer };