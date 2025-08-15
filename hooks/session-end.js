#!/usr/bin/env node

const { BackupEngine } = require('../core/backup-engine');

async function main() {
    console.log('🔄 Claude Rewind: Creating session backup...');
    
    const engine = new BackupEngine();
    const result = await engine.createBackup();
    
    if (result.success) {
        console.log(`✅ Backup completed: ${result.sessionId}`);
        console.log(`   Files: ${result.metadata.stats.linkedFiles}/${result.metadata.stats.totalFiles}`);
        console.log(`   Size: ${formatSize(result.metadata.stats.totalSize)}`);
        
        if (result.metadata.stats.hardlinks > 0) {
            console.log(`   Hardlinks: ${result.metadata.stats.hardlinks}, Copies: ${result.metadata.stats.copies}`);
        }
        
        if (result.metadata.git) {
            console.log(`   Git: ${result.metadata.git.branch}@${result.metadata.git.commit}${result.metadata.git.isDirty ? ' (dirty)' : ''}`);
        }
    } else {
        console.error(`❌ Backup failed: ${result.error}`);
        process.exit(1);
    }
}

function formatSize(bytes) {
    if (bytes === 0) return '0 B';
    
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unit = 0;
    
    while (size >= 1024 && unit < units.length - 1) {
        size /= 1024;
        unit++;
    }
    
    return `${size.toFixed(1)} ${units[unit]}`;
}

// Execute
main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});