/**
 * Logger Module - Debug logging với file rotation
 * Ghi log theo ngày, tự động xóa log cũ
 */

const fs = require('fs');
const path = require('path');

class Logger {
    constructor() {
        this.logsDir = path.join(__dirname, '..', 'logs');
        this.maxDays = 7; // Giữ log 7 ngày
        this.ensureLogsDir();
        this.clearCurrentLog(); // Clear log mỗi lần bot khởi động
    }

    ensureLogsDir() {
        if (!fs.existsSync(this.logsDir)) {
            fs.mkdirSync(this.logsDir, { recursive: true });
        }
    }

    /**
     * Xóa nội dung log hiện tại khi bot khởi động
     * Chỉ giữ lại log của phiên chạy gần nhất
     */
    clearCurrentLog() {
        const logFile = this.getLogFilePath();
        try {
            if (fs.existsSync(logFile)) {
                fs.writeFileSync(logFile, ''); // Clear file contents
                console.log('🗑️ Log file cleared for new session');
            }
        } catch (err) {
            console.error('Failed to clear log file:', err.message);
        }
    }

    getLogFilePath(date = new Date()) {
        const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD
        return path.join(this.logsDir, `${dateStr}.log`);
    }

    formatMessage(level, message, data = null) {
        const timestamp = new Date().toISOString();
        let log = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
        if (data) {
            if (typeof data === 'object') {
                log += '\n' + JSON.stringify(data, null, 2);
            } else {
                log += ` | ${data}`;
            }
        }
        return log;
    }

    write(level, message, data = null) {
        const logMessage = this.formatMessage(level, message, data);
        const logFile = this.getLogFilePath();

        // Console output với màu sắc
        const colors = {
            info: '\x1b[36m',   // Cyan
            warn: '\x1b[33m',   // Yellow
            error: '\x1b[31m', // Red
            debug: '\x1b[90m', // Gray
            reset: '\x1b[0m'
        };
        console.log(`${colors[level] || ''}${logMessage}${colors.reset}`);

        // Write to file
        try {
            fs.appendFileSync(logFile, logMessage + '\n');
        } catch (err) {
            console.error('Failed to write log:', err.message);
        }

        // Cleanup old logs
        this.cleanupOldLogs();
    }

    info(message, data = null) {
        this.write('info', message, data);
    }

    warn(message, data = null) {
        this.write('warn', message, data);
    }

    error(message, data = null) {
        this.write('error', message, data);
    }

    debug(message, data = null) {
        this.write('debug', message, data);
    }

    cleanupOldLogs() {
        try {
            const files = fs.readdirSync(this.logsDir);
            const now = Date.now();
            const maxAge = this.maxDays * 24 * 60 * 60 * 1000;

            for (const file of files) {
                if (!file.endsWith('.log')) continue;

                const filePath = path.join(this.logsDir, file);
                const stats = fs.statSync(filePath);

                if (now - stats.mtime.getTime() > maxAge) {
                    fs.unlinkSync(filePath);
                    console.log(`🗑️ Deleted old log: ${file}`);
                }
            }
        } catch (err) {
            // Ignore cleanup errors
        }
    }

    /**
     * Lấy log gần nhất (cho command /logs)
     * @param {number} lines - Số dòng gần nhất
     */
    getRecentLogs(lines = 50) {
        try {
            const logFile = this.getLogFilePath();
            if (!fs.existsSync(logFile)) {
                return 'Không có log hôm nay.';
            }

            const content = fs.readFileSync(logFile, 'utf-8');
            const allLines = content.trim().split('\n');
            const recentLines = allLines.slice(-lines);

            return recentLines.join('\n') || 'Log trống.';
        } catch (err) {
            return `Lỗi đọc log: ${err.message}`;
        }
    }

    /**
     * Lấy danh sách file log
     */
    getLogFiles() {
        try {
            return fs.readdirSync(this.logsDir)
                .filter(f => f.endsWith('.log'))
                .sort()
                .reverse();
        } catch (err) {
            return [];
        }
    }
}

module.exports = new Logger();
