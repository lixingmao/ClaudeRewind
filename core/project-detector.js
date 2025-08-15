const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const { Logger } = require('../lib/logger');

const execAsync = promisify(exec);

class ProjectDetector {
    constructor() {
        this.logger = new Logger('ProjectDetector');
    }

    async detect(projectPath = '.') {
        try {
            const gitInfo = await this.detectGit(projectPath);
            if (gitInfo) {
                return {
                    type: 'git',
                    ...gitInfo
                };
            }

            // Fallback to generic project detection
            const packageInfo = await this.detectPackageManager(projectPath);
            return {
                type: 'generic',
                ...packageInfo
            };

        } catch (error) {
            this.logger.debug('Project detection failed:', error);
            return {
                type: 'unknown',
                error: error.message
            };
        }
    }

    async detectGit(projectPath) {
        try {
            const gitDir = path.join(projectPath, '.git');
            await fs.access(gitDir);

            // Get git information
            const [branch, commit, status] = await Promise.allSettled([
                this.getGitBranch(projectPath),
                this.getGitCommit(projectPath),
                this.getGitStatus(projectPath)
            ]);

            return {
                branch: branch.status === 'fulfilled' ? branch.value : 'unknown',
                commit: commit.status === 'fulfilled' ? commit.value : 'unknown',
                isDirty: status.status === 'fulfilled' ? status.value : false
            };

        } catch (error) {
            return null;
        }
    }

    async getGitBranch(projectPath) {
        try {
            const { stdout } = await execAsync('git rev-parse --abbrev-ref HEAD', {
                cwd: projectPath,
                timeout: 5000
            });
            return stdout.trim();
        } catch (error) {
            return 'unknown';
        }
    }

    async getGitCommit(projectPath) {
        try {
            const { stdout } = await execAsync('git rev-parse --short HEAD', {
                cwd: projectPath,
                timeout: 5000
            });
            return stdout.trim();
        } catch (error) {
            return 'unknown';
        }
    }

    async getGitStatus(projectPath) {
        try {
            const { stdout } = await execAsync('git status --porcelain', {
                cwd: projectPath,
                timeout: 5000
            });
            return stdout.trim().length > 0;
        } catch (error) {
            return false;
        }
    }

    async detectPackageManager(projectPath) {
        const packageManagers = [
            { file: 'package.json', type: 'npm' },
            { file: 'Cargo.toml', type: 'cargo' },
            { file: 'pyproject.toml', type: 'python' },
            { file: 'pom.xml', type: 'maven' },
            { file: 'build.gradle', type: 'gradle' },
            { file: 'go.mod', type: 'go' }
        ];

        for (const pm of packageManagers) {
            try {
                await fs.access(path.join(projectPath, pm.file));
                return {
                    packageManager: pm.type,
                    configFile: pm.file
                };
            } catch (error) {
                continue;
            }
        }

        return {
            packageManager: 'none',
            configFile: null
        };
    }
}

// Export singleton instance for convenience
const detector = new ProjectDetector();

module.exports = {
    ProjectDetector,
    detect: (projectPath) => detector.detect(projectPath)
};