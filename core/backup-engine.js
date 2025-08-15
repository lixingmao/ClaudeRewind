const fs = require('fs').promises;
const path = require('path');
const { HardlinkUtils } = require('../lib/hardlink-utils');
const { FileScanner } = require('../lib/file-scanner');
const { Logger } = require('../lib/logger');

class BackupEngine {
    constructor(options = {}) {
        this.sessionRoot = options.sessionRoot || '.claude-sessions';
        this.maxRetries = options.maxRetries || 3;
        this.logger = new Logger('BackupEngine');
        
        // Extension points
        this.fileFilters = [];
        this.metadataCollectors = [];
        this.lifecycleHooks = {};
    }

    async createBackup() {
        const sessionId = this.generateSessionId();
        const startTime = Date.now();
        
        try {
            await this.triggerHook('beforeBackup', { sessionId });
            
            const sessionPath = await this.initializeSession(sessionId);
            const files = await this.scanProjectFiles();
            const snapshot = await this.createSnapshot(sessionPath, files);
            const metadata = await this.collectMetadata(sessionId, snapshot);
            
            await this.saveMetadata(sessionPath, metadata);
            await this.updateIndex(metadata);
            
            await this.triggerHook('afterBackup', { sessionId, metadata });
            
            const duration = Date.now() - startTime;
            this.logger.info(`Backup completed: ${sessionId} (${duration}ms)`);
            
            return {
                success: true,
                sessionId,
                metadata,
                duration
            };
            
        } catch (error) {
            this.logger.error(`Backup failed: ${error.message}`, error);
            await this.triggerHook('backupFailed', { sessionId, error });
            
            return {
                success: false,
                sessionId,
                error: error.message
            };
        }
    }

    generateSessionId() {
        const timestamp = new Date()
            .toISOString()
            .replace(/[:.]/g, '-')
            .replace('T', '_')
            .slice(0, -5);
        
        const randomSuffix = Math.random().toString(36).substring(2, 6);
        return `${timestamp}_${randomSuffix}`;
    }

    async initializeSession(sessionId) {
        const sessionPath = path.join(this.sessionRoot, sessionId);
        
        try {
            await fs.mkdir(sessionPath, { recursive: true });
            await fs.mkdir(path.join(sessionPath, 'snapshot'), { recursive: true });
            
            this.logger.debug(`Session initialized: ${sessionPath}`);
            return sessionPath;
            
        } catch (error) {
            throw new Error(`Failed to initialize session: ${error.message}`);
        }
    }

    async scanProjectFiles() {
        const scanner = new FileScanner({
            ignore: [
                'node_modules/**',
                '.git/**',
                '.claude-sessions/**',
                '**/*.log',
                '.DS_Store',
                'dist/**',
                'build/**',
                'target/**',
                '.env',
                '.env.*',
                '*.tmp',
                '*.temp'
            ],
            customFilters: this.fileFilters
        });
        
        return scanner.scan('.');
    }

    async createSnapshot(sessionPath, files) {
        const snapshotDir = path.join(sessionPath, 'snapshot');
        const utils = new HardlinkUtils();
        
        const results = await utils.batchCreateHardlinks(files, '.', snapshotDir);
        
        this.logger.info('Snapshot created', {
            sessionPath,
            totalFiles: results.total,
            hardlinks: results.hardlinks,
            copies: results.copies,
            failed: results.failed
        });
        
        return results;
    }

    async collectMetadata(sessionId, snapshot) {
        const detector = require('./project-detector');
        const projectInfo = await detector.detect();
        
        const metadata = {
            sessionId,
            timestamp: new Date().toISOString(),
            projectType: projectInfo.type,
            stats: {
                totalFiles: snapshot.total,
                linkedFiles: snapshot.success,
                failedFiles: snapshot.failed,
                skippedFiles: snapshot.skipped,
                totalSize: snapshot.totalSize,
                hardlinks: snapshot.hardlinks,
                copies: snapshot.copies
            }
        };
        
        if (projectInfo.type === 'git') {
            metadata.git = {
                branch: projectInfo.branch,
                commit: projectInfo.commit,
                isDirty: projectInfo.isDirty
            };
        }
        
        // Apply custom metadata collectors
        for (const collector of this.metadataCollectors) {
            try {
                const customData = await collector.collect(metadata);
                Object.assign(metadata, customData);
            } catch (error) {
                this.logger.warn('Metadata collector failed:', error);
            }
        }
        
        return metadata;
    }

