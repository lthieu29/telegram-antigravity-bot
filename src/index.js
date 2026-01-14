/**
 * Telegram-Antigravity Bridge v2.1
 * Entry Point
 * 
 * Cho phép chat với Antigravity AI Agent thông qua Telegram Bot
 */

const telegram = require('./telegram');
const antigravity = require('./antigravity');
const logger = require('./logger');
const config = require('./config');
const health = require('./health');

console.log(`
╔══════════════════════════════════════════════════════════╗
║        Telegram-Antigravity Bridge v2.1.0                ║
║        Chat với AI Agent từ Telegram                     ║
╚══════════════════════════════════════════════════════════╝
`);

// Startup
async function main() {
    logger.info('Starting Telegram-Antigravity Bridge...');
    logger.info(`Workspace Path: ${config.workspaceBasePath}`);
    logger.info(`Antigravity Path: ${config.antigravityPath}`);

    // Start Telegram Bot
    telegram.start();
    
    // Start Health Check server
    health.start();

    console.log('\n📱 Mở Telegram và gửi tin nhắn đến bot của bạn!');
    console.log('   📁 Dùng /folders để xem danh sách projects');
    console.log('   🚀 Dùng /open <folder> để mở Antigravity');
    console.log('   📊 Dùng /metrics để xem thống kê');
    console.log('   Nhấn Ctrl+C để dừng.\n');
    
    logger.info('Bot started successfully');
    
    // Send startup notification to Telegram
    if (telegram.bot && config.allowedChatId) {
        try {
            await telegram.bot.sendMessage(config.allowedChatId, 
                '🟢 *Bot đã khởi động!*\n\n' +
                `⏰ ${new Date().toLocaleString('vi-VN')}\n` +
                `📁 Workspace: \`${config.workspaceBasePath}\`\n\n` +
                'Gõ /start để xem danh sách commands.',
                { parse_mode: 'Markdown' }
            );
            logger.info('Startup notification sent to Telegram');
        } catch (e) {
            logger.error('Failed to send startup notification:', e.message);
        }
    }
    
    // PM2 ready signal
    if (process.send) {
        process.send('ready');
    }
}

// Graceful shutdown with Telegram notification
async function shutdown(reason = 'Manual stop') {
    console.log(`\n🛑 Shutting down: ${reason}`);
    logger.info(`Bot shutting down: ${reason}`);
    
    // Notify user via Telegram before stopping
    try {
        if (telegram.bot && config.allowedChatId) {
            await telegram.bot.sendMessage(config.allowedChatId, 
                `⚠️ *Bot đang tắt*\n\nLý do: ${reason}\n\n` +
                `Để khởi động lại, chạy:\n\`npm start\``,
                { parse_mode: 'Markdown' }
            );
            // Wait a bit for message to send
            await new Promise(r => setTimeout(r, 500));
        }
    } catch (e) {
        // Ignore send errors during shutdown
    }
    
    telegram.stop();
    await antigravity.disconnect();
    console.log('👋 Goodbye!');
    process.exit(0);
}

process.on('SIGINT', () => shutdown('Ctrl+C pressed'));
process.on('SIGTERM', () => shutdown('SIGTERM received'));

process.on('uncaughtException', (err) => {
    console.error('❌ Uncaught Exception:', err.message);
    logger.error('Uncaught Exception:', err.message);
    shutdown(`Error: ${err.message}`);
});

process.on('unhandledRejection', (reason) => {
    console.error('❌ Unhandled Rejection:', reason);
    logger.error('Unhandled Rejection:', reason);
});

// Run
main().catch(err => {
    console.error('❌ Startup error:', err.message);
    process.exit(1);
});

