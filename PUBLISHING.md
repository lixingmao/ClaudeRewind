# Claude Rewind NPM Publishing Guide

This guide covers how to publish Claude Rewind to NPM and make it available for users worldwide.

## Prerequisites

1. **NPM Account**: Create an account at [npmjs.com](https://www.npmjs.com)
2. **NPM CLI**: Ensure npm is installed and up to date
3. **Authentication**: Log into npm from CLI

```bash
# Login to NPM
npm login

# Verify authentication
npm whoami
```

## Publishing Process

### 1. Pre-publish Preparation

```bash
# Ensure all changes are committed
git add .
git commit -m "Prepare for NPM release"

# Run tests to ensure everything works
npm test
npm run lint

# Check package contents
npm pack --dry-run
```

### 2. Version Management

Update version using semantic versioning:

```bash
# Patch version (1.0.0 -> 1.0.1) - bug fixes
node scripts/publish.js version patch

# Minor version (1.0.1 -> 1.1.0) - new features
node scripts/publish.js version minor

# Major version (1.1.0 -> 2.0.0) - breaking changes
node scripts/publish.js version major
```

### 3. Automated Publishing

Use the automated publish script:

```bash
# Run complete publishing workflow
node scripts/publish.js publish
```

This script will:
- ✅ Verify NPM authentication
- ✅ Check git working directory is clean
- ✅ Validate package.json
- ✅ Check version doesn't already exist
- ✅ Run tests and linting
- ✅ Validate package contents
- ✅ Publish to NPM
- ✅ Create and push git tags

### 4. Manual Publishing (Alternative)

If you prefer manual control:

```bash
# Final verification
npm pack --dry-run

# Publish to NPM
npm publish

# Create git tag
git tag v$(node -p "require('./package.json').version")
git push origin --tags
```

## Post-Publication

### 1. Verify Publication

```bash
# Check package on NPM
npm view claude-rewind

# Test global installation
npm install -g claude-rewind
claude-rewind --help
```

### 2. Test Installation Methods

```bash
# Test NPX usage
npx claude-rewind status

# Test installation wizard
npx claude-rewind-install

# Test quick setup
npx claude-rewind-quick
```

### 3. Update Documentation

Update any references to installation instructions:
- README.md installation section
- Documentation websites
- GitHub releases

## NPM Package Structure

The published package includes:

```
claude-rewind/
├── core/                  # Core backup and restore engines
├── hooks/                 # Claude Code integration hooks
├── mcp/                   # MCP server implementation
├── lib/                   # Utility libraries
├── bin/                   # Executable scripts
├── .claude/               # Default configuration templates
├── index.js               # Main entry point
├── install.js             # Installation wizard
└── README.md              # User documentation
```

## Available Commands After Installation

Users can access these commands after installation:

```bash
# Main CLI
claude-rewind backup
claude-rewind list
claude-rewind restore last

# Installation wizard
claude-rewind-install

# Quick setup (via npx)
claude-rewind-quick
```

## NPX Support

Claude Rewind supports three NPX usage patterns:

### 1. Direct Commands
```bash
npx claude-rewind backup    # Create backup
npx claude-rewind list      # List sessions
npx claude-rewind status    # Check status
```

### 2. Installation Wizard
```bash
npx claude-rewind-install   # Run full setup wizard
```

### 3. Quick Setup
```bash
npx claude-rewind-quick     # Smart auto-setup
```

## Troubleshooting

### Publishing Issues

**Authentication Error:**
```bash
npm login
npm whoami  # Verify
```

**Version Already Exists:**
```bash
node scripts/publish.js version patch  # Increment version
```

**Test Failures:**
```bash
npm test            # Run tests
npm run lint        # Check linting
```

### Package Issues

**Missing Files:**
- Check `package.json` `files` array
- Review `.npmignore` for exclusions
- Use `npm pack --dry-run` to preview

**Large Package Size:**
- Review `.npmignore` to exclude unnecessary files
- Check for accidentally included dependencies

## Best Practices

1. **Always test before publishing**
   - Run full test suite
   - Test on clean environment
   - Verify installation process

2. **Use semantic versioning**
   - Patch: Bug fixes
   - Minor: New features (backward compatible)
   - Major: Breaking changes

3. **Document changes**
   - Update README.md
   - Maintain CHANGELOG.md
   - Tag releases with descriptions

4. **Monitor after release**
   - Check NPM download stats
   - Monitor GitHub issues
   - Respond to user feedback

## Release Checklist

- [ ] All tests passing
- [ ] Linting clean
- [ ] Version updated appropriately
- [ ] README.md updated
- [ ] Git working directory clean
- [ ] NPM authentication verified
- [ ] Package contents validated
- [ ] Published successfully
- [ ] Git tags created and pushed
- [ ] Installation tested
- [ ] NPX commands tested
- [ ] Documentation updated