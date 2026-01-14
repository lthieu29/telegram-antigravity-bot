/**
 * History Module - Store chat history per session
 * Persist to JSON file, max N messages
 */

const fs = require('fs');
const path = require('path');
const logger = require('./logger');

class ChatHistory {
    constructor() {
        this.historyFile = path.join(__dirname, '..', 'data', 'history.json');
        this.maxMessages = 50; // Keep last 50 messages
        this.history = [];
        this.load();
    }

    /**
     * Ensure data directory exists
     */
    ensureDir() {
        const dir = path.dirname(this.historyFile);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    /**
     * Load history from file
     */
    load() {
        try {
            this.ensureDir();
            if (fs.existsSync(this.historyFile)) {
                const data = fs.readFileSync(this.historyFile, 'utf-8');
                this.history = JSON.parse(data);
                logger.info(`Loaded ${this.history.length} messages from history`);
            }
        } catch (err) {
            logger.error('Failed to load history:', err.message);
            this.history = [];
        }
    }

    /**
     * Save history to file
     */
    save() {
        try {
            this.ensureDir();
            fs.writeFileSync(this.historyFile, JSON.stringify(this.history, null, 2));
        } catch (err) {
            logger.error('Failed to save history:', err.message);
        }
    }

    /**
     * Add message to history
     * @param {string} role - 'user' or 'assistant'
     * @param {string} content - Message content
     */
    addMessage(role, content) {
        const message = {
            role,
            content: content.substring(0, 2000), // Truncate for storage
            timestamp: new Date().toISOString()
        };

        this.history.push(message);

        // Trim to max messages
        if (this.history.length > this.maxMessages) {
            this.history = this.history.slice(-this.maxMessages);
        }

        this.save();
        logger.debug(`Added ${role} message to history (total: ${this.history.length})`);
    }

    /**
     * Get recent history
     * @param {number} count - Number of messages
     */
    getRecent(count = 10) {
        return this.history.slice(-count);
    }

    /**
     * Get all history
     */
    getAll() {
        return this.history;
    }

    /**
     * Format history for display
     * @param {number} count - Number of messages
     */
    format(count = 10) {
        const messages = this.getRecent(count);
        if (messages.length === 0) {
            return 'Không có lịch sử chat.';
        }

        return messages.map((m, i) => {
            const role = m.role === 'user' ? '👤 You' : '🤖 AI';
            const time = new Date(m.timestamp).toLocaleTimeString('vi-VN');
            const content = m.content.length > 100 
                ? m.content.substring(0, 100) + '...' 
                : m.content;
            return `${i + 1}. [${time}] ${role}:\n${content}`;
        }).join('\n\n');
    }

    /**
     * Clear all history
     */
    clear() {
        this.history = [];
        this.save();
        logger.info('History cleared');
    }

    /**
     * Get message count
     */
    count() {
        return this.history.length;
    }
}

module.exports = new ChatHistory();
