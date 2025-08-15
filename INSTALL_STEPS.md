# NPM Installation & Publishing Steps

## Quick Start for Users

### 🚀 Global Installation (Recommended)
```bash
npm install -g claude-rewind
claude-rewind-install
```

### ⚡ Try Without Installing
```bash
npx claude-rewind-quick    # Smart auto-setup
npx claude-rewind backup   # Create backup
npx claude-rewind list     # List sessions
```

### 📁 Project-Specific Installation
```bash
npm install claude-rewind
npx claude-rewind-install
```

## Publishing to NPM (For Maintainers)

### 1. Prerequisites
```bash
# Login to NPM
npm login

# Verify authentication  
npm whoami
```

### 2. Pre-publish Checks
```bash
# Ensure working directory is clean
git status

# Run tests
npm test
npm run lint

# Preview package contents
npm pack --dry-run
```

### 3. Version & Publish
```bash
# Update version (choose one)
node scripts/publish.js version patch  # 1.0.0 -> 1.0.1
node scripts/publish.js version minor  # 1.0.1 -> 1.1.0
node scripts/publish.js version major  # 1.1.0 -> 2.0.0

# Automated publish with all checks
node scripts/publish.js publish
```

### 4. Alternative Manual Publish
```bash
# Manual version bump
npm version patch

# Manual publish
npm publish

# Create git tag
git push origin --tags
```

## Post-Publication Verification

### Test Installation
```bash
# Test global installation
npm install -g claude-rewind@latest
claude-rewind --help

# Test NPX usage
npx claude-rewind@latest backup

# Test local installation
npm install claude-rewind@latest
npx claude-rewind-install
```

### Verify Package
- Check package page: https://www.npmjs.com/package/claude-rewind
- Verify badge links in README work correctly
- Test download and installation from fresh environment

## Available NPM Commands After Publication

Users will have access to these commands:

### Global Installation Commands
```bash
claude-rewind backup                    # Create backup
claude-rewind list [count]              # List sessions
claude-rewind restore <session_id>      # Restore session
claude-rewind info <session_id>         # Session info
claude-rewind delete <session_id>       # Delete session
claude-rewind status                    # System status

claude-rewind-install                   # Setup wizard
claude-rewind-quick                     # Quick auto-setup
```

### NPX Commands (No Installation)
```bash
npx claude-rewind backup               # Direct usage
npx claude-rewind list                 # List sessions
npx claude-rewind restore last         # Restore latest
npx claude-rewind status               # Check status

npx claude-rewind-install              # Full setup wizard
npx claude-rewind-quick                 # Smart auto-setup
```

## Package Structure

The published NPM package includes:

```
claude-rewind@1.0.0
├── .claude/                   # Default configuration templates
│   ├── commands/rewind.md     # Slash command definitions
│   └── config.json            # Template configuration
├── bin/                       # NPX-specific scripts
│   └── quick-install.js       # Quick setup script
├── core/                      # Core backup/restore engines
│   ├── backup-engine.js       # Backup functionality
│   ├── project-detector.js    # Project type detection
│   └── restore-engine.js      # Restore functionality
├── hooks/                     # Claude Code integration
│   ├── session-start.js       # Auto project initialization
│   └── session-end.js         # Auto backup creation
├── lib/                       # Utility libraries
│   ├── file-scanner.js        # File scanning and filtering
│   ├── hardlink-utils.js      # Hardlink operations
│   ├── logger.js              # Logging functionality
│   └── project-initializer.js # Project setup utilities
├── mcp/                       # MCP server implementation
│   └── server.js              # Natural language interface
├── scripts/                   # Publishing and maintenance
│   └── publish.js             # Automated publishing
├── index.js                   # Main CLI interface
├── install.js                 # Interactive installation wizard
├── package.json               # NPM package configuration
└── README.md                  # User documentation
```

Total package size: ~31KB compressed, ~138KB unpacked

## Troubleshooting

### Publishing Issues
- **Authentication Error**: Run `npm login` and verify with `npm whoami`
- **Version Exists**: Update version with `npm version patch`
- **Test Failures**: Fix issues before publishing, or use `--force` (not recommended)

### Installation Issues
- **Permission Errors**: Use `sudo npm install -g` or configure npm prefix
- **NPX Not Found**: Update npm with `npm install -g npm@latest`
- **Command Not Found**: Ensure npm bin directory is in PATH

### Package Issues
- **Large Size**: Review `.npmignore` to exclude unnecessary files
- **Missing Files**: Check `package.json` `files` array includes all needed directories
- **Broken Installation**: Test with `npm pack` and manual installation first