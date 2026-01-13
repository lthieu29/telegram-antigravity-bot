/**
 * Telegram-Antigravity Bridge
 * Entry Point
 * 
 * Cho phép chat với Antigravity AI Agent thông qua Telegram Bot
 */

const telegram = require('./telegram');
const antigravity = require('./antigravity');

console.log(`
╔══════════════════════════════════════════════════════════╗
║        Telegram-Antigravity Bridge v1.0.0                ║
║        Chat với AI Agent từ Telegram                     ║
╚══════════════════════════════════════════════════════════╝
`);

// Startup
async function main() {
    // 1. Thử kết nối Antigravity trước
    console.log('🔌 Đang thử kết nối Antigravity...');
    const connected = await antigravity.connect();
    
    if (connected) {
        console.log('✅ Antigravity đã sẵn sàng!');
    } else {
        console.log('⚠️ Chưa kết nối được Antigravity.');
        console.log('   Đảm bảo chạy: antigravity --remote-debugging-port=9000');
        console.log('   Bot sẽ thử kết nối lại khi có tin nhắn.\n');
    }

    // 2. Khởi động Telegram Bot
    telegram.start();

    console.log('\n📱 Mở Telegram và gửi tin nhắn đến bot của bạn!');
    console.log('   Nhấn Ctrl+C để dừng.\n');
}

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n🛑 Đang tắt...');
    telegram.stop();
    await antigravity.disconnect();
    console.log('👋 Tạm biệt!');
    process.exit(0);
});

process.on('uncaughtException', (err) => {
    console.error('❌ Uncaught Exception:', err.message);
});

process.on('unhandledRejection', (reason) => {
    console.error('❌ Unhandled Rejection:', reason);
});

// Run
main().catch(err => {
    console.error('❌ Startup error:', err.message);
    process.exit(1);
});
