require('dotenv').config();

module.exports = {
    // Telegram
    telegramToken: process.env.TELEGRAM_BOT_TOKEN,
    allowedChatId: process.env.ALLOWED_CHAT_ID,

    // Antigravity CDP
    cdpUrl: process.env.ANTIGRAVITY_CDP_URL || 'http://127.0.0.1:9000',

    // Timeouts
    responseTimeout: 60000, // 60 seconds max wait for AI response
    pollInterval: 500,      // Check for new content every 500ms
};
