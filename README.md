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

2. **Install Claude Rewind hooks**:
   ```bash
   node install.js
   ```

3. **Test backup functionality**:
   ```bash
   node index.js backup
   ```

4. **List all sessions**:
   ```bash
   node index.js list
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

After installation, the session-end hook is automatically configured in `.claude/config.json`:

```json
{
  "hooks": {
    "session-end": "/path/to/claude-rewind/hooks/session-end.js"
  }
}
```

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
