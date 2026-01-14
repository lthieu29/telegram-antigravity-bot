/**
 * Antigravity Bridge - CDP Connection Module (Enhanced)
 * Kết nối và giao tiếp với Antigravity IDE qua Chrome DevTools Protocol
 * 
 * Ported from AntiBridge with noise filtering
 */

const puppeteer = require('puppeteer-core');
const config = require('./config');
const logger = require('./logger');

class AntigravityBridge {
    constructor() {
        this.browser = null;
        this.page = null;
        this.isConnected = false;
        this.lastResponseText = '';
        
        // Cancellation support
        this.isCancelled = false;
        
        // Auto-reconnect settings
        this.autoReconnect = true;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 3;
        this.reconnectDelay = 2000; // ms

        // ========== NOISE PATTERNS: Loại bỏ model names và UI elements ==========
        this.NOISE_PATTERNS = [
            // Model names
            /^GPT-?OS{1,2}\s+\d+\w*\s*\([^)]+\)\s*$/i,
            /^Claude\s+\d+(\.\d+)?\s*\w*\s*(\([^)]+\))?\s*$/i,
            /^Gemini\s+\d+(\.\d+)?\s*\w*\s*(\([^)]+\))?\s*$/i,
            /^Llama\s+\d+(\.\d+)?\s*\w*\s*$/i,
            /^GPT-?4[ov]?\s*(-turbo|-mini)?\s*$/i,
            /^o[123]-?(mini|preview)?\s*$/i,
            /^Anthropic\s+/i,
            /^Mistral\s+/i,
            /^DeepSeek\s+/i,
            /Claude Opus/i,
            /Claude Sonnet/i,
            /Gemini \d+ Pro/i,

            // UI Labels
            /^AI may make mistakes/i,
            /^Double-check all generated code/i,
            /^Agent will execute tasks directly/i,
            /^Agent can plan before executing/i,
            /^Use for (simple|deep|complex)/i,
            /^Conversation mode$/i,
            /^Ask anything/i,
            /^Ctrl\+[A-Z]/i,
            /^@ to mention/i,
            /^\/ for workflows$/i,

            // Model selector dropdown
            /Add\s*context/i,
            /^Images$/i,
            /^Mentions$/i,
            /^Workflows$/i,
            /^Planning$/i,
            /^Fast$/i,
            /^Model$/i,
            /^New$/i,
            /^Claude.*\(Thinking\)\s*$/i,
            /^Claude Sonnet[\s\d.]*$/i,
            /^Claude Opus[\s\d.]*$/i,
            /^Gemini\s*\d+[\s\w()]*$/i,
            /^GPT-OSS[\s\d\w()]*$/i,
            /^\s*\(High\)\s*$|^\s*\(Low\)\s*$|^\s*\(Medium\)\s*$/i,
            /Nhập lệnh cho AI agent/i,

            // Conversation titles
            /^Synchronize Server/i,
            /^Implementing Chat/i,
            /^Debug Antigravity/i,
            /^Fixing (Chat|Noise|Mobile)/i,
            /^Testing (Mobile|Remote|Server)/i,

            // File paths
            /^[a-zA-Z]:\\[^<>:"|?*]+$/,
            /^\/[^<>:"|?*]+$/,

            // Folder segments
            /^\.agent\\?$/i,
            /^\\+$/,
            /^workflows?$/i,
            /^scripts?$/i,
            /^backend$/i,
            /^frontend$/i,
            /^node_modules$/i,
            /^[a-zA-Z0-9_-]+\\$/,

            // UI elements
            /^(Accept|Reject|Cancel|Submit|Send|Gửi|Hủy|Copy|Edit|Delete)$/i,
            /^(Yes|No|OK|Done|Close|Đóng|Xác nhận)$/i,
            /^\d+\s*(tokens?|words?|chars?)\s*$/i,
            /^Model:?\s*$/i,
            /^Response:?\s*$/i,
            /^Thinking\.{0,3}$/i,
            /^Loading\.{0,3}$/i,
            /^Generating\.{0,3}$/i,
            /^Thinking for \d+s$/i,
            /^Progress Updates$/i,
            /^Show items analyzed$/i,
            /^\d+ Files With Changes$/i,
            /^Error while editing$/i,
            /^Auto-proceeded by/i,
        ];

        // Minimum content length
        this.MIN_RESPONSE_LENGTH = 50;
    }

    /**
     * Kiểm tra text có phải noise không
     */
    isNoise(text) {
        if (!text || text.length < this.MIN_RESPONSE_LENGTH) {
            logger.debug(`isNoise: Too short (${text?.length || 0} chars)`);
            return true;
        }

        const trimmed = text.trim();

        // Check against noise patterns
        for (const pattern of this.NOISE_PATTERNS) {
            if (pattern.test(trimmed)) {
                logger.debug(`isNoise: Matched pattern ${pattern.toString()}`);
                logger.debug(`isNoise: Text was: "${trimmed.substring(0, 100)}..."`);
                return true;
            }
        }

        // Check if text starts with model name indicators (common in UI)
        const modelStarts = ['Claude', 'Gemini', 'GPT', 'Llama', 'Mistral', 'DeepSeek'];
        for (const model of modelStarts) {
            if (trimmed.startsWith(model) && trimmed.length < 100) {
                logger.debug(`isNoise: Starts with model name ${model}`);
                return true;
            }
        }

        // Check if mostly model keywords
        const modelKeywords = ['Claude', 'Gemini', 'GPT', 'Opus', 'Sonnet', 'Pro', 'Flash', 'Thinking', 'High', 'Medium', 'Low'];
        let modelCount = 0;
        for (const kw of modelKeywords) {
            if (trimmed.includes(kw)) modelCount++;
        }
        if (modelCount >= 3 && trimmed.length < 300) {
            return true;
        }

        return false;
    }

    /**
     * Làm sạch text response
     */
    cleanResponse(text) {
        if (!text) return '';

        let cleaned = text;

        // Remove model name prefixes
        const prefixPatterns = [
            /^(Claude|Gemini|GPT|Anthropic|DeepSeek|Mistral)[^\n]*\n+/i,
            /^(Thinking|Loading|Generating)\.{0,3}\s*\n*/i,
        ];

        for (const pattern of prefixPatterns) {
            cleaned = cleaned.replace(pattern, '');
        }

        // Remove UI noise at the start
        const uiPrefixes = [
            /^Add context\s*\n*/i,
            /^Images\s+Mentions\s+Workflows\s*/i,
            /^Planning\s+Fast\s+Model\s*/i,
        ];

        for (const pattern of uiPrefixes) {
            cleaned = cleaned.replace(pattern, '');
        }

        return cleaned.trim();
    }

    /**
     * Kết nối đến Antigravity qua CDP
     */
    async connect() {
        if (this.isConnected) return true;

        logger.info(`Connecting to Antigravity at ${config.cdpUrl}...`);

        try {
            // Lấy WebSocket endpoint
            const versionRes = await fetch(`${config.cdpUrl}/json/version`);
            const versionData = await versionRes.json();
            const wsEndpoint = versionData.webSocketDebuggerUrl;

            logger.info(`WebSocket endpoint: ${wsEndpoint}`);

            // Kết nối Puppeteer
            this.browser = await puppeteer.connect({
                browserWSEndpoint: wsEndpoint,
                defaultViewport: null
            });

            // Tìm page Antigravity
            const pages = await this.browser.pages();
            logger.info(`Found ${pages.length} pages`);

            for (const page of pages) {
                const title = await page.title().catch(() => '');
                const url = page.url();
                logger.debug(`Page: "${title}" - ${url.substring(0, 50)}...`);

                if (url.includes('about:blank') || url.includes('devtools')) continue;
                if (title.includes('Launchpad')) continue;

                if (title.includes('Antigravity') || url.includes('workbench')) {
                    this.page = page;
                    break;
                }
            }

            if (!this.page && pages.length > 0) {
                this.page = pages[0];
            }

            if (this.page) {
                this.isConnected = true;
                this.reconnectAttempts = 0; // Reset on success
                
                // Setup connection lost handler
                this.browser.on('disconnected', () => {
                    logger.warn('CDP disconnected!');
                    this.isConnected = false;
                    if (this.autoReconnect) {
                        this.tryReconnect();
                    }
                });
                
                logger.info('Connected to Antigravity successfully!');
                return true;
            } else {
                throw new Error('No Antigravity page found');
            }

        } catch (err) {
            logger.error('Connection error:', err.message);
            this.isConnected = false;
            return false;
        }
    }

    /**
     * Try to reconnect after connection lost
     */
    async tryReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            logger.error(`Max reconnect attempts (${this.maxReconnectAttempts}) reached`);
            return false;
        }

        this.reconnectAttempts++;
        logger.info(`Reconnect attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}...`);

        await new Promise(r => setTimeout(r, this.reconnectDelay));
        
        // Clean up old connection
        this.browser = null;
        this.page = null;
        
        const connected = await this.connect();
        if (connected) {
            logger.info('Reconnected successfully!');
            // Emit reconnect event (for metrics)
            try {
                const metrics = require('./metrics');
                metrics.reconnect();
            } catch (e) {}
        }
        return connected;
    }

    /**
     * Cancel current operation
     */
    cancel() {
        this.isCancelled = true;
        logger.info('Operation cancelled by user');
    }

    /**
     * Reset cancel flag
     */
    resetCancel() {
        this.isCancelled = false;
    }

    /**
     * Gửi tin nhắn đến Antigravity chat
     * Sử dụng insertText để tránh lỗi newline và trigger React properly
     */
    async sendMessage(text) {
        if (!this.isConnected) {
            const connected = await this.connect();
            if (!connected) return false;
        }

        // Replace newlines with space to prevent multiple messages
        const sanitizedText = text.replace(/\n+/g, ' ').trim();
        
        logger.info(`Sending message: "${sanitizedText.substring(0, 50)}..."`);
        logger.debug(`Original length: ${text.length}, sanitized: ${sanitizedText.length}`);

        try {
            const frames = this.page.frames();

            for (const frame of frames) {
                const frameUrl = frame.url();
                if (!frameUrl || frameUrl === 'about:blank') continue;
                if (!frameUrl.includes('extension')) continue;

                try {
                    const input = await frame.$('textarea, [contenteditable="true"], [role="textbox"]');
                    if (!input) continue;

                    logger.info('Found input in iframe');

                    // Focus the input
                    await input.focus();
                    await input.click();
                    
                    // Clear existing content
                    await this.page.keyboard.down('Control');
                    await this.page.keyboard.press('a');
                    await this.page.keyboard.up('Control');
                    await this.page.keyboard.press('Backspace');
                    
                    // Use insertText - this triggers React properly
                    await this.page.keyboard.insertText(sanitizedText);
                    
                    logger.debug('Text inserted via insertText');
                    
                    // Small delay
                    await new Promise(r => setTimeout(r, 200));
                    
                    // Press Enter to send
                    await this.page.keyboard.press('Enter');

                    logger.info('Message sent!');

                    this.lastResponseText = await this.getLatestResponse();
                    return true;

                } catch (frameErr) {
                    logger.debug(`Frame error: ${frameErr.message}`);
                }
            }

            logger.warn('No input found in any iframe');
            return false;

        } catch (err) {
            logger.error('Send message error:', err.message);
            return false;
        }
    }

    /**
     * Lấy response mới nhất từ AI (với noise filtering)
     */
    async getLatestResponse() {
        if (!this.page) {
            logger.debug('getLatestResponse: No page');
            return null;
        }

        try {
            const frames = this.page.frames();
            logger.debug(`getLatestResponse: Found ${frames.length} frames`);

            for (const frame of frames) {
                const frameUrl = frame.url();
                if (!frameUrl || !frameUrl.includes('extension')) continue;

                logger.debug(`getLatestResponse: Checking frame ${frameUrl.substring(0, 80)}...`);

                try {
                    const result = await frame.evaluate(() => {
                        const selectors = [
                            '[class*="message"]',
                            '[class*="response"]',
                            '[class*="assistant"]',
                            '[class*="content"]',
                            '[class*="turn-"]',
                            '[class*="conversation"]',
                            '.prose',
                            'article'
                        ];

                        const seenTexts = new Set();
                        const candidates = [];
                        let debugInfo = { checked: 0, skipped: 0, found: 0 };

                        for (const selector of selectors) {
                            try {
                                document.querySelectorAll(selector).forEach(el => {
                                    debugInfo.checked++;
                                    const className = el.className?.toLowerCase?.() || '';

                                    // Skip UI elements
                                    if (className.includes('input')) { debugInfo.skipped++; return; }
                                    if (className.includes('menu')) { debugInfo.skipped++; return; }
                                    if (className.includes('dropdown')) { debugInfo.skipped++; return; }
                                    if (className.includes('sidebar')) { debugInfo.skipped++; return; }
                                    if (className.includes('toolbar')) { debugInfo.skipped++; return; }
                                    if (className.includes('header')) { debugInfo.skipped++; return; }
                                    if (className.includes('footer')) { debugInfo.skipped++; return; }
                                    if (className.includes('modal')) { debugInfo.skipped++; return; }
                                    if (className.includes('tooltip')) { debugInfo.skipped++; return; }
                                    if (className.includes('picker')) { debugInfo.skipped++; return; }
                                    if (className.includes('select')) { debugInfo.skipped++; return; }
                                    if (className.includes('empty-pane')) { debugInfo.skipped++; return; }

                                    const text = el.innerText?.trim() || '';
                                    if (text.length < 30) { debugInfo.skipped++; return; }

                                    // Dedupe
                                    const key = text.substring(0, 100) + text.length;
                                    if (seenTexts.has(key)) { debugInfo.skipped++; return; }
                                    seenTexts.add(key);

                                    debugInfo.found++;
                                    candidates.push({
                                        text: text,
                                        len: text.length,
                                        isAssistant: className.includes('assistant') || 
                                                     className.includes('response') ||
                                                     className.includes('ai')
                                    });
                                });
                            } catch (e) {}
                        }

                        // Sort: prefer assistant messages, then longest
                        candidates.sort((a, b) => {
                            if (a.isAssistant !== b.isAssistant) {
                                return a.isAssistant ? -1 : 1;
                            }
                            return b.len - a.len;
                        });

                        return {
                            text: candidates.length > 0 ? candidates[0].text : null,
                            debug: debugInfo,
                            candidateCount: candidates.length
                        };
                    });

                    logger.debug(`getLatestResponse: checked=${result.debug.checked}, skipped=${result.debug.skipped}, found=${result.debug.found}, candidates=${result.candidateCount}`);

                    if (result.text && result.text.length > 30) {
                        // Apply noise filter
                        if (!this.isNoise(result.text)) {
                            logger.debug(`getLatestResponse: Found valid response (${result.text.length} chars)`);
                            return this.cleanResponse(result.text);
                        } else {
                            logger.debug('getLatestResponse: Response was noise, skipping');
                        }
                    }
                } catch (e) {
                    logger.debug(`getLatestResponse: Frame eval error: ${e.message}`);
                }
            }
        } catch (err) {
            logger.error('Get response error:', err.message);
        }

        logger.debug('getLatestResponse: No valid response found');
        return null;
    }

    /**
     * Chờ response mới từ AI
     */
    async waitForResponse(timeout = config.responseTimeout) {
        logger.info(`Waiting for AI response (max ${timeout / 1000}s)...`);

        const startTime = Date.now();
        let lastContent = this.lastResponseText;
        let stableCount = 0;
        const STABLE_THRESHOLD = 4;

        while (Date.now() - startTime < timeout) {
            await new Promise(r => setTimeout(r, config.pollInterval));

            const currentContent = await this.getLatestResponse();

            if (!currentContent) continue;

            // Skip if noise
            if (this.isNoise(currentContent)) {
                logger.debug('Skipping noise content');
                continue;
            }

            if (currentContent !== lastContent && currentContent !== this.lastResponseText) {
                lastContent = currentContent;
                stableCount = 0;
                logger.debug(`Content changing... (${currentContent.length} chars)`);
            } else if (currentContent.length > 30 && currentContent !== this.lastResponseText) {
                stableCount++;
                logger.debug(`Content stable ${stableCount}/${STABLE_THRESHOLD}`);

                if (stableCount >= STABLE_THRESHOLD) {
                    logger.info('Response complete!');
                    this.lastResponseText = currentContent;
                    return this.cleanResponse(currentContent);
                }
            }
        }

        logger.warn('Timeout - returning current content');
        const result = lastContent || 'Không nhận được phản hồi từ AI.';
        return this.cleanResponse(result);
    }

    /**
     * Chờ response với streaming callback
     * @param {Function} onChunk - Callback(content, isComplete)
     * @param {number} timeout - Timeout in ms
     */
    async waitForResponseStreaming(onChunk, timeout = config.responseTimeout) {
        logger.info(`Waiting for AI response with streaming (max ${timeout / 1000}s)...`);

        const startTime = Date.now();
        let lastContent = this.lastResponseText;
        let stableCount = 0;
        const STABLE_THRESHOLD = 4;
        let lastEmitLength = 0;

        while (Date.now() - startTime < timeout) {
            await new Promise(r => setTimeout(r, config.pollInterval));

            const currentContent = await this.getLatestResponse();

            if (!currentContent) continue;

            // Skip if noise
            if (this.isNoise(currentContent)) continue;

            // Emit chunk if content changed
            if (currentContent !== lastContent && currentContent !== this.lastResponseText) {
                lastContent = currentContent;
                stableCount = 0;

                // Only emit if content grew significantly
                if (currentContent.length > lastEmitLength + 20) {
                    try {
                        await onChunk(this.cleanResponse(currentContent), false);
                        lastEmitLength = currentContent.length;
                    } catch (e) {
                        logger.error('Streaming callback error:', e.message);
                    }
                }
            } else if (currentContent.length > 30 && currentContent !== this.lastResponseText) {
                stableCount++;

                if (stableCount >= STABLE_THRESHOLD) {
                    logger.info('Response complete!');
                    this.lastResponseText = currentContent;
                    const finalContent = this.cleanResponse(currentContent);
                    try {
                        await onChunk(finalContent, true);
                    } catch (e) {
                        logger.error('Final callback error:', e.message);
                    }
                    return finalContent;
                }
            }
        }

        logger.warn('Timeout - returning current content');
        const result = this.cleanResponse(lastContent || 'Không nhận được phản hồi từ AI.');
        try {
            await onChunk(result, true);
        } catch (e) {}
        return result;
    }

    /**
     * Đóng kết nối
     */
    async disconnect() {
        if (this.browser) {
            await this.browser.disconnect();
            this.browser = null;
            this.page = null;
            this.isConnected = false;
            logger.info('Disconnected from Antigravity');
        }
    }
}

module.exports = new AntigravityBridge();
