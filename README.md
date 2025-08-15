# Claude Rewind

[![npm version](https://badge.fury.io/js/claude-rewind.svg)](https://badge.fury.io/js/claude-rewind)
[![npm downloads](https://img.shields.io/npm/dm/claude-rewind.svg)](https://www.npmjs.com/package/claude-rewind)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A lightweight session backup management tool for Claude Code using hardlinks for zero-disk-overhead backups.

## Features

- **Zero Disk Overhead**: Uses hardlinks when possible, falls back to copying only when necessary
- **Automatic Backups**: Integrates with Claude Code's session-end hooks
- **Git Integration**: Captures git branch, commit, and dirty status
- **Silent Operation**: Never interrupts your workflow, logs issues instead of failing
- **Cross-Platform**: Works on macOS, Linux, and Windows
- **Slash Commands**: Easy-to-use Claude Code slash commands
- **MCP Integration**: Model Context Protocol support for natural language operations
- **Conflict Detection**: Smart restore with conflict detection and resolution

## Quick Start

### 🚀 NPM Installation (Recommended)

**Global Installation:**
```bash
npm install -g claude-rewind
claude-rewind-install
```

**One-time Usage with NPX:**
```bash
npx claude-rewind-quick     # Smart auto-setup
npx claude-rewind backup    # Create backup
npx claude-rewind list      # List sessions
```

**Project-specific Installation:**
```bash
npm install claude-rewind
npx claude-rewind-install
```

### 📁 Local Development Setup

1. **Clone and install dependencies**:
   ```bash
   git clone <repository-url>
   cd claude-rewind
   npm install
   ```

2. **Run installation wizard**:
   ```bash
   node install.js
   ```

3. **Test functionality**:
   ```bash
   node index.js backup
   node index.js list
   ```

## Installation Options

### 🌐 Global Installation (Recommended)

Install Claude Rewind globally for all your Claude Code projects:

```bash
# Install globally via NPM
npm install -g claude-rewind

# Run setup wizard
claude-rewind-install
# Choose option 1: User Level
```

**Benefits:**
- Available everywhere with simple commands
- Works across all your projects automatically
- Session-start hook initializes new projects
- Consistent backup behavior everywhere
- Single configuration to maintain

**Configuration Location:** `~/.claude/config.json`

### 📁 Project-Level Installation

Install Claude Rewind for the current project only:

```bash
# Install locally
npm install claude-rewind

# Run setup wizard
npx claude-rewind-install
# Choose option 2: Project Level
```

**Benefits:**
- Project-specific configuration
- No global system changes
- Easy to share with team (commit `.claude/` directory)
- Isolated from other projects
- Version pinning per project

**Configuration Location:** `./.claude/config.json`

### ⚡ NPX Quick Setup

For immediate usage without installation:

```bash
# Smart auto-setup (detects best installation method)
npx claude-rewind-quick

# Direct usage
npx claude-rewind backup    # Create backup
npx claude-rewind list      # List sessions
npx claude-rewind status    # Check status

# Full installation wizard
npx claude-rewind-install
```

**Benefits:**
- No permanent installation required
- Perfect for trying out or one-time usage
- Automatically detects optimal configuration
- Always uses latest version

### 🗑️ Uninstallation

**Global removal:**
```bash
npm uninstall -g claude-rewind
claude-rewind-install --uninstall  # If still available
```

**Project removal:**
```bash
npm uninstall claude-rewind
npx claude-rewind-install --uninstall
```

**Manual cleanup:**
```bash
# Remove user-level config
rm -rf ~/.claude/config.json

# Remove project-level config
rm -rf ./.claude/

# Remove backup sessions (optional)
rm -rf ./.claude-sessions/
```

## How It Works

Claude Rewind automatically creates a snapshot of your project files when a Claude Code session ends. It uses hardlinks to create instant, space-efficient backups that share the same disk blocks as your original files.

### Backup Process

1. **File Scanning**: Scans your project, ignoring common directories like `node_modules`, `.git`, build outputs
2. **Hardlink Creation**: Creates hardlinks to preserve your files without using additional disk space
3. **Metadata Collection**: Captures git information, file counts, and timestamps
4. **Index Management**: Maintains a searchable index of all backup sessions

### Directory Structure

```
.claude-sessions/
├── index.json                    # Session index
├── logs/                        # Operation logs
└── 2025-08-15_14-30-45_a8b9/   # Session backup
    ├── metadata.json            # Session metadata
    └── snapshot/               # Hardlinked files
        ├── package.json
        ├── src/
        └── ...
```

## File Filtering

Claude Rewind automatically ignores:
- `node_modules/**`
- `.git/**`
- `.claude-sessions/**`
- `dist/**`, `build/**`, `target/**`
- Log files (`**/*.log`)
- Environment files (`.env`, `.env.*`)
- Temporary files (`*.tmp`, `*.temp`)
- System files (`.DS_Store`, `Thumbs.db`)

## Integration with Claude Code

Claude Rewind integrates seamlessly with Claude Code through hooks and MCP servers. After installation, hooks are automatically configured in `.claude/config.json`:

```json
{
  "hooks": {
    "session-start": "/path/to/claude-rewind/hooks/session-start.js",
    "session-end": "/path/to/claude-rewind/hooks/session-end.js"
  },
  "mcpServers": {
    "claude-rewind": {
      "command": "node",
      "args": ["/path/to/claude-rewind/mcp/server.js"]
    }
  }
}
```

### Session Hooks

#### Session-Start Hook
Automatically runs when a Claude Code session begins:
- **Project Initialization**: Sets up `.claude-sessions/` directory
- **Gitignore Management**: Adds backup exclusions to `.gitignore`
- **Configuration Check**: Ensures project is properly configured
- **Silent Operation**: Never interrupts session startup

#### Session-End Hook  
Automatically runs when a Claude Code session ends:
- **Automatic Backup**: Creates a snapshot of current project state
- **Git Integration**: Captures branch, commit, and dirty status
- **Performance Optimized**: Uses hardlinks for zero-disk-overhead
- **Error Resilience**: Continues even if some files fail to backup

### Project Initialization

When you start a Claude Code session in a new project, the session-start hook automatically:

1. **Creates `.claude-sessions/` directory** with `.gitkeep`
2. **Updates `.gitignore`** (for Git projects) with:
   ```gitignore
   # Claude Rewind session backups
   .claude-sessions/
   !.claude-sessions/.gitkeep
   ```
3. **Detects project type** and applies appropriate ignore rules
4. **Creates project configuration** if needed

This ensures every project is ready for backup without manual setup.

## Slash Commands

Claude Rewind provides convenient slash commands for use within Claude Code:

### Available Commands

- `/rewind:status` - 显示备份系统状态
- `/rewind:list [count]` - 列出最近的会话备份（默认显示10个）
- `/rewind:backup` - 手动创建当前会话备份
- `/rewind:restore <session_id>` - 恢复到指定会话（支持"last"恢复最近的）
- `/rewind:info <session_id>` - 显示指定会话的详细信息
- `/rewind:delete <session_id>` - 删除指定的备份会话

### Examples

```
/rewind:status
/rewind:list 5
/rewind:restore last
/rewind:restore 2025-08-15_14-30-45_a8b9
/rewind:backup
/rewind:info last
/rewind:delete 2025-08-15_14-30-45_a8b9
```

The slash commands are defined in `.claude/commands/rewind.md` and automatically available after installation.

## MCP (Model Context Protocol) Support

Claude Rewind includes a full MCP server for advanced integration and natural language operations.

### Setup MCP Server

Add to your Claude Code MCP configuration:

```json
{
  "mcpServers": {
    "claude-rewind": {
      "command": "node",
      "args": ["/path/to/claude-rewind/mcp/server.js"]
    }
  }
}
```

### Available MCP Tools

- `rewind_status` - Get backup system status
- `rewind_list` - List recent backup sessions
- `rewind_backup` - Create manual backup
- `rewind_restore` - Restore to specific session
- `rewind_info` - Get session details
- `rewind_delete` - Delete backup session
- `rewind_natural` - Natural language operations

### Natural Language Support

The MCP server supports natural language queries in Chinese and English:

```
"显示备份状态"
"列出最近5个备份"
"创建新备份"
"恢复到最近的备份"
"显示最近备份的详细信息"
"删除会话 2025-08-15_14-30-45_a8b9"
```

### MCP Tool Examples

```javascript
// Via MCP client
await callTool('rewind_status', {});
await callTool('rewind_list', { count: 5 });
await callTool('rewind_backup', {});
await callTool('rewind_restore', { 
  session_id: 'last', 
  force: false,
  skip_backup: false 
});
await callTool('rewind_natural', { 
  query: "显示最近3个备份" 
});
```

## CLI Commands

### 📦 After Global Installation

```bash
# Backup operations
claude-rewind backup                              # Create backup
claude-rewind list [count]                        # List sessions  
claude-rewind restore <session_id>                # Restore session
claude-rewind info <session_id>                   # Session details
claude-rewind delete <session_id>                 # Delete session
claude-rewind status                              # System status

# Installation and setup
claude-rewind-install                             # Installation wizard
claude-rewind-quick                               # Quick auto-setup
```

### ⚡ NPX Commands (No Installation Required)

```bash
# Direct usage
npx claude-rewind backup                          # Create backup
npx claude-rewind list                            # List sessions
npx claude-rewind restore last                    # Restore latest
npx claude-rewind status                          # Check status

# Setup commands
npx claude-rewind-install                         # Full setup wizard
npx claude-rewind-quick                           # Smart auto-setup
```

### 🛠️ Development Commands (Local)

```bash
# Development/local usage
node index.js backup                              # Create backup
node index.js list [count]                        # List sessions
node index.js restore <session_id>                # Restore session
node index.js info <session_id>                   # Session details
node index.js delete <session_id>                 # Delete session
node index.js status                              # System status

# Local installation
node install.js                                   # Installation wizard
node install.js --uninstall                       # Uninstall

# Development tools
npm run mcp                                        # Start MCP server
npm test                                           # Run tests
npm run lint                                       # Lint code
```

## Programmatic Usage

Claude Rewind can be integrated into your Node.js applications:

```javascript
const { BackupEngine, RestoreEngine } = require('claude-rewind');

// Initialize engines
const backupEngine = new BackupEngine();
const restoreEngine = new RestoreEngine();

// Create a backup
const backupResult = await backupEngine.createBackup();
if (backupResult.success) {
    console.log(`✅ Backup created: ${backupResult.sessionId}`);
    console.log(`Files: ${backupResult.metadata.stats.linkedFiles}`);
}

// List all sessions
const sessions = await restoreEngine.listSessions(10);
console.log(`Found ${sessions.length} recent sessions`);

// Get detailed session information
const sessionInfo = await restoreEngine.getSessionInfo('last');
console.log(`Latest session: ${sessionInfo.sessionId}`);
console.log(`Git: ${sessionInfo.git?.branch}@${sessionInfo.git?.commit}`);

// Restore to a previous session
const restoreResult = await restoreEngine.restoreSession('last');
if (restoreResult.success) {
    console.log(`✅ Restored ${restoreResult.restoreResult.restored} files`);
} else if (restoreResult.needsConfirmation) {
    console.log(`⚠️ Conflicts detected: ${restoreResult.conflicts.length}`);
    // Handle conflicts...
}

// Get system status
const status = await restoreEngine.getStatus();
console.log(`System: ${status.isInstalled ? 'Ready' : 'Not configured'}`);
console.log(`Sessions: ${status.sessionCount}`);
```

### Integration Examples

**CI/CD Pipeline:**
```javascript
// Automatic backup before deployment
const { BackupEngine } = require('claude-rewind');

async function preDeployBackup() {
    const engine = new BackupEngine();
    const result = await engine.createBackup();
    
    if (result.success) {
        process.env.BACKUP_SESSION_ID = result.sessionId;
        console.log(`Pre-deploy backup: ${result.sessionId}`);
    }
}
```

**Development Workflow:**
```javascript
// Custom backup with metadata
const engine = new BackupEngine();

// Add custom metadata collector
engine.registerMetadataCollector({
    async collect(metadata) {
        return {
            buildVersion: process.env.BUILD_VERSION,
            environment: process.env.NODE_ENV,
            customTag: 'important-milestone'
        };
    }
});

const result = await engine.createBackup();
```

## Configuration

Environment variables:
- `CLAUDE_REWIND_LOG_LEVEL`: Set to `debug` for verbose logging
- `CLAUDE_REWIND_DEBUG`: Set to enable debug console output

## Limitations

- Hardlinks only work within the same filesystem
- Files larger than 100MB are skipped by default
- Cross-device scenarios fall back to file copying
- Windows may have limited hardlink support depending on filesystem

## Troubleshooting

Check the logs in `.claude-sessions/logs/` for detailed operation information.

Common issues:
- **Permission errors**: Ensure write access to project directory
- **Cross-device errors**: Normal when project spans multiple drives
- **Large file warnings**: Files >100MB are skipped for performance

## Development

```bash
# Run tests
npm test

# Lint code
npm run lint

# Test on large projects
npm run test:large
```

## License

MIT# Test change
Another test change
