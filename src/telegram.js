/**
 * Telegram Bot Handler (Enhanced v2.1)
 * Full featured: streaming, inline keyboard, quick commands, history, file sharing, markdown
 * + Typing indicator, cancel button, context preview, metrics
 */

const TelegramBot = require('node-telegram-bot-api');
const config = require('./config');
const antigravity = require('./antigravity');
const launcher = require('./launcher');
const logger = require('./logger');
const markdown = require('./markdown');
const history = require('./history');
const commands = require('./commands');
const docsGenerator = require('./docs-generator');
const metrics = require('./metrics');
const fs = require('fs');
const path = require('path');

class TelegramHandler {
    constructor() {
        this.bot = null;
        this.processing = false;
        this.streamingMessageId = null;
        
        // Current request tracking (for cancel)
        this.currentRequest = {
            chatId: null,
            messageId: null,
            startTime: null
        };
        
        // Typing indicator interval
        this.typingInterval = null;
        
        // Message deduplication (prevent duplicate handling from polling)
        this.processedMessages = new Set();
        this.maxProcessedMessages = 100;
    }

    /**
     * Check if message was already processed (deduplication)
     * @returns {boolean} true if duplicate, false if new
     */
    isDuplicate(messageId) {
        if (this.processedMessages.has(messageId)) {
            return true;
        }
        
        this.processedMessages.add(messageId);
        
        // Cleanup old message IDs to prevent memory leak
        if (this.processedMessages.size > this.maxProcessedMessages) {
            const iterator = this.processedMessages.values();
            this.processedMessages.delete(iterator.next().value);
        }
        
        return false;
    }

    isAuthorized(chatId) {
        const allowed = config.allowedChatId;
        if (!allowed) {
            logger.warn(`ALLOWED_CHAT_ID not set - allowing all. ChatID: ${chatId}`);
            return true;
        }
        return String(chatId) === String(allowed);
    }

    start() {
        if (!config.telegramToken) {
            console.error('❌ TELEGRAM_BOT_TOKEN not configured!');
            process.exit(1);
        }

        this.bot = new TelegramBot(config.telegramToken, { polling: true });
        console.log('🤖 Telegram Bot starting...');

        // Register commands with Telegram (for autocomplete menu)
        this.bot.setMyCommands([
            { command: 'start', description: 'Xem help' },
            { command: 'folders', description: 'Chọn project (buttons)' },
            { command: 'open', description: 'Mở Antigravity với folder' },
            { command: 'status', description: 'Trạng thái kết nối' },
            { command: 'reconnect', description: 'Kết nối lại CDP' },
            { command: 'history', description: 'Xem lịch sử chat' },
            { command: 'clear', description: 'Xóa lịch sử' },
            { command: 'context', description: 'Xem context hiện tại' },
            { command: 'metrics', description: 'Xem thống kê' },
            { command: 'logs', description: 'Xem debug logs' },
            // Quick commands
            { command: 'fix', description: 'Sửa lỗi code' },
            { command: 'explain', description: 'Giải thích code' },
            { command: 'test', description: 'Viết unit tests' },
            { command: 'refactor', description: 'Refactor code' },
            { command: 'optimize', description: 'Tối ưu hiệu suất' },
            { command: 'docs', description: 'Thêm documentation vào code' },
            { command: 'review', description: 'Code review' },
            { command: 'security', description: 'Kiểm tra bảo mật' },
            // Documentation generator
            { command: 'readme', description: '📚 Tạo README.md' },
            { command: 'api_docs', description: '📚 Tạo API documentation' },
            { command: 'changelog', description: '📚 Tạo CHANGELOG.md' },
            { command: 'diagram', description: '📚 Tạo architecture diagrams' },
            { command: 'project_summary', description: '📚 Tóm tắt project' }
        ]).then(() => {
            logger.info('Bot commands registered with Telegram');
        }).catch(err => {
            logger.error('Failed to register commands:', err.message);
        });

        this.registerCommands();
        this.registerMessageHandler();
        this.registerCallbackHandler();
        this.registerDocumentHandler();

        console.log('✅ Telegram Bot ready!');
    }