    async saveMetadata(sessionPath, metadata) {
        const metadataPath = path.join(sessionPath, 'metadata.json');
        
        try {
            await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2), 'utf8');
            this.logger.debug(`Metadata saved: ${metadataPath}`);
        } catch (error) {
            throw new Error(`Failed to save metadata: ${error.message}`);
        }
    }

    async updateIndex(metadata) {
        const indexPath = path.join(this.sessionRoot, 'index.json');
        
        try {
            let index = [];
            
            try {
                const indexData = await fs.readFile(indexPath, 'utf8');
                index = JSON.parse(indexData);
            } catch (error) {
                // Index doesn't exist yet, start with empty array
            }
            
            // Add new session to index
            index.push({
                sessionId: metadata.sessionId,
                timestamp: metadata.timestamp,
                projectType: metadata.projectType,
                stats: metadata.stats,
                git: metadata.git
            });
            
            // Keep only last 50 sessions
            if (index.length > 50) {
                index = index.slice(-50);
            }
            
            await fs.writeFile(indexPath, JSON.stringify(index, null, 2), 'utf8');
            this.logger.debug('Index updated');
            
        } catch (error) {
            this.logger.warn('Failed to update index:', error);
        }
    }

    // Extension methods
    registerFileFilter(filter) {
        this.fileFilters.push(filter);
    }

    registerMetadataCollector(collector) {
        this.metadataCollectors.push(collector);
    }

    registerHook(name, callback) {
        if (!this.lifecycleHooks[name]) {
            this.lifecycleHooks[name] = [];
        }
        this.lifecycleHooks[name].push(callback);
    }

    async triggerHook(name, data) {
        const hooks = this.lifecycleHooks[name] || [];
        for (const hook of hooks) {
            try {
                await hook(data);
            } catch (error) {
                this.logger.warn(`Hook ${name} failed:`, error);
            }
        }
    }

    // Utility methods
    async listSessions() {
        const indexPath = path.join(this.sessionRoot, 'index.json');
        
        try {
            const indexData = await fs.readFile(indexPath, 'utf8');
            return JSON.parse(indexData);
        } catch (error) {
            return [];
        }
    }

    async getSessionMetadata(sessionId) {
        const metadataPath = path.join(this.sessionRoot, sessionId, 'metadata.json');
        
        try {
            const metadataData = await fs.readFile(metadataPath, 'utf8');
            return JSON.parse(metadataData);
        } catch (error) {
            throw new Error(`Session not found: ${sessionId}`);
        }
    }

    async deleteSession(sessionId) {
        const sessionPath = path.join(this.sessionRoot, sessionId);
        
        try {
            await fs.rm(sessionPath, { recursive: true, force: true });
            
            // Update index
            const indexPath = path.join(this.sessionRoot, 'index.json');
            try {
                const indexData = await fs.readFile(indexPath, 'utf8');
                const index = JSON.parse(indexData);
                const filteredIndex = index.filter(session => session.sessionId !== sessionId);
                await fs.writeFile(indexPath, JSON.stringify(filteredIndex, null, 2), 'utf8');
            } catch (error) {
                this.logger.warn('Failed to update index after deletion:', error);
            }
            
            this.logger.info(`Session deleted: ${sessionId}`);
            return { success: true };
            
        } catch (error) {
            this.logger.error(`Failed to delete session ${sessionId}:`, error);
            return { success: false, error: error.message };
        }
    }
}

module.exports = { BackupEngine };