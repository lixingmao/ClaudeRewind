# Claude Rewind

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

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Install Claude Rewind**:
   ```bash
   node install.js
   ```
   The installation wizard will guide you through:
   - **User Level**: Install for all Claude Code projects (recommended)
   - **Project Level**: Install only for current project

3. **Test backup functionality**:
   ```bash
   node index.js backup
   ```

4. **List all sessions**:
   ```bash
   node index.js list
   ```

## Installation Options

### User-Level Installation (Recommended)

Install Claude Rewind globally for all your Claude Code projects:

```bash
node install.js
# Choose option 1: User Level
```

**Benefits:**
- Works across all your projects automatically
- Session-start hook initializes new projects
- Consistent backup behavior everywhere
- Single configuration to maintain

**Configuration Location:** `~/.claude/config.json`

### Project-Level Installation

Install Claude Rewind for the current project only:

```bash
node install.js
# Choose option 2: Project Level
```

**Benefits:**
- Project-specific configuration
- No global system changes
- Easy to share with team (commit `.claude/` directory)
- Isolated from other projects

**Configuration Location:** `./.claude/config.json`

### Uninstallation

To remove Claude Rewind:

```bash
node install.js --uninstall
```

Choose what to remove:
- User-level configuration
- Project-level configuration  
- Backup sessions (optional)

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

```bash
# Create a backup manually
node index.js backup

# List all backup sessions
node index.js list

# Restore to latest backup
node index.js restore last

# Restore to specific session
node index.js restore 2025-08-15_14-30-45_a8b9

# Get session info
node index.js info last

# Delete a session
node index.js delete 2025-08-15_14-30-45_a8b9

# Show status
node index.js status

# Install hooks
node index.js install

# Start MCP server
npm run mcp
```

## Programmatic Usage

```javascript
const { BackupEngine } = require('claude-rewind');

const engine = new BackupEngine();

// Create a backup
const result = await engine.createBackup();
console.log(`Backup created: ${result.sessionId}`);

// List sessions
const sessions = await engine.listSessions();
console.log(`Found ${sessions.length} sessions`);

// Get session metadata
const metadata = await engine.getSessionMetadata('2025-08-15_14-30-45_a8b9');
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
