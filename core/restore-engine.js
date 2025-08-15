const fs = require('fs').promises;
const path = require('path');
const { Logger } = require('../lib/logger');
const { BackupEngine } = require('./backup-engine');

class RestoreEngine {
    constructor(options = {}) {
        this.sessionRoot = options.sessionRoot || '.claude-sessions';
        this.logger = new Logger('RestoreEngine');
        this.backupEngine = new BackupEngine(options);
    }

    async restoreSession(sessionId, options = {}) {
        const startTime = Date.now();
        
        try {
            // Resolve "last" to actual session ID
            if (sessionId === 'last' || sessionId === 'latest') {
                sessionId = await this.getLatestSessionId();
                if (!sessionId) {
                    throw new Error('No backup sessions found');
                }
            }

            this.logger.info(`Starting restore for session: ${sessionId}`);

            // Get session metadata
            const metadata = await this.getSessionMetadata(sessionId);
            
            // Check for conflicts before restore
            const conflicts = await this.detectConflicts(sessionId, options);
            
            if (conflicts.length > 0 && !options.force) {
                return {
                    success: false,
                    needsConfirmation: true,
                    conflicts,
                    sessionId,
                    metadata
                };
            }

            // Create backup of current state before restore
            let preRestoreBackup = null;
            if (!options.skipBackup) {
                this.logger.info('Creating pre-restore backup...');
                preRestoreBackup = await this.backupEngine.createBackup();
            }

            // Perform the restore
            const restoreResult = await this.performRestore(sessionId, options);

            const duration = Date.now() - startTime;
            this.logger.info(`Restore completed: ${sessionId} (${duration}ms)`);

            return {
                success: true,
                sessionId,
                metadata,
                restoreResult,
                preRestoreBackup: preRestoreBackup?.sessionId,
                duration
            };

        } catch (error) {
            this.logger.error(`Restore failed: ${error.message}`, error);
            return {
                success: false,
                sessionId,
                error: error.message
            };
        }
    }

    async getLatestSessionId() {
        const sessions = await this.backupEngine.listSessions();
        if (sessions.length === 0) {
            return null;
        }
        
        // Sort by timestamp descending and get the latest
        sessions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        return sessions[0].sessionId;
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

    async detectConflicts(sessionId, options = {}) {
        const conflicts = [];
        const snapshotPath = path.join(this.sessionRoot, sessionId, 'snapshot');
        
        try {
            const backupFiles = await this.getAllFilesInDirectory(snapshotPath);
            
            for (const relativePath of backupFiles) {
                const currentPath = path.join('.', relativePath);
                const backupFilePath = path.join(snapshotPath, relativePath);
                
                try {
                    const [currentStat, backupStat] = await Promise.all([
                        fs.stat(currentPath),
                        fs.stat(backupFilePath)
                    ]);
                    
                    // Check if file has been modified since backup
                    if (currentStat.mtime > backupStat.mtime) {
                        conflicts.push({
                            file: relativePath,
                            type: 'modified',
                            currentTime: currentStat.mtime,
                            backupTime: backupStat.mtime
                        });
                    }
                } catch (error) {
                    if (error.code === 'ENOENT') {
                        // File was deleted - this is usually fine for restore
                        continue;
                    }
                    this.logger.debug(`Conflict check failed for ${relativePath}: ${error.message}`);
                }
            }
            
            // Check for new files that weren't in the backup
            const currentFiles = await this.getAllFilesInCurrentDirectory();
            const backupFileSet = new Set(backupFiles);
            
            for (const currentFile of currentFiles) {
                if (!backupFileSet.has(currentFile)) {
                    conflicts.push({
                        file: currentFile,
                        type: 'new',
                        message: 'File created after backup'
                    });
                }
            }
            
        } catch (error) {
            this.logger.debug(`Conflict detection failed: ${error.message}`);
        }
        
        return conflicts;
    }

    async performRestore(sessionId, options = {}) {
        const snapshotPath = path.join(this.sessionRoot, sessionId, 'snapshot');
        const stats = {
            totalFiles: 0,
            restored: 0,
            skipped: 0,
            failed: 0,
            errors: []
        };

        try {
            const backupFiles = await this.getAllFilesInDirectory(snapshotPath);
            stats.totalFiles = backupFiles.length;

            // Process files in batches
            const batchSize = 50;
            for (let i = 0; i < backupFiles.length; i += batchSize) {
                const batch = backupFiles.slice(i, i + batchSize);
                
                const batchPromises = batch.map(async (relativePath) => {
                    return this.restoreFile(relativePath, snapshotPath, options);
                });
                
                const batchResults = await Promise.allSettled(batchPromises);
                
                batchResults.forEach((result, index) => {
                    if (result.status === 'fulfilled') {
                        const fileResult = result.value;
                        if (fileResult.success) {
                            if (fileResult.action === 'restored') {
                                stats.restored++;
                            } else {
                                stats.skipped++;
                            }
                        } else {
                            stats.failed++;
                            stats.errors.push({
                                file: batch[index],
                                error: fileResult.error
                            });
                        }
                    } else {
                        stats.failed++;
                        stats.errors.push({
                            file: batch[index],
                            error: result.reason
                        });
                    }
                });
            }

        } catch (error) {
            throw new Error(`Restore operation failed: ${error.message}`);
        }

        return stats;
    }

    async restoreFile(relativePath, snapshotPath, options = {}) {
        const sourcePath = path.join(snapshotPath, relativePath);
        const targetPath = path.join('.', relativePath);
        
        try {
            // Ensure target directory exists
            await fs.mkdir(path.dirname(targetPath), { recursive: true });
            
            // Check if file already exists and is identical
            try {
                const [sourceStat, targetStat] = await Promise.all([
                    fs.stat(sourcePath),
                    fs.stat(targetPath)
                ]);
                
                // If files are identical (same inode), skip
                if (sourceStat.ino === targetStat.ino) {
                    return { success: true, action: 'skipped', reason: 'identical' };
                }
                
                // If target is newer and we're not forcing, skip
                if (!options.force && targetStat.mtime > sourceStat.mtime) {
                    return { success: true, action: 'skipped', reason: 'newer' };
                }
                
            } catch (error) {
                // Target doesn't exist, proceed with restore
            }
            
            // Copy file from backup to current location
            await fs.copyFile(sourcePath, targetPath);
            
            return { success: true, action: 'restored' };
            
        } catch (error) {
            this.logger.debug(`Failed to restore ${relativePath}: ${error.message}`);
            return { success: false, error: error.message };
        }
    }

    async getAllFilesInDirectory(dir, fileList = [], baseDir = dir) {
        try {
            const entries = await fs.readdir(dir, { withFileTypes: true });
            
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                
                if (entry.isDirectory()) {
                    await this.getAllFilesInDirectory(fullPath, fileList, baseDir);
                } else {
                    fileList.push(path.relative(baseDir, fullPath));
                }
            }
            
        } catch (error) {
            this.logger.debug(`Cannot read directory ${dir}: ${error.message}`);
        }
        
        return fileList;
    }

