const fs = require('fs').promises;
const path = require('path');
const { Logger } = require('./logger');

class HardlinkUtils {
    constructor() {
        this.logger = new Logger('HardlinkUtils');
    }

    async createHardlink(sourcePath, targetPath) {
        try {
            // Ensure target directory exists
            await fs.mkdir(path.dirname(targetPath), { recursive: true });
            
            // Try to create hardlink
            await fs.link(sourcePath, targetPath);
            
            return {
                success: true,
                method: 'hardlink'
            };
            
        } catch (error) {
            // Hardlink failed, try fallback strategies
            return await this.handleHardlinkFailure(sourcePath, targetPath, error);
        }
    }

    async handleHardlinkFailure(sourcePath, targetPath, originalError) {
        this.logger.debug(`Hardlink failed for ${sourcePath}: ${originalError.message}`);
        
        // Check common failure reasons and try fallbacks
        if (originalError.code === 'EXDEV') {
            // Cross-device link not permitted - different filesystems
            return await this.fallbackToCopy(sourcePath, targetPath, 'cross-device');
        }
        
        if (originalError.code === 'EPERM' || originalError.code === 'EACCES') {
            // Permission denied - filesystem doesn't support hardlinks
            return await this.fallbackToCopy(sourcePath, targetPath, 'permission');
        }
        
        if (originalError.code === 'EEXIST') {
            // Target already exists - skip
            return {
                success: false,
                reason: 'exists',
                error: originalError.message
            };
        }
        
        // Other errors - try copy as last resort
        return await this.fallbackToCopy(sourcePath, targetPath, 'unknown');
    }

    async fallbackToCopy(sourcePath, targetPath, reason) {
        try {
            // Silent copy fallback - don't log as error since it's expected
            await fs.copyFile(sourcePath, targetPath);
            
            this.logger.debug(`Fallback copy successful for ${sourcePath} (reason: ${reason})`);
            
            return {
                success: true,
                method: 'copy',
                fallbackReason: reason
            };
            
        } catch (copyError) {
            this.logger.debug(`Copy fallback failed for ${sourcePath}: ${copyError.message}`);
            
            return {
                success: false,
                reason: 'copy-failed',
                error: copyError.message
            };
        }
    }

    async batchCreateHardlinks(fileList, sourceRoot, targetRoot) {
        const results = {
            total: fileList.length,
            success: 0,
            failed: 0,
            hardlinks: 0,
            copies: 0,
            skipped: 0,
            totalSize: 0,
            errors: []
        };

        const batchSize = 50; // Process in batches to avoid overwhelming the filesystem
        
        for (let i = 0; i < fileList.length; i += batchSize) {
            const batch = fileList.slice(i, i + batchSize);
            
            const batchPromises = batch.map(async (fileInfo) => {
                const sourcePath = fileInfo.fullPath;
                const targetPath = path.join(targetRoot, fileInfo.path);
                
                const result = await this.createHardlink(sourcePath, targetPath);
                
                return {
                    file: fileInfo.path,
                    size: fileInfo.size,
                    ...result
                };
            });
            
            const batchResults = await Promise.allSettled(batchPromises);
            
            // Process batch results
            batchResults.forEach((result, index) => {
                if (result.status === 'fulfilled') {
                    const fileResult = result.value;
                    
                    if (fileResult.success) {
                        results.success++;
                        results.totalSize += fileResult.size;
                        
                        if (fileResult.method === 'hardlink') {
                            results.hardlinks++;
                        } else if (fileResult.method === 'copy') {
                            results.copies++;
                        }
                    } else {
                        if (fileResult.reason === 'exists') {
                            results.skipped++;
                        } else {
                            results.failed++;
                            results.errors.push({
                                file: fileResult.file,
                                error: fileResult.error
                            });
                        }
                    }
                } else {
                    results.failed++;
                    results.errors.push({
                        file: batch[index].path,
                        error: result.reason
                    });
                }
            });
        }
        
        this.logger.info('Batch hardlink operation completed', {
            total: results.total,
            success: results.success,
            hardlinks: results.hardlinks,
            copies: results.copies,
            failed: results.failed,
            skipped: results.skipped
        });
        
        return results;
    }

    async verifyHardlink(sourcePath, targetPath) {
        try {
            const [sourceStat, targetStat] = await Promise.all([
                fs.stat(sourcePath),
                fs.stat(targetPath)
            ]);
            
            // For true hardlinks, inode numbers should be the same
            return {
                isHardlink: sourceStat.ino === targetStat.ino,
                sourceInode: sourceStat.ino,
                targetInode: targetStat.ino,
                linkCount: sourceStat.nlink
            };
            
        } catch (error) {
            return {
                isHardlink: false,
                error: error.message
            };
        }
    }

    async getHardlinkStats(targetRoot) {
        const stats = {
            totalFiles: 0,
            hardlinks: 0,
            copies: 0,
            totalSize: 0,
            spaceSaved: 0
        };

        try {
            const files = await this.getAllFiles(targetRoot);
            
            for (const file of files) {
                const filePath = path.join(targetRoot, file);
                const stat = await fs.stat(filePath);
                
                stats.totalFiles++;
                stats.totalSize += stat.size;
                
                if (stat.nlink > 1) {
                    stats.hardlinks++;
                    stats.spaceSaved += stat.size;
                } else {
                    stats.copies++;
                }
            }
            
        } catch (error) {
            this.logger.debug('Failed to get hardlink stats:', error);
        }
        
        return stats;
    }

    async getAllFiles(dir, fileList = []) {
        try {
            const entries = await fs.readdir(dir, { withFileTypes: true });
            
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                
                if (entry.isDirectory()) {
                    await this.getAllFiles(fullPath, fileList);
                } else {
                    fileList.push(path.relative(dir, fullPath));
                }
            }
            
        } catch (error) {
            this.logger.debug(`Cannot read directory ${dir}:`, error);
        }
        
        return fileList;
    }
}

module.exports = { HardlinkUtils };