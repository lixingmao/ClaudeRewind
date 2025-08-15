const fs = require('fs').promises;
const path = require('path');
const { Logger } = require('./logger');

class FileScanner {
    constructor(options = {}) {
        this.logger = new Logger('FileScanner');
        
        // Default ignore patterns
        this.defaultIgnore = [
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
            '*.temp',
            '.next/**',
            '.nuxt/**',
            '.vscode/**',
            '.idea/**',
            '__pycache__/**',
            '*.pyc',
            '*.pyo',
            '.pytest_cache/**',
            'coverage/**',
            '.coverage',
            'Thumbs.db'
        ];
        
        this.ignore = [...this.defaultIgnore, ...(options.ignore || [])];
        this.customFilters = options.customFilters || [];
        this.maxFileSize = options.maxFileSize || 100 * 1024 * 1024; // 100MB
    }

    async scan(rootPath = '.') {
        const files = [];
        const stats = {
            totalScanned: 0,
            totalIncluded: 0,
            totalSkipped: 0,
            totalSize: 0
        };

        try {
            await this.scanDirectory(rootPath, files, stats);
            this.logger.info('File scan completed', stats);
            return files;
        } catch (error) {
            this.logger.error('File scan failed:', error);
            return [];
        }
    }

    async scanDirectory(dirPath, files, stats, relativePath = '') {
        try {
            const entries = await fs.readdir(dirPath, { withFileTypes: true });
            
            for (const entry of entries) {
                const fullPath = path.join(dirPath, entry.name);
                const relPath = path.join(relativePath, entry.name);
                
                stats.totalScanned++;
                
                // Check ignore patterns
                if (this.shouldIgnore(relPath)) {
                    stats.totalSkipped++;
                    continue;
                }
                
                if (entry.isDirectory()) {
                    await this.scanDirectory(fullPath, files, stats, relPath);
                } else if (entry.isFile()) {
                    const fileInfo = await this.processFile(fullPath, relPath);
                    if (fileInfo) {
                        files.push(fileInfo);
                        stats.totalIncluded++;
                        stats.totalSize += fileInfo.size;
                    } else {
                        stats.totalSkipped++;
                    }
                }
            }
        } catch (error) {
            this.logger.debug(`Cannot read directory ${dirPath}:`, error);
        }
    }

    async processFile(fullPath, relativePath) {
        try {
            const stat = await fs.stat(fullPath);
            
            // Skip large files
            if (stat.size > this.maxFileSize) {
                this.logger.debug(`Skipping large file: ${relativePath} (${stat.size} bytes)`);
                return null;
            }
            
            const fileInfo = {
                path: relativePath,
                fullPath: fullPath,
                size: stat.size,
                mtime: stat.mtime,
                mode: stat.mode
            };
            
            // Apply custom filters
            for (const filter of this.customFilters) {
                if (!filter(fileInfo)) {
                    return null;
                }
            }
            
            return fileInfo;
            
        } catch (error) {
            this.logger.debug(`Cannot process file ${fullPath}:`, error);
            return null;
        }
    }

    shouldIgnore(filePath) {
        const normalizedPath = filePath.replace(/\\/g, '/');
        
        for (const pattern of this.ignore) {
            if (this.matchesPattern(normalizedPath, pattern)) {
                return true;
            }
        }
        
        return false;
    }

    matchesPattern(filePath, pattern) {
        // Convert glob pattern to regex
        const regexPattern = pattern
            .replace(/\./g, '\\.')
            .replace(/\*\*/g, '.*')
            .replace(/\*/g, '[^/]*')
            .replace(/\?/g, '[^/]');
        
        const regex = new RegExp(`^${regexPattern}$`);
        return regex.test(filePath);
    }

    addIgnorePattern(pattern) {
        this.ignore.push(pattern);
    }

    addCustomFilter(filter) {
        this.customFilters.push(filter);
    }
}

module.exports = { FileScanner };