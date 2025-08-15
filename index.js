#!/usr/bin/env node

const { BackupEngine } = require('./core/backup-engine');
const { RestoreEngine } = require('./core/restore-engine');

// Export main classes for programmatic use
module.exports = {
    BackupEngine,
    RestoreEngine,
    FileScanner: require('./lib/file-scanner').FileScanner,
    HardlinkUtils: require('./lib/hardlink-utils').HardlinkUtils,
    Logger: require('./lib/logger').Logger,
    ProjectDetector: require('./core/project-detector').ProjectDetector
};

// CLI functionality when run directly
if (require.main === module) {
    const args = process.argv.slice(2);
    const command = args[0];
    
    async function main() {
        const backupEngine = new BackupEngine();
        const restoreEngine = new RestoreEngine();
        
        switch (command) {
            case 'backup':
                console.log('Creating backup...');
                const result = await backupEngine.createBackup();
                if (result.success) {
                    console.log(`✅ Backup created: ${result.sessionId}`);
                } else {
                    console.error(`❌ Backup failed: ${result.error}`);
                    process.exit(1);
                }
                break;
                
            case 'list':
                const count = args[1] ? parseInt(args[1]) : 10;
                const sessions = await restoreEngine.listSessions(count);
                if (sessions.length === 0) {
                    console.log('No backup sessions found.');
                } else {
                    console.log(`Found ${sessions.length} sessions:`);
                    sessions.forEach((session, index) => {
                        const time = new Date(session.timestamp).toLocaleString();
                        console.log(`  ${index + 1}. ${session.sessionId} - ${time} (${session.stats.linkedFiles} files)`);
                    });
                }
                break;
                
            case 'restore':
                const sessionId = args[1];
                if (!sessionId) {
                    console.error('❌ Please specify session ID or "last"');
                    process.exit(1);
                }
                console.log(`Restoring session: ${sessionId}...`);
                const restoreResult = await restoreEngine.restoreSession(sessionId);
                if (restoreResult.success) {
                    console.log(`✅ Restored: ${restoreResult.sessionId}`);
                    console.log(`  Files restored: ${restoreResult.restoreResult.restored}`);
                    console.log(`  Files skipped: ${restoreResult.restoreResult.skipped}`);
                } else if (restoreResult.needsConfirmation) {
                    console.log(`⚠️  Conflicts detected:`);
                    restoreResult.conflicts.forEach(conflict => {
                        console.log(`  - ${conflict.file} (${conflict.type})`);
                    });
                    console.log('Use "restore --force" to override conflicts.');
                } else {
                    console.error(`❌ Restore failed: ${restoreResult.error}`);
                    process.exit(1);
                }
                break;
                
            case 'info':
                const infoSessionId = args[1] || 'last';
                try {
                    const info = await restoreEngine.getSessionInfo(infoSessionId);
                    const time = new Date(info.timestamp).toLocaleString();
                    console.log(`Session: ${info.sessionId}`);
                    console.log(`Time: ${time}`);
                    console.log(`Project: ${info.projectType}`);
                    console.log(`Files: ${info.stats.linkedFiles}/${info.stats.totalFiles}`);
                    if (info.git) {
                        console.log(`Git: ${info.git.branch}@${info.git.commit}${info.git.isDirty ? ' (dirty)' : ''}`);
                    }
                } catch (error) {
                    console.error(`❌ ${error.message}`);
                    process.exit(1);
                }
                break;
                
            case 'delete':
                const deleteSessionId = args[1];
                if (!deleteSessionId) {
                    console.error('❌ Please specify session ID to delete');
                    process.exit(1);
                }
                const deleteResult = await restoreEngine.deleteSession(deleteSessionId);
                if (deleteResult.success) {
                    console.log(`✅ Deleted session: ${deleteSessionId}`);
                } else {
                    console.error(`❌ Delete failed: ${deleteResult.error}`);
                    process.exit(1);
                }
                break;
                
            case 'status':
                try {
                    const status = await restoreEngine.getStatus();
                    console.log(`Status: ${status.isInstalled ? 'Installed' : 'Not installed'}`);
                    console.log(`Sessions: ${status.sessionCount}`);
                    console.log(`Storage: ${status.sessionRoot}`);
                    if (status.latestSession) {
                        const latestTime = new Date(status.latestSession.timestamp).toLocaleString();
                        console.log(`Latest: ${status.latestSession.sessionId} (${latestTime})`);
                    }
                } catch (error) {
                    console.error(`❌ ${error.message}`);
                    process.exit(1);
                }
                break;
                
            case 'install':
                require('./install.js');
                break;
                
            default:
                console.log('Claude Rewind - Session backup tool for Claude Code');
                console.log('');
                console.log('Commands:');
                console.log('  backup                    - Create a backup of the current session');
                console.log('  list [count]              - List recent sessions (default: 10)');
                console.log('  restore <session_id>      - Restore to specific session ("last" for latest)');
                console.log('  info <session_id>         - Show session details ("last" for latest)');
                console.log('  delete <session_id>       - Delete a backup session');
                console.log('  status                    - Show backup system status');
                console.log('  install                   - Install Claude Rewind hooks');
                console.log('');
                console.log('Examples:');
                console.log('  node index.js backup');
                console.log('  node index.js list 5');
                console.log('  node index.js restore last');
                console.log('  node index.js info last');
        }
    }
    
    main().catch(error => {
        console.error('Error:', error.message);
        process.exit(1);
    });
}