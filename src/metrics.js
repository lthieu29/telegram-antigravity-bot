/**
 * Metrics Module - Collect and report statistics
 * Tracks messages, response times, errors, uptime
 */

const fs = require('fs');
const path = require('path');
const logger = require('./logger');

class Metrics {
    constructor() {
        this.startTime = Date.now();
        this.metricsFile = path.join(__dirname, '..', 'data', 'metrics.json');
        
        this.stats = {
            // Counters
            messagesReceived: 0,
            messagesSent: 0,
            errorsCount: 0,
            reconnectCount: 0,
            cancelledRequests: 0,
            
            // Response times (in ms)
            responseTimes: [],
            avgResponseTime: 0,
            
            // Session
            lastActivity: null,
            cdpConnections: 0,
            
            // Commands usage
            commandUsage: {}
        };
        
        this.load();
    }

    load() {
        try {
            if (fs.existsSync(this.metricsFile)) {
                const data = JSON.parse(fs.readFileSync(this.metricsFile, 'utf-8'));
                // Merge with defaults
                this.stats = { ...this.stats, ...data };
            }
        } catch (e) {
            logger.error('Failed to load metrics:', e.message);
        }
    }

    save() {
        try {
            const dir = path.dirname(this.metricsFile);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(this.metricsFile, JSON.stringify(this.stats, null, 2));
        } catch (e) {
            logger.error('Failed to save metrics:', e.message);
        }
    }

    // Record message received
    messageReceived() {
        this.stats.messagesReceived++;
        this.stats.lastActivity = new Date().toISOString();
        this.save();
    }

    // Record message sent (AI response)
    messageSent(responseTimeMs) {
        this.stats.messagesSent++;
        this.stats.responseTimes.push(responseTimeMs);
        
        // Keep only last 100 response times
        if (this.stats.responseTimes.length > 100) {
            this.stats.responseTimes = this.stats.responseTimes.slice(-100);
        }
        
        // Calculate average
        const sum = this.stats.responseTimes.reduce((a, b) => a + b, 0);
        this.stats.avgResponseTime = Math.round(sum / this.stats.responseTimes.length);
        
        this.save();
    }

    // Record error
    error(errorType = 'unknown') {
        this.stats.errorsCount++;
        this.save();
    }

    // Record reconnection
    reconnect() {
        this.stats.reconnectCount++;
        this.stats.cdpConnections++;
        this.save();
    }

    // Record cancelled request
    cancelled() {
        this.stats.cancelledRequests++;
        this.save();
    }

    // Record command usage
    command(cmd) {
        if (!this.stats.commandUsage[cmd]) {
            this.stats.commandUsage[cmd] = 0;
        }
        this.stats.commandUsage[cmd]++;
        this.save();
    }

    // Get uptime
    getUptime() {
        const upMs = Date.now() - this.startTime;
        const hours = Math.floor(upMs / 3600000);
        const mins = Math.floor((upMs % 3600000) / 60000);
        const secs = Math.floor((upMs % 60000) / 1000);
        return { hours, mins, secs, formatted: `${hours}h ${mins}m ${secs}s` };
    }

    // Get full report
    getReport() {
        const uptime = this.getUptime();
        return {
            uptime: uptime.formatted,
            uptimeMs: Date.now() - this.startTime,
            messages: {
                received: this.stats.messagesReceived,
                sent: this.stats.messagesSent,
                cancelled: this.stats.cancelledRequests
            },
            performance: {
                avgResponseTimeMs: this.stats.avgResponseTime,
                lastResponseTimes: this.stats.responseTimes.slice(-5)
            },
            errors: this.stats.errorsCount,
            reconnects: this.stats.reconnectCount,
            lastActivity: this.stats.lastActivity,
            commands: this.stats.commandUsage
        };
    }

    // Format report for Telegram
    formatReport() {
        const r = this.getReport();
        return [
            `📊 *Metrics Report*`,
            ``,
            `⏱️ Uptime: ${r.uptime}`,
            `📨 Messages: ${r.messages.received} received, ${r.messages.sent} sent`,
            `❌ Cancelled: ${r.messages.cancelled}`,
            `⚡ Avg Response: ${r.performance.avgResponseTimeMs}ms`,
            `🔄 Reconnects: ${r.reconnects}`,
            `⚠️ Errors: ${r.errors}`,
            ``,
            `📅 Last Activity: ${r.lastActivity || 'None'}`
        ].join('\n');
    }

    // Reset all stats
    reset() {
        this.stats = {
            messagesReceived: 0,
            messagesSent: 0,
            errorsCount: 0,
            reconnectCount: 0,
            cancelledRequests: 0,
            responseTimes: [],
            avgResponseTime: 0,
            lastActivity: null,
            cdpConnections: 0,
            commandUsage: {}
        };
        this.startTime = Date.now();
        this.save();
    }
}

module.exports = new Metrics();
