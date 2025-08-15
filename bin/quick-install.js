#!/usr/bin/env node

/**
 * Claude Rewind Quick Install Script
 * 
 * This script provides a streamlined installation experience for npx users.
 * It automatically detects the best installation method and configures Claude Rewind.
 */

const fs = require('fs').promises;
const path = require('path');
const os = require('os');

class QuickInstaller {
    constructor() {
        // Get the actual package installation directory
        this.packageRoot = path.resolve(__dirname, '..');
        this.isNpxInstall = process.env.npm_command === 'exec' || process.env.npm_config_cache;
    }

    async install() {
        console.log('🚀 Claude Rewind Quick Install');
        console.log('==============================\n');

        try {
            // Check if running via npx
            if (this.isNpxInstall) {
                console.log('📦 Detected npx installation');
                await this.handleNpxInstall();
            } else {
                console.log('📁 Detected local installation');
                await this.handleLocalInstall();
            }

        } catch (error) {
            console.error('❌ Quick installation failed:', error.message);
            console.log('\n🔧 Fallback: Try manual installation with:');
            console.log('   npm install -g claude-rewind');
            console.log('   claude-rewind-install');
            process.exit(1);
        }
    }

    async handleNpxInstall() {
        console.log('\n💡 NPX Quick Setup:');
        console.log('Since you\'re using npx, we recommend installing globally for best experience.\n');

        // For npx users, recommend global installation
        console.log('📋 Recommended installation steps:');
        console.log('');
        console.log('1. Install globally:');
        console.log('   npm install -g claude-rewind');
        console.log('');
        console.log('2. Run setup wizard:');
        console.log('   claude-rewind-install');
        console.log('');
        console.log('3. Or quick project setup:');
        console.log('   npx claude-rewind backup    # Create a backup');
        console.log('   npx claude-rewind list      # List sessions');
        console.log('   npx claude-rewind status    # Check status');
        console.log('');

        // Still offer to set up current project
        const setupCurrent = await this.askYesNo('Set up current project now? (y/N): ');
        if (setupCurrent) {
            await this.setupCurrentProject();
        }
    }

    async handleLocalInstall() {
        console.log('Setting up Claude Rewind...\n');
        
        // For local installations, run the full installer
        const { ClaudeRewindInstaller } = require('../install.js');
        const installer = new ClaudeRewindInstaller();
        
        // Skip interactive mode for quick install, use smart defaults
        await this.smartInstall(installer);
    }

    async smartInstall(installer) {
        console.log('🤖 Smart installation mode (auto-detecting best options)...\n');

        // Check if this looks like a user's home directory project
        const cwd = process.cwd();
        const homeDir = os.homedir();
        const isInHomeProject = cwd.startsWith(homeDir) && cwd.includes('projects') || cwd.includes('workspace') || cwd.includes('dev');

        if (isInHomeProject) {
            console.log('📁 Detected development workspace - using user-level installation');
            await installer.installUserLevel();
        } else {
            console.log('🏗️  Detected project directory - using project-level installation');
            await installer.installProjectLevel();
        }

        await installer.testInstallation();
        
        console.log('\n✅ Claude Rewind quick installation completed!');
        console.log('\n🎯 Quick start:');
        console.log('   claude-rewind backup     # Create backup');
        console.log('   claude-rewind list       # List sessions');
        console.log('   claude-rewind status     # Check status');
    }

    async setupCurrentProject() {
        try {
            const { ProjectInitializer } = require('../lib/project-initializer');
            const initializer = new ProjectInitializer();
            
            console.log('⚙️  Setting up current project...');
            const results = await initializer.initializeProject();
            
            if (results.gitignoreUpdated) {
                console.log('✅ Updated .gitignore');
            }
            
            if (results.sessionDirCreated) {
                console.log('✅ Created .claude-sessions directory');
            }
            
            if (results.errors.length === 0) {
                console.log('✅ Project setup completed');
            }

        } catch (error) {
            console.log(`⚠️  Project setup had issues: ${error.message}`);
        }
    }

    async askYesNo(question) {
        // Simple yes/no without readline for npx compatibility
        return false; // Default to no for non-interactive environments
    }
}

// Main execution
async function main() {
    const installer = new QuickInstaller();
    await installer.install();
}

if (require.main === module) {
    main().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

module.exports = { QuickInstaller };