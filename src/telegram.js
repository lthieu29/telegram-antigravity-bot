/**
 * Telegram Bot Handler
 * Xử lý tin nhắn từ Telegram và giao tiếp với Antigravity
 */

const TelegramBot = require('node-telegram-bot-api');
const config = require('./config');
const antigravity = require('./antigravity');

class TelegramHandler {
    constructor() {
        this.bot = null;
        this.processing = false; // Prevent concurrent requests
    }

    /**
     * Kiểm tra user có quyền sử dụng bot không
     */
    isAuthorized(chatId) {
        const allowed = config.allowedChatId;
        if (!allowed) {
            console.log(`⚠️ ALLOWED_CHAT_ID chưa được cấu hình - cho phép tất cả - ChatID: ${chatId}`);
            return true;
        }
        return String(chatId) === String(allowed);
    }

    /**
     * Khởi động bot
     */
    start() {
        if (!config.telegramToken) {
            console.error('❌ TELEGRAM_BOT_TOKEN chưa được cấu hình!');
            console.error('   Vui lòng copy .env.example thành .env và điền token.');
            process.exit(1);
        }

        this.bot = new TelegramBot(config.telegramToken, { polling: true });

        console.log('🤖 Telegram Bot đang khởi động...');

        // Command: /start
        this.bot.onText(/\/start/, (msg) => {
            if (!this.isAuthorized(msg.chat.id)) {
                this.bot.sendMessage(msg.chat.id, '🚫 Bạn không có quyền sử dụng bot này.');
                return;
            }
            this.bot.sendMessage(msg.chat.id, 
                '👋 Chào mừng đến với Telegram-Antigravity Bridge!\n\n' +
                '📝 Gửi bất kỳ tin nhắn nào để chat với AI.\n' +
                '⚠️ Đảm bảo Antigravity đang chạy với `--remote-debugging-port=9000`\n\n' +
                'Commands:\n' +
                '/status - Kiểm tra trạng thái kết nối\n' +
                '/reconnect - Kết nối lại Antigravity'
            );
        });

        // Command: /status
        this.bot.onText(/\/status/, async (msg) => {
            if (!this.isAuthorized(msg.chat.id)) return;

            const status = antigravity.isConnected ? '✅ Đã kết nối' : '❌ Chưa kết nối';
            this.bot.sendMessage(msg.chat.id, `📊 Trạng thái: ${status}`);
        });

        // Command: /reconnect
        this.bot.onText(/\/reconnect/, async (msg) => {
            if (!this.isAuthorized(msg.chat.id)) return;

            const statusMsg = await this.bot.sendMessage(msg.chat.id, '🔄 Đang kết nối lại...');
            
            await antigravity.disconnect();
            const connected = await antigravity.connect();

            if (connected) {
                this.bot.editMessageText('✅ Đã kết nối lại thành công!', {
                    chat_id: msg.chat.id,
                    message_id: statusMsg.message_id
                });
            } else {
                this.bot.editMessageText('❌ Không thể kết nối. Kiểm tra Antigravity đang chạy với debug mode.', {
                    chat_id: msg.chat.id,
                    message_id: statusMsg.message_id
                });
            }
        });

        // Handle regular messages
        this.bot.on('message', async (msg) => {
            // Skip commands
            if (msg.text?.startsWith('/')) return;
            if (!msg.text) return;

            if (!this.isAuthorized(msg.chat.id)) {
                this.bot.sendMessage(msg.chat.id, '🚫 Bạn không có quyền sử dụng bot này.');
                console.log(`⚠️ Unauthorized access attempt from chat_id: ${msg.chat.id}`);
                return;
            }

            // Prevent concurrent processing
            if (this.processing) {
                this.bot.sendMessage(msg.chat.id, '⏳ Đang xử lý tin nhắn trước đó, vui lòng chờ...');
                return;
            }

            this.processing = true;

            try {
                await this.handleMessage(msg);
            } finally {
                this.processing = false;
            }
        });

        console.log('✅ Telegram Bot đã sẵn sàng!');
    }

    /**
     * Xử lý tin nhắn từ user
     */
    async handleMessage(msg) {
        const chatId = msg.chat.id;
        const text = msg.text;

        console.log(`📩 Nhận tin nhắn từ ${chatId}: "${text.substring(0, 50)}..."`);

        // Gửi thông báo đang xử lý
        const statusMsg = await this.bot.sendMessage(chatId, '⏳ Đang gửi đến Antigravity...');

        // Kết nối nếu chưa kết nối
        if (!antigravity.isConnected) {
            await this.bot.editMessageText('🔌 Đang kết nối Antigravity...', {
                chat_id: chatId,
                message_id: statusMsg.message_id
            });

            const connected = await antigravity.connect();
            if (!connected) {
                await this.bot.editMessageText(
                    '❌ Không thể kết nối Antigravity!\n\n' +
                    'Đảm bảo chạy lệnh:\n`antigravity --remote-debugging-port=9000`',
                    {
                        chat_id: chatId,
                        message_id: statusMsg.message_id,
                        parse_mode: 'Markdown'
                    }
                );
                return;
            }
        }

        // Gửi tin nhắn đến Antigravity
        await this.bot.editMessageText('📝 Đang gửi tin nhắn...', {
            chat_id: chatId,
            message_id: statusMsg.message_id
        });

        const sent = await antigravity.sendMessage(text);
        if (!sent) {
            await this.bot.editMessageText('❌ Không thể gửi tin nhắn đến Antigravity.', {
                chat_id: chatId,
                message_id: statusMsg.message_id
            });
            return;
        }

        // Chờ phản hồi
        await this.bot.editMessageText('🤖 Đang chờ AI phản hồi...', {
            chat_id: chatId,
            message_id: statusMsg.message_id
        });

        const response = await antigravity.waitForResponse();

        // Xóa tin nhắn status
        await this.bot.deleteMessage(chatId, statusMsg.message_id).catch(() => {});

        // Gửi phản hồi
        if (response) {
            // Telegram có giới hạn 4096 ký tự, chia nhỏ nếu cần
            const maxLength = 4000;
            if (response.length > maxLength) {
                const chunks = this.splitMessage(response, maxLength);
                for (const chunk of chunks) {
                    await this.bot.sendMessage(chatId, chunk);
                }
            } else {
                await this.bot.sendMessage(chatId, response);
            }
        } else {
            await this.bot.sendMessage(chatId, '⚠️ Không nhận được phản hồi từ AI.');
        }
    }

    /**
     * Chia tin nhắn dài thành nhiều phần
     */
    splitMessage(text, maxLength) {
        const chunks = [];
        let remaining = text;

        while (remaining.length > 0) {
            if (remaining.length <= maxLength) {
                chunks.push(remaining);
                break;
            }

            // Tìm điểm ngắt tốt nhất (xuống dòng hoặc khoảng trắng)
            let splitPoint = remaining.lastIndexOf('\n', maxLength);
            if (splitPoint < maxLength / 2) {
                splitPoint = remaining.lastIndexOf(' ', maxLength);
            }
            if (splitPoint < maxLength / 2) {
                splitPoint = maxLength;
            }

            chunks.push(remaining.substring(0, splitPoint));
            remaining = remaining.substring(splitPoint).trim();
        }

        return chunks;
    }

    /**
     * Dừng bot
     */
    stop() {
        if (this.bot) {
            this.bot.stopPolling();
            console.log('👋 Telegram Bot đã dừng');
        }
    }
}

module.exports = new TelegramHandler();