    registerCommands() {
        // /start - Help (exact match only)
        this.bot.onText(/^\/start$/, (msg) => {
            if (this.isDuplicate(msg.message_id)) return; // Dedupe
            if (!this.isAuthorized(msg.chat.id)) return this.sendUnauthorized(msg.chat.id);
            logger.info(`/start from ${msg.chat.id}`);
            metrics.command('start');
            
            this.bot.sendMessage(msg.chat.id,
                '👋 *Telegram-Antigravity Bridge v2.2*\n\n' +
                '📝 Gửi tin nhắn để chat với AI\n\n' +
                '*Commands:*\n' +
                '/folders - Chọn project\n' +
                '/open `<folder>` - Mở Antigravity\n' +
                '/status - Trạng thái\n' +
                '/reconnect - Kết nối lại\n' +
                '/context - Xem context\n' +
                '/metrics - Thống kê\n\n' +
                '*Quick Commands:*\n' +
                '/fix, /explain, /test, /refactor\n' +
                '/optimize, /docs, /review, /security\n\n' +
                '*📚 Documentation Generator:*\n' +
                '/readme - Tạo README.md\n' +
                '/api\\_docs - Tạo API docs\n' +
                '/changelog - Tạo CHANGELOG\n' +
                '/diagram - Tạo architecture diagrams\n' +
                '/project\\_summary - Tóm tắt project\n' +
                '/dochelp - Xem chi tiết\n\n' +
                '*History:*\n' +
                '/history, /clear, /logs\n\n' +
                '📎 Gửi file/ảnh để thêm vào context',
                { parse_mode: 'Markdown' }
            );
        });

        // /status
        this.bot.onText(/^\/status$/, (msg) => {
            if (this.isDuplicate(msg.message_id)) return;
            if (!this.isAuthorized(msg.chat.id)) return;
            logger.info(`/status from ${msg.chat.id}`);
            metrics.command('status');
            
            const cdp = antigravity.isConnected ? '✅ Connected' : '❌ Disconnected';
            const historyCount = history.count();
            
            this.bot.sendMessage(msg.chat.id,
                `📊 *Status*\n\n` +
                `CDP: ${cdp}\n` +
                `History: ${historyCount} messages\n` +
                `Workspace: \`${config.workspaceBasePath}\``,
                { parse_mode: 'Markdown' }
            );
        });

        // /reconnect
        this.bot.onText(/^\/reconnect$/, async (msg) => {
            if (this.isDuplicate(msg.message_id)) return;
            if (!this.isAuthorized(msg.chat.id)) return;
            logger.info(`/reconnect from ${msg.chat.id}`);
            metrics.command('reconnect');

            const statusMsg = await this.bot.sendMessage(msg.chat.id, '🔄 Reconnecting...');
            await antigravity.disconnect();
            const connected = await antigravity.connect();

            this.bot.editMessageText(
                connected ? '✅ Reconnected!' : '❌ Failed. Make sure Antigravity is running with debug port.',
                { chat_id: msg.chat.id, message_id: statusMsg.message_id }
            );
        });

        // /folders - With inline keyboard
        this.bot.onText(/^\/folders$/, async (msg) => {
            if (this.isDuplicate(msg.message_id)) return;
            if (!this.isAuthorized(msg.chat.id)) return;
            logger.info(`/folders from ${msg.chat.id}`);
            metrics.command('folders');

            const folders = launcher.listFolders();
            if (folders.length === 0) {
                this.bot.sendMessage(msg.chat.id, `📁 No folders found in: ${config.workspaceBasePath}`);
                return;
            }

            // Create inline keyboard (3 columns)
            const keyboard = [];
            for (let i = 0; i < folders.length; i += 3) {
                const row = folders.slice(i, i + 3).map(f => ({
                    text: `📁 ${f.name}`,
                    callback_data: `open:${f.name}`
                }));
                keyboard.push(row);
            }

            this.bot.sendMessage(msg.chat.id, `📁 *Select a project:* (${folders.length} folders)`, {
                parse_mode: 'Markdown',
                reply_markup: { inline_keyboard: keyboard }
            });
        });

        // /open <folder>
        this.bot.onText(/^\/open(?:\s+(.+))?$/, async (msg, match) => {
            if (this.isDuplicate(msg.message_id)) return;
            if (!this.isAuthorized(msg.chat.id)) return;
            metrics.command('open');
            const folderName = match[1]?.trim();
            if (!folderName) {
                this.bot.sendMessage(msg.chat.id, '⚠️ Usage: /open <folder_name>\n\nUse /folders to see available projects.');
                return;
            }
            await this.openFolder(msg.chat.id, folderName);
        });

        // /logs
        this.bot.onText(/^\/logs$/, (msg) => {
            if (this.isDuplicate(msg.message_id)) return;
            if (!this.isAuthorized(msg.chat.id)) return;
            logger.info(`/logs from ${msg.chat.id}`);
            metrics.command('logs');
            
            const logs = logger.getRecentLogs(25);
            const truncated = logs.length > 3500 ? logs.substring(0, 3500) + '\n...' : logs;
            
            this.bot.sendMessage(msg.chat.id, `📋 *Recent Logs:*\n\`\`\`\n${truncated}\n\`\`\``, {
                parse_mode: 'Markdown'
            });
        });

        // /history
        this.bot.onText(/^\/history$/, (msg) => {
            if (this.isDuplicate(msg.message_id)) return;
            if (!this.isAuthorized(msg.chat.id)) return;
            logger.info(`/history from ${msg.chat.id}`);
            metrics.command('history');
            
            const formatted = history.format(10);
            this.bot.sendMessage(msg.chat.id, `📜 *Chat History:*\n\n${formatted}`, {
                parse_mode: 'Markdown'
            });
        });

        // /clear
        this.bot.onText(/^\/clear$/, (msg) => {
            if (this.isDuplicate(msg.message_id)) return;
            if (!this.isAuthorized(msg.chat.id)) return;
            logger.info(`/clear from ${msg.chat.id}`);
            metrics.command('clear');
            
            history.clear();
            this.bot.sendMessage(msg.chat.id, '🗑️ History cleared!');
        });

        // Quick commands: /fix, /explain, /test, /refactor, etc.
        const quickCmds = ['fix', 'explain', 'test', 'refactor', 'optimize', 'docs', 'review', 'security'];
        for (const cmd of quickCmds) {
            this.bot.onText(new RegExp(`^\\/${cmd}(?:\\s+([\\s\\S]+))?$`), async (msg, match) => {
                if (this.isDuplicate(msg.message_id)) return;
                if (!this.isAuthorized(msg.chat.id)) return;
                
                const context = match[1]?.trim() || '';
                const prompt = commands.getPrompt(cmd, context);
                
                logger.info(`/${cmd} from ${msg.chat.id}`);
                metrics.command(cmd);
                
                if (!prompt) {
                    this.bot.sendMessage(msg.chat.id, `Unknown command: /${cmd}`);
                    return;
                }

                // Process as regular message with the prompt
                await this.handleChatMessage(msg.chat.id, prompt);
            });
        }

        // Documentation Generator commands: /readme, /api-docs, /changelog, /diagram, /project-summary
        const docCmds = ['readme', 'api-docs', 'changelog', 'diagram', 'project-summary'];
        for (const cmd of docCmds) {
            // Support both hyphen and underscore versions (Telegram doesn't allow hyphens)
            const patterns = [
                new RegExp(`^\\/${cmd}(?:\\s+([\\s\\S]+))?$`),
                new RegExp(`^\\/${cmd.replace(/-/g, '_')}(?:\\s+([\\s\\S]+))?$`)
            ];
            
            for (const pattern of patterns) {
                this.bot.onText(pattern, async (msg, match) => {
                    if (this.isDuplicate(msg.message_id)) return;
                    if (!this.isAuthorized(msg.chat.id)) return;
                    
                    const context = match[1]?.trim() || '';
                    const prompt = docsGenerator.getPrompt(cmd, context);
                    
                    logger.info(`/${cmd} from ${msg.chat.id}`);
                    metrics.command(cmd);
                    
                    if (!prompt) {
                        this.bot.sendMessage(msg.chat.id, `Unknown documentation command: /${cmd}`);
                        return;
                    }

                    // Send info message
                    await this.bot.sendMessage(msg.chat.id, 
                        `📚 *${docsGenerator.getInfo(cmd)?.name || cmd}*\n\n` +
                        `Đang phân tích project và tạo documentation...\n` +
                        `⏱️ Quá trình này có thể mất 1-2 phút.`,
                        { parse_mode: 'Markdown' }
                    );

                    // Process with the documentation prompt
                    await this.handleChatMessage(msg.chat.id, prompt);
                });
            }
        }

        // /dochelp - Show documentation commands help
        this.bot.onText(/^\/dochelp$/, (msg) => {
            if (this.isDuplicate(msg.message_id)) return;
            if (!this.isAuthorized(msg.chat.id)) return;
            logger.info(`/dochelp from ${msg.chat.id}`);
            
            this.bot.sendMessage(msg.chat.id, docsGenerator.formatHelp(), { parse_mode: 'Markdown' });
        });

        // /context - Show current context
        this.bot.onText(/^\/context$/, (msg) => {
            if (this.isDuplicate(msg.message_id)) return;
            if (!this.isAuthorized(msg.chat.id)) return;
            logger.info(`/context from ${msg.chat.id}`);
            metrics.command('context');
            
            const recent = history.getRecent(5);
            if (recent.length === 0) {
                this.bot.sendMessage(msg.chat.id, '📋 *Current Context:*\n\nNo messages yet. Send a message to start conversation.', {
                    parse_mode: 'Markdown'
                });
                return;
            }

            let contextText = '📋 *Current Context:*\n\n';
            for (const m of recent) {
                const role = m.role === 'user' ? '👤' : '🤖';
                const preview = m.content.length > 100 ? m.content.substring(0, 100) + '...' : m.content;
                contextText += `${role} ${preview}\n\n`;
            }
            contextText += '_This context will be used for the next message._';
            
            this.bot.sendMessage(msg.chat.id, contextText, { parse_mode: 'Markdown' });
        });

        // /metrics - Show bot metrics
        this.bot.onText(/^\/metrics$/, (msg) => {
            if (this.isDuplicate(msg.message_id)) return;
            if (!this.isAuthorized(msg.chat.id)) return;
            logger.info(`/metrics from ${msg.chat.id}`);
            metrics.command('metrics');
            
            this.bot.sendMessage(msg.chat.id, metrics.formatReport(), { parse_mode: 'Markdown' });
        });
    }

