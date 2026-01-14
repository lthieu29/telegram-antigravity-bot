/**
 * PM2 Ecosystem Configuration
 * For production deployment with auto-restart and monitoring
 * 
 * Usage:
 *   pm2 start ecosystem.config.js
 *   pm2 logs telegram-antigravity
 *   pm2 stop telegram-antigravity
 *   pm2 restart telegram-antigravity
 *   pm2 startup  # Enable auto-start on boot
 */

module.exports = {
    apps: [{
        name: 'telegram-antigravity',
        script: 'src/index.js',
        cwd: __dirname,
        
        // Auto restart
        autorestart: true,
        watch: false,
        max_restarts: 10,
        min_uptime: '10s',
        restart_delay: 2000,
        
        // Environment
        env: {
            NODE_ENV: 'production'
        },
        
        // Logging
        error_file: 'logs/pm2-error.log',
        out_file: 'logs/pm2-out.log',
        log_date_format: 'YYYY-MM-DD HH:mm:ss',
        merge_logs: true,
        
        // Memory management
        max_memory_restart: '500M',
        
        // Graceful shutdown
        kill_timeout: 5000,
        wait_ready: true,
        listen_timeout: 10000
    }]
};
