const fs = require('fs');
const path = require('path');

class Logger {
    constructor(name = 'ClaudeRewind') {
        this.name = name;
        this.logLevel = process.env.CLAUDE_REWIND_LOG_LEVEL || 'info';
        this.logLevels = {
            debug: 0,
            info: 1,
            warn: 2,
            error: 3
        };
        
        this.logDir = path.join(process.cwd(), '.claude-sessions', 'logs');
        this.ensureLogDir();
    }

    ensureLogDir() {
        try {
            if (!fs.existsSync(this.logDir)) {
                fs.mkdirSync(this.logDir, { recursive: true });
            }
        } catch (error) {
            // Silent failure - don't interrupt workflow
        }
    }

    shouldLog(level) {
        return this.logLevels[level] >= this.logLevels[this.logLevel];
    }

    formatMessage(level, message, data) {
        const timestamp = new Date().toISOString();
        const prefix = `[${timestamp}] [${this.name}] ${level.toUpperCase()}:`;
        
        if (data) {
            return `${prefix} ${message} ${JSON.stringify(data)}`;
        }
        return `${prefix} ${message}`;
    }

    writeToFile(level, message, data) {
        try {
            const logFile = path.join(this.logDir, `${new Date().toISOString().split('T')[0]}.log`);
            const logMessage = this.formatMessage(level, message, data) + '\n';
            fs.appendFileSync(logFile, logMessage, { encoding: 'utf8' });
        } catch (error) {
            // Silent failure - logging should never break the workflow
        }
    }

    log(level, message, data) {
        if (!this.shouldLog(level)) {
            return;
        }

        // Always write to file
        this.writeToFile(level, message, data);

        // Console output for warn and error
        if (level === 'warn' || level === 'error') {
            const formattedMessage = this.formatMessage(level, message, data);
            if (level === 'error') {
                console.error(formattedMessage);
            } else {
                console.warn(formattedMessage);
            }
        }

        // Debug mode console output
        if (process.env.CLAUDE_REWIND_DEBUG && level === 'debug') {
            console.log(this.formatMessage(level, message, data));
        }
    }

    debug(message, data) {
        this.log('debug', message, data);
    }

    info(message, data) {
        this.log('info', message, data);
    }

    warn(message, data) {
        this.log('warn', message, data);
    }

    error(message, data) {
        this.log('error', message, data);
    }
}

module.exports = { Logger };