    registerCallbackHandler() {
        this.bot.on('callback_query', async (query) => {
            const chatId = query.message.chat.id;
            if (!this.isAuthorized(chatId)) return;

            const data = query.data;
            
            // Handle folder selection
            if (data.startsWith('open:')) {
                const folderName = data.substring(5);
                await this.bot.answerCallbackQuery(query.id, { text: `Opening ${folderName}...` });
                await this.openFolder(chatId, folderName);
            }
            
            // Handle cancel button
            if (data === 'cancel') {
                await this.bot.answerCallbackQuery(query.id, { text: 'Cancelling...' });
                antigravity.cancel();
                metrics.cancelled();
                
                // Update the message to show cancelled
                try {
                    await this.bot.editMessageText('❌ *Cancelled by user*', {
                        chat_id: chatId,
                        message_id: query.message.message_id,
                        parse_mode: 'Markdown'
                    });
                } catch (e) {}
                
                this.stopTyping();
                this.processing = false;
                logger.info('Request cancelled by user');
            }
        });
    }

    registerDocumentHandler() {
        // Handle file uploads
        this.bot.on('document', async (msg) => {
            if (!this.isAuthorized(msg.chat.id)) return;
            
            const doc = msg.document;
            const caption = msg.caption || '';
            
            logger.info(`Document received: ${doc.file_name} (${doc.file_size} bytes)`);

            // Download file
            try {
                const fileLink = await this.bot.getFileLink(doc.file_id);
                const response = await fetch(fileLink);
                const content = await response.text();

                // Prepare prompt with file content
                const prompt = caption 
                    ? `${caption}\n\nFile: ${doc.file_name}\n\`\`\`\n${content}\n\`\`\``
                    : `Analyze this file:\n\nFile: ${doc.file_name}\n\`\`\`\n${content}\n\`\`\``;

                await this.handleChatMessage(msg.chat.id, prompt);
            } catch (err) {
                logger.error('Document processing error:', err.message);
                this.bot.sendMessage(msg.chat.id, `❌ Failed to process file: ${err.message}`);
            }
        });

        // Handle photo uploads
        this.bot.on('photo', async (msg) => {
            if (!this.isAuthorized(msg.chat.id)) return;
            
            const photo = msg.photo[msg.photo.length - 1]; // Get largest size
            const caption = msg.caption || 'Describe this image';
            
            logger.info(`Photo received: ${photo.file_id}`);

            try {
                const fileLink = await this.bot.getFileLink(photo.file_id);
                const prompt = `${caption}\n\n[Image: ${fileLink}]`;
                
                await this.handleChatMessage(msg.chat.id, prompt);
            } catch (err) {
                logger.error('Photo processing error:', err.message);
                this.bot.sendMessage(msg.chat.id, `❌ Failed to process image: ${err.message}`);
            }
        });
    }