    async getAllFilesInCurrentDirectory() {
        const { FileScanner } = require('../lib/file-scanner');
        const scanner = new FileScanner();
        const files = await scanner.scan('.');
        return files.map(file => file.path);
    }

    async getSessionInfo(sessionId) {
        try {
            if (sessionId === 'last' || sessionId === 'latest') {
                sessionId = await this.getLatestSessionId();
                if (!sessionId) {
                    throw new Error('No backup sessions found');
                }
            }

            const metadata = await this.getSessionMetadata(sessionId);
            const snapshotPath = path.join(this.sessionRoot, sessionId, 'snapshot');
            
            // Get snapshot statistics
            const files = await this.getAllFilesInDirectory(snapshotPath);
            
            return {
                ...metadata,
                snapshotStats: {
                    fileCount: files.length,
                    snapshotPath
                }
            };
            
        } catch (error) {
            throw new Error(`Failed to get session info: ${error.message}`);
        }
    }

    async listSessions(count = 10) {
        const sessions = await this.backupEngine.listSessions();
        
        // Sort by timestamp descending
        sessions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        
        // Limit to requested count
        return sessions.slice(0, count);
    }

    async deleteSession(sessionId) {
        return this.backupEngine.deleteSession(sessionId);
    }

    async getStatus() {
        try {
            const sessions = await this.backupEngine.listSessions();
            const sessionRoot = path.join(process.cwd(), this.sessionRoot);
            
            let totalSize = 0;
            let sessionCount = sessions.length;
            
            // Calculate total size of all sessions
            for (const session of sessions) {
                try {
                    const sessionPath = path.join(this.sessionRoot, session.sessionId);
                    const stat = await fs.stat(sessionPath);
                    totalSize += session.stats?.totalSize || 0;
                } catch (error) {
                    // Ignore errors for individual sessions
                }
            }
            
            const latestSession = sessions.length > 0 ? 
                sessions.reduce((latest, current) => 
                    new Date(current.timestamp) > new Date(latest.timestamp) ? current : latest
                ) : null;
            
            return {
                sessionCount,
                totalSize,
                sessionRoot,
                latestSession,
                isInstalled: await this.checkInstallation()
            };
            
        } catch (error) {
            throw new Error(`Failed to get status: ${error.message}`);
        }
    }

    async checkInstallation() {
        try {
            const configPath = path.join('.claude', 'config.json');
            const configData = await fs.readFile(configPath, 'utf8');
            const config = JSON.parse(configData);
            
            return !!(config.hooks && config.hooks['session-end']);
        } catch (error) {
            return false;
        }
    }
}

module.exports = { RestoreEngine };