#!/usr/bin/env node

/**
 * NPM Publishing Script for Claude Rewind
 * 
 * This script automates the publishing process with proper checks and validations.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

class PublishManager {
    constructor() {
        this.packagePath = path.join(__dirname, '..', 'package.json');
        this.package = JSON.parse(fs.readFileSync(this.packagePath, 'utf8'));
    }

    async publish() {
        console.log('📦 Claude Rewind NPM Publishing');
        console.log('===============================\n');

        try {
            await this.prePublishChecks();
            await this.runTests();
            await this.buildPackage();
            await this.publishToNpm();
            await this.postPublishTasks();

        } catch (error) {
            console.error('❌ Publishing failed:', error.message);
            process.exit(1);
        }
    }

    async prePublishChecks() {
        console.log('🔍 Pre-publish checks...');

        // Check if logged into npm
        try {
            execSync('npm whoami', { stdio: 'pipe' });
            console.log('✅ NPM authentication verified');
        } catch (error) {
            throw new Error('Not logged into NPM. Run: npm login');
        }

        // Check git status
        try {
            const gitStatus = execSync('git status --porcelain', { encoding: 'utf8' });
            if (gitStatus.trim()) {
                throw new Error('Git working directory not clean. Commit changes first.');
            }
            console.log('✅ Git working directory clean');
        } catch (error) {
            if (!error.message.includes('not clean')) {
                console.log('⚠️  Not a git repository or git not available');
            } else {
                throw error;
            }
        }

        // Check package.json fields
        const requiredFields = ['name', 'version', 'description', 'main', 'license'];
        for (const field of requiredFields) {
            if (!this.package[field]) {
                throw new Error(`Missing required field in package.json: ${field}`);
            }
        }
        console.log('✅ Package.json validation passed');

        // Check if version already exists
        try {
            execSync(`npm view ${this.package.name}@${this.package.version}`, { stdio: 'pipe' });
            throw new Error(`Version ${this.package.version} already exists. Update version first.`);
        } catch (error) {
            if (!error.message.includes('already exists')) {
                console.log(`✅ Version ${this.package.version} is available`);
            } else {
                throw error;
            }
        }
    }

    async runTests() {
        console.log('\n🧪 Running tests...');
        
        try {
            execSync('npm test', { stdio: 'inherit' });
            console.log('✅ All tests passed');
        } catch (error) {
            throw new Error('Tests failed. Fix issues before publishing.');
        }

        // Run linting
        try {
            execSync('npm run lint', { stdio: 'inherit' });
            console.log('✅ Linting passed');
        } catch (error) {
            console.log('⚠️  Linting issues detected (continuing anyway)');
        }
    }

    async buildPackage() {
        console.log('\n📦 Building package...');

        // Dry run to check what would be published
        try {
            const output = execSync('npm pack --dry-run', { encoding: 'utf8' });
            console.log('✅ Package contents validated');
            console.log('\nFiles to be published:');
            output.split('\n')
                .filter(line => line.startsWith('npm notice'))
                .forEach(line => console.log('  ' + line.replace('npm notice ', '')));
        } catch (error) {
            throw new Error('Package build validation failed');
        }
    }

    async publishToNpm() {
        console.log('\n🚀 Publishing to NPM...');

        try {
            // Publish with public access (for scoped packages)
            const publishCmd = this.package.name.startsWith('@') 
                ? 'npm publish --access public'
                : 'npm publish';
                
            execSync(publishCmd, { stdio: 'inherit' });
            console.log(`✅ Successfully published ${this.package.name}@${this.package.version}`);

        } catch (error) {
            throw new Error('NPM publish failed');
        }
    }

    async postPublishTasks() {
        console.log('\n🎉 Post-publish tasks...');

        // Tag the release if in git repo
        try {
            const tagName = `v${this.package.version}`;
            execSync(`git tag ${tagName}`, { stdio: 'pipe' });
            execSync(`git push origin ${tagName}`, { stdio: 'pipe' });
            console.log(`✅ Created and pushed git tag: ${tagName}`);
        } catch (error) {
            console.log('⚠️  Could not create git tag (not critical)');
        }

        console.log('\n🎊 Publishing completed successfully!');
        console.log('\n📋 Next steps:');
        console.log(`   • Verify package: https://www.npmjs.com/package/${this.package.name}`);
        console.log('   • Test installation: npm install -g claude-rewind');
        console.log('   • Update documentation if needed');
        console.log('   • Announce the release');
    }

    // Utility method to update version
    static updateVersion(versionType = 'patch') {
        console.log(`🔄 Updating version (${versionType})...`);
        
        try {
            execSync(`npm version ${versionType}`, { stdio: 'inherit' });
            console.log('✅ Version updated');
        } catch (error) {
            console.error('❌ Version update failed:', error.message);
            process.exit(1);
        }
    }
}

// CLI interface
async function main() {
    const args = process.argv.slice(2);
    const command = args[0];

    if (command === 'version') {
        const versionType = args[1] || 'patch';
        PublishManager.updateVersion(versionType);
    } else if (command === 'publish') {
        const publisher = new PublishManager();
        await publisher.publish();
    } else {
        console.log('📦 Claude Rewind Publishing Scripts');
        console.log('');
        console.log('Usage:');
        console.log('  node scripts/publish.js version [major|minor|patch]  # Update version');
        console.log('  node scripts/publish.js publish                      # Publish to NPM');
        console.log('');
        console.log('Examples:');
        console.log('  node scripts/publish.js version patch  # 1.0.0 -> 1.0.1');
        console.log('  node scripts/publish.js version minor  # 1.0.1 -> 1.1.0');
        console.log('  node scripts/publish.js publish        # Publish current version');
    }
}

if (require.main === module) {
    main().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

module.exports = { PublishManager };