/**
 * Health Check Module - HTTP endpoint for monitoring
 * Returns bot status, CDP connection, and basic metrics
 */

const http = require('http');
const config = require('./config');
const antigravity = require('./antigravity');
const metrics = require('./metrics');
const logger = require('./logger');

class HealthCheck {
    constructor() {
        this.server = null;
        this.port = config.healthPort || 8080;
    }

    start() {
        this.server = http.createServer((req, res) => {
            // CORS headers
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Content-Type', 'application/json');

            if (req.url === '/health' || req.url === '/') {
                this.handleHealth(res);
            } else if (req.url === '/metrics') {
                this.handleMetrics(res);
            } else if (req.url === '/ready') {
                this.handleReady(res);
            } else {
                res.writeHead(404);
                res.end(JSON.stringify({ error: 'Not found' }));
            }
        });

        this.server.listen(this.port, () => {
            logger.info(`Health check server running on http://localhost:${this.port}`);
            console.log(`🏥 Health: http://localhost:${this.port}/health`);
        });

        this.server.on('error', (err) => {
            logger.error('Health server error:', err.message);
        });
    }

    handleHealth(res) {
        const health = {
            status: 'ok',
            timestamp: new Date().toISOString(),
            uptime: metrics.getUptime().formatted,
            cdp: {
                connected: antigravity.isConnected,
                endpoint: config.cdpUrl
            },
            version: '2.0.0'
        };

        res.writeHead(200);
        res.end(JSON.stringify(health, null, 2));
    }

    handleMetrics(res) {
        const report = metrics.getReport();
        res.writeHead(200);
        res.end(JSON.stringify(report, null, 2));
    }

    handleReady(res) {
        // Returns 200 if CDP connected, 503 otherwise
        if (antigravity.isConnected) {
            res.writeHead(200);
            res.end(JSON.stringify({ ready: true }));
        } else {
            res.writeHead(503);
            res.end(JSON.stringify({ ready: false, reason: 'CDP not connected' }));
        }
    }

    stop() {
        if (this.server) {
            this.server.close();
            logger.info('Health check server stopped');
        }
    }
}

module.exports = new HealthCheck();
