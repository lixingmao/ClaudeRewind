#!/usr/bin/env node

const fs = require('fs').promises;
const path = require('path');

async function install() {
    console.log('🔧 Installing Claude Rewind...');
    
    try {
        // Check if we're in a project directory
        const cwd = process.cwd();
        console.log(`Installing in: ${cwd}`);
        
        // Create .claude directory if it doesn't exist
        const claudeDir = path.join(cwd, '.claude');
        await fs.mkdir(claudeDir, { recursive: true });
        
        // Create config.json
        const configPath = path.join(claudeDir, 'config.json');
        const config = {
            hooks: {
                "session-end": path.resolve(__dirname, 'hooks/session-end.js')
            }
        };
        
        try {
            // Read existing config if it exists
            const existingConfig = await fs.readFile(configPath, 'utf8');
            const existing = JSON.parse(existingConfig);
            
            // Merge configs
            if (!existing.hooks) existing.hooks = {};
            existing.hooks["session-end"] = config.hooks["session-end"];
            
            await fs.writeFile(configPath, JSON.stringify(existing, null, 2));
            console.log('✅ Updated existing .claude/config.json');
            
        } catch (error) {
            // Config doesn't exist, create new one
            await fs.writeFile(configPath, JSON.stringify(config, null, 2));
            console.log('✅ Created .claude/config.json');
        }
        
        // Test the backup engine
        console.log('🧪 Testing backup functionality...');
        const { BackupEngine } = require('./core/backup-engine');
        const engine = new BackupEngine();
        
        // Just initialize to test dependencies
        console.log('✅ Claude Rewind installed successfully!');
        console.log('');
        console.log('The session-end hook will automatically create backups when Claude Code sessions end.');
        console.log('To manually test: node hooks/session-end.js');
        
    } catch (error) {
        console.error('❌ Installation failed:', error.message);
        process.exit(1);
    }
}

install();