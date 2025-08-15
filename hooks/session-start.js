#!/usr/bin/env node

const { ProjectInitializer } = require('../lib/project-initializer');
const { Logger } = require('../lib/logger');

async function main() {
    const logger = new Logger('SessionStart');
    
    try {
        console.log('🚀 Claude Rewind: Initializing project session...');
        
        const initializer = new ProjectInitializer();
        
        // 检查项目是否已初始化
        const status = await initializer.isProjectInitialized();
        
        if (status.initialized) {
            console.log('✅ Project already initialized');
            logger.info('Project already initialized, skipping setup');
            return;
        }

        // 初始化项目
        console.log('⚙️  Setting up Claude Rewind for this project...');
        const results = await initializer.initializeProject();
        
        // 报告结果
        if (results.gitignoreUpdated) {
            console.log('✅ Updated .gitignore with session backup exclusions');
        }
        
        if (results.sessionDirCreated) {
            console.log('✅ Created .claude-sessions directory');
        }
        
        if (results.errors.length > 0) {
            console.log('⚠️  Some initialization steps had issues:');
            results.errors.forEach(error => {
                console.log(`   - ${error.type}: ${error.error}`);
            });
        } else {
            console.log('✅ Project initialization completed successfully');
        }
        
        // 提供使用提示
        console.log('\n💡 Claude Rewind is now active for this project:');
        console.log('   - Automatic backups on session end');
        console.log('   - Use /rewind:* slash commands');
        console.log('   - Session files stored in .claude-sessions/');

    } catch (error) {
        console.error('❌ Session initialization failed:', error.message);
        logger.error('Session start hook failed:', error);
        
        // 不要因为初始化失败而中断会话
        // 静默失败是 Claude Rewind 的设计原则
        process.exit(0);
    }
}

// 执行初始化
main().catch(error => {
    console.error('Fatal error during session start:', error);
    // 静默失败
    process.exit(0);
});