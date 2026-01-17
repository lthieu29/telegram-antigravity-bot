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
            logger.debug(`sendMessage: Found ${frames.length} frames`);

            // CRITICAL: Chỉ tìm input trong cascade-panel.html (chat panel)
            // Frame 0 là workbench.html (có input Task panel - SAI)
            // Frame 1 là cascade-panel.html (có input Chat - ĐÚNG)
            let chatFrame = null;
            
            for (const frame of frames) {
                const frameUrl = frame.url();
                logger.debug(`sendMessage: Checking frame: ${frameUrl?.substring(0, 80) || 'empty'}...`);
                
                if (!frameUrl) continue;
                
                // Chỉ chấp nhận cascade-panel.html
                if (frameUrl.includes('cascade-panel')) {
                    chatFrame = frame;
                    logger.info(`sendMessage: Found cascade-panel frame!`);
                    break;
                }
            }
            
            if (!chatFrame) {
                logger.warn('sendMessage: cascade-panel frame not found!');
                return false;
            }

            try {
                const input = await chatFrame.$('textarea, [contenteditable="true"], [role="textbox"]');
                if (!input) {
                    logger.warn(`sendMessage: No input in cascade-panel frame`);
                    return false;
                }

                logger.info('Found chat input in cascade-panel');

                // Focus the input
                await input.focus();
                await input.click();
                
                // For short messages, use type() directly (fast enough)
                // For long messages, chunk it
                if (sanitizedText.length <= 100) {
                    await input.type(sanitizedText, { delay: 0 });
                } else {
                    // Type in chunks to avoid timeout
                    const chunks = sanitizedText.match(/.{1,50}/g) || [];
                    for (const chunk of chunks) {
                        await input.type(chunk, { delay: 0 });
                    }
                }
                
                logger.debug('Text typed successfully');
                
                // Small delay
                await new Promise(r => setTimeout(r, 200));
                
                // Press Enter to send
                await chatFrame.page().keyboard.press('Enter');

                logger.info('Message sent!');

                this.lastResponseText = await this.getLatestResponse();
                return true;

            } catch (frameErr) {
                logger.error(`sendMessage frame error: ${frameErr.message}`);
                return false;
            }

        } catch (err) {
            logger.error('Send message error:', err.message);
            return false;
        }
    }

    /**
     * Lấy response mới nhất từ AI (với noise filtering)
     * V4: Filter dựa trên DOM structure - Thinking có opacity-70, Response không có
     */
    async getLatestResponse() {
        if (!this.page) {
            logger.debug('getLatestResponse: No page');
            return null;
        }

        try {
            const frames = this.page.frames();
            logger.debug(`getLatestResponse: Found ${frames.length} frames`);

            // Chỉ tìm trong cascade-panel.html
            let chatFrame = null;
            for (const frame of frames) {
                const frameUrl = frame.url();
                if (frameUrl && frameUrl.includes('cascade-panel')) {
                    chatFrame = frame;
                    break;
                }
            }
            
            if (!chatFrame) {
                logger.debug('getLatestResponse: cascade-panel frame not found');
                return null;
            }

            const frameUrl = chatFrame.url();
            logger.debug(`getLatestResponse: Using cascade-panel frame`);

            try {
                const result = await chatFrame.evaluate(() => {
                        const candidates = [];
                        let debugInfo = { checked: 0, skipped: 0, found: 0 };
                        
                        // Helper: Convert HTML to text with bullet points preserved
                        function htmlToText(el) {
                            let text = '';
                            
                            function processNode(node) {
                                if (node.nodeType === Node.TEXT_NODE) {
                                    text += node.textContent;
                                } else if (node.nodeType === Node.ELEMENT_NODE) {
                                    const tag = node.tagName.toLowerCase();
                                    
                                    // Add bullet for list items
                                    if (tag === 'li') {
                                        const parent = node.parentElement?.tagName?.toLowerCase();
                                        if (parent === 'ol') {
                                            // Numbered list - find index
                                            const items = Array.from(node.parentElement.children);
                                            const idx = items.indexOf(node) + 1;
                                            text += `\n${idx}. `;
                                        } else {
                                            text += '\n• ';
                                        }
                                    }
                                    
                                    // Add newline for block elements
                                    if (['p', 'div', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tag)) {
                                        if (text && !text.endsWith('\n')) text += '\n';
                                    }
                                    
                                    // Process children
                                    for (const child of node.childNodes) {
                                        processNode(child);
                                    }
                                    
                                    // Add newline after block elements
                                    if (['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tag)) {
                                        if (!text.endsWith('\n')) text += '\n';
                                    }
                                }
                            }
                            
                            processNode(el);
                            return text.trim().replace(/\n{3,}/g, '\n\n');
                        }

                        // Tìm tất cả elements có class "prose" (chứa content)
                        document.querySelectorAll('[class*="prose"]').forEach(el => {
                            debugInfo.checked++;
                            const className = el.className?.toString?.() || '';
                            
                            // CRITICAL: Skip thinking content - có opacity-70 trong class
                            if (className.includes('opacity-70')) {
                                debugInfo.skipped++;
                                return;
                            }
                            
                            // Skip UI elements
                            if (className.includes('input') || className.includes('menu')) {
                                debugInfo.skipped++;
                                return;
                            }
                            
                            // Check parent - thinking sections có parent với max-h-[200px]
                            const parentClass = el.parentElement?.className?.toString?.() || '';
                            if (parentClass.includes('max-h-[200px]') || parentClass.includes('overflow-y-auto')) {
                                debugInfo.skipped++;
                                return;
                            }
                            
                            // Use custom htmlToText to preserve bullet points
                            const text = htmlToText(el);
                            if (text.length < 50) {
                                debugInfo.skipped++;
                                return;
                            }
                            
                            // Skip if text starts with thinking patterns
                            if (/^(I'm currently|I've|My plan|Initiating|Verifying|Considering|Examining|Analyzing|Acknowledging|Assessing)/i.test(text)) {
                                debugInfo.skipped++;
                                return;
                            }
                            
                            debugInfo.found++;
                            candidates.push({
                                text: text,
                                len: text.length,
                                className: className.substring(0, 100),
                                parentClass: parentClass.substring(0, 100),
                                // Prefer elements with Vietnamese content or XML tags
                                hasVietnamese: /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text),
                                hasXmlTags: /<\/?[a-z_]+>/i.test(text)
                            });
                        });

                        // Sort: prefer Vietnamese content, XML tags, then longest
                        candidates.sort((a, b) => {
                            if (a.hasVietnamese !== b.hasVietnamese) {
                                return a.hasVietnamese ? -1 : 1;
                            }
                            if (a.hasXmlTags !== b.hasXmlTags) {
                                return a.hasXmlTags ? -1 : 1;
                            }
                            return b.len - a.len;
                        });

                        return {
                            text: candidates.length > 0 ? candidates[0].text : null,
                            debug: debugInfo,
                            candidateCount: candidates.length,
                            topCandidate: candidates[0] ? {
                                len: candidates[0].len,
                                hasVi: candidates[0].hasVietnamese,
                                hasXml: candidates[0].hasXmlTags
                            } : null
                        };
                    });

                    logger.debug(`getLatestResponse: checked=${result.debug.checked}, skipped=${result.debug.skipped}, found=${result.debug.found}, candidates=${result.candidateCount}`);
                    if (result.topCandidate) {
                        logger.debug(`getLatestResponse: Top candidate - len=${result.topCandidate.len}, hasVi=${result.topCandidate.hasVi}, hasXml=${result.topCandidate.hasXml}`);
                    }

                    if (result.text && result.text.length > 50) {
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
        } catch (err) {
            logger.error('Get response error:', err.message);
        }

        logger.debug('getLatestResponse: No valid response found');
        return null;
    }

    /**
     * Chờ response mới từ AI
     * V2: Smart detection - check tốc độ thay đổi content thay vì chỉ stable count
     */
    async waitForResponse(timeout = config.responseTimeout) {
        logger.info(`Waiting for AI response (max ${timeout / 1000}s)...`);

        const startTime = Date.now();
        let lastContent = this.lastResponseText;
        let lastLength = 0;
        let stableCount = 0;
        let slowCount = 0;  // Đếm số lần content tăng chậm
        
        const STABLE_THRESHOLD = 5;  // Tăng từ 4 lên 5
        const SLOW_THRESHOLD = 3;    // 3 lần tăng chậm liên tiếp = xong
        const SLOW_GROWTH = 50;      // < 50 chars/poll = tăng chậm

        while (Date.now() - startTime < timeout) {
            await new Promise(r => setTimeout(r, config.pollInterval));

            const currentContent = await this.getLatestResponse();

            if (!currentContent) continue;

            // Skip if noise
            if (this.isNoise(currentContent)) {
                logger.debug('Skipping noise content');
                continue;
            }

            const currentLength = currentContent.length;
            const growth = currentLength - lastLength;

            if (currentContent !== lastContent && currentContent !== this.lastResponseText) {
                lastContent = currentContent;
                stableCount = 0;
                
                // Check tốc độ tăng
                if (growth > 0 && growth < SLOW_GROWTH && currentLength > 500) {
                    slowCount++;
                    logger.debug(`Content growing slowly: +${growth} chars (slow ${slowCount}/${SLOW_THRESHOLD})`);
                    
                    if (slowCount >= SLOW_THRESHOLD) {
                        logger.info('Response complete (slow growth detected)!');
                        this.lastResponseText = currentContent;
                        return this.cleanResponse(currentContent);
                    }
                } else {
                    slowCount = 0;
                    logger.debug(`Content changing... (${currentLength} chars, +${growth})`);
                }
                
                lastLength = currentLength;
            } else if (currentLength > 30 && currentContent !== this.lastResponseText) {
                stableCount++;
                logger.debug(`Content stable ${stableCount}/${STABLE_THRESHOLD}`);

                if (stableCount >= STABLE_THRESHOLD) {
                    logger.info('Response complete!');
                    this.lastResponseText = currentContent;
                    return this.cleanResponse(currentContent);
                }
            }
        }

        // Timeout - nhưng vẫn trả về content nếu có
        logger.warn('Timeout - returning current content');
        if (lastContent && lastContent.length > 100) {
            logger.info(`Returning partial response (${lastContent.length} chars)`);
            this.lastResponseText = lastContent;
            return this.cleanResponse(lastContent);
        }
        return this.cleanResponse(lastContent || 'Không nhận được phản hồi từ AI.');
    }

    /**
     * Chờ response với streaming callback
     * V2: Smart detection - check tốc độ thay đổi content
     * @param {Function} onChunk - Callback(content, isComplete)
     * @param {number} timeout - Timeout in ms
     */
    async waitForResponseStreaming(onChunk, timeout = config.responseTimeout) {
        logger.info(`Waiting for AI response with streaming (max ${timeout / 1000}s)...`);

        const startTime = Date.now();
        let lastContent = this.lastResponseText;
        let lastLength = 0;
        let stableCount = 0;
        let slowCount = 0;
        let lastEmitLength = 0;
        
        const STABLE_THRESHOLD = 5;
        const SLOW_THRESHOLD = 3;
        const SLOW_GROWTH = 50;

        while (Date.now() - startTime < timeout) {
            await new Promise(r => setTimeout(r, config.pollInterval));

            const currentContent = await this.getLatestResponse();

            if (!currentContent) continue;

            // Skip if noise
            if (this.isNoise(currentContent)) continue;

            const currentLength = currentContent.length;
            const growth = currentLength - lastLength;

            // Emit chunk if content changed
            if (currentContent !== lastContent && currentContent !== this.lastResponseText) {
                lastContent = currentContent;
                stableCount = 0;

                // Only emit if content grew significantly
                if (currentLength > lastEmitLength + 20) {
                    try {
                        await onChunk(this.cleanResponse(currentContent), false);
                        lastEmitLength = currentLength;
                    } catch (e) {
                        logger.error('Streaming callback error:', e.message);
                    }
                }
                
                // Check tốc độ tăng
                if (growth > 0 && growth < SLOW_GROWTH && currentLength > 500) {
                    slowCount++;
                    if (slowCount >= SLOW_THRESHOLD) {
                        logger.info('Response complete (slow growth detected)!');
                        this.lastResponseText = currentContent;
                        const finalContent = this.cleanResponse(currentContent);
                        try {
                            await onChunk(finalContent, true);
                        } catch (e) {}
                        return finalContent;
                    }
                } else {
                    slowCount = 0;
                }
                
                lastLength = currentLength;
            } else if (currentLength > 30 && currentContent !== this.lastResponseText) {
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