    registerMessageHandler() {
        this.bot.on('message', async (msg) => {
            // Skip commands, documents, photos (handled separately)
            if (msg.text?.startsWith('/')) return;
            if (!msg.text) return;
            if (msg.document || msg.photo) return;

            if (!this.isAuthorized(msg.chat.id)) {
                return this.sendUnauthorized(msg.chat.id);
            }

            if (this.processing) {
                this.bot.sendMessage(msg.chat.id, '⏳ Processing previous message...');
                return;
            }

            await this.handleChatMessage(msg.chat.id, msg.text);
        });
    }

    async openFolder(chatId, folderName) {
        logger.info(`Opening folder: ${folderName}`);
        
        const statusMsg = await this.bot.sendMessage(chatId, `🚀 Opening: ${folderName}...`);
        const result = await launcher.openAntigravity(folderName);

        this.bot.editMessageText(result.message, {
            chat_id: chatId,
            message_id: statusMsg.message_id
        });

        if (result.success) {
            setTimeout(async () => {
                const connected = await antigravity.connect();
                if (connected) {
                    this.bot.sendMessage(chatId, '✅ CDP connected! You can start chatting.');
                }
            }, 2000);
        }
    }

    async handleChatMessage(chatId, text) {
        this.processing = true;
        antigravity.resetCancel();
        const startTime = Date.now();
        
        logger.info(`Chat message: "${text.substring(0, 50)}..."`);
        metrics.messageReceived();

        // Save to history
        history.addMessage('user', text);

        // Send status with cancel button
        const statusMsg = await this.bot.sendMessage(chatId, '⏳ Connecting...', {
            reply_markup: {
                inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'cancel' }]]
            }
        });
        
        this.currentRequest = { chatId, messageId: statusMsg.message_id, startTime };

        try {
            // Start typing indicator
            this.startTyping(chatId);

            // Connect if needed
            if (!antigravity.isConnected) {
                await this.bot.editMessageText('🔌 Connecting to Antigravity...', {
                    chat_id: chatId, message_id: statusMsg.message_id,
                    reply_markup: { inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'cancel' }]] }
                });

                const connected = await antigravity.connect();
                if (!connected) {
                    this.stopTyping();
                    await this.bot.editMessageText(
                        '❌ Cannot connect!\n\nUse /folders then select a project, or run:\n`antigravity --remote-debugging-port=9000`',
                        { chat_id: chatId, message_id: statusMsg.message_id, parse_mode: 'Markdown' }
                    );
                    return;
                }
            }

            // Check if cancelled
            if (antigravity.isCancelled) return;

            // Send message
            await this.bot.editMessageText('📝 Sending...', {
                chat_id: chatId, message_id: statusMsg.message_id,
                reply_markup: { inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'cancel' }]] }
            });

            const sent = await antigravity.sendMessage(text);
            if (!sent) {
                this.stopTyping();
                await this.bot.editMessageText('❌ Failed to send message.', {
                    chat_id: chatId, message_id: statusMsg.message_id
                });
                return;
            }

            // Check if cancelled
            if (antigravity.isCancelled) return;

            // Wait for response with streaming
            await this.bot.editMessageText('🤖 AI is thinking...', {
                chat_id: chatId, message_id: statusMsg.message_id,
                reply_markup: { inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'cancel' }]] }
            });

            let lastUpdateTime = 0;
            const MIN_UPDATE_INTERVAL = 1500;

            const response = await antigravity.waitForResponseStreaming(async (content, isComplete) => {
                if (antigravity.isCancelled) return;
                
                const now = Date.now();
                if (!isComplete && now - lastUpdateTime < MIN_UPDATE_INTERVAL) return;
                lastUpdateTime = now;

                const formatted = markdown.toHTML(content);
                const truncated = formatted.length > 4000 ? formatted.substring(0, 4000) + '...' : formatted;

                try {
                    const replyMarkup = isComplete ? undefined : {
                        inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'cancel' }]]
                    };
                    
                    await this.bot.editMessageText(
                        isComplete ? truncated : `⏳ ${truncated}`,
                        { 
                            chat_id: chatId, 
                            message_id: statusMsg.message_id,
                            parse_mode: 'HTML',
                            reply_markup: replyMarkup
                        }
                    );
                } catch (e) {
                    if (!e.message.includes('message is not modified')) {
                        logger.error('Edit message error:', e.message);
                    }
                }
            });

            this.stopTyping();

            // Save AI response to history and metrics
            if (response && !antigravity.isCancelled) {
                history.addMessage('assistant', response);
                metrics.messageSent(Date.now() - startTime);
            }

            // If response is very long, send as new messages
            if (response && response.length > 4000) {
                await this.bot.deleteMessage(chatId, statusMsg.message_id).catch(() => {});
                const chunks = markdown.splitMessage(response, 4000);
                for (const chunk of chunks) {
                    await this.bot.sendMessage(chatId, markdown.toHTML(chunk), { parse_mode: 'HTML' });
                }
            }

        } catch (err) {
            this.stopTyping();
            logger.error('Chat error:', err.message);
            metrics.error('chat');
            await this.bot.editMessageText(`❌ Error: ${err.message}`, {
                chat_id: chatId, message_id: statusMsg.message_id
            });
        } finally {
            this.processing = false;
            this.stopTyping();
        }
    }

    // Start typing indicator
    startTyping(chatId) {
        this.stopTyping(); // Clear any existing
        this.typingInterval = setInterval(() => {
            this.bot.sendChatAction(chatId, 'typing').catch(() => {});
        }, 4000);
        // Send immediately too
        this.bot.sendChatAction(chatId, 'typing').catch(() => {});
    }

    // Stop typing indicator
    stopTyping() {
        if (this.typingInterval) {
            clearInterval(this.typingInterval);
            this.typingInterval = null;
        }
    }

    sendUnauthorized(chatId) {
        this.bot.sendMessage(chatId, '🚫 Unauthorized.');
    }

    stop() {
        this.stopTyping();
        if (this.bot) {
            this.bot.stopPolling();
            console.log('👋 Bot stopped');
        }
    }
}

module.exports = new TelegramHandler();
