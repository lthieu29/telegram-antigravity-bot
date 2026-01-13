/**
 * Antigravity Bridge - CDP Connection Module
 * Kết nối và giao tiếp với Antigravity IDE qua Chrome DevTools Protocol
 */

const puppeteer = require('puppeteer-core');
const config = require('./config');

class AntigravityBridge {
    constructor() {
        this.browser = null;
        this.page = null;
        this.isConnected = false;
        this.lastResponseText = '';
    }

    /**
     * Kết nối đến Antigravity qua CDP
     */
    async connect() {
        if (this.isConnected) return true;

        console.log(`🔌 Đang kết nối đến Antigravity tại ${config.cdpUrl}...`);

        try {
            // Lấy WebSocket endpoint
            const versionRes = await fetch(`${config.cdpUrl}/json/version`);
            const versionData = await versionRes.json();
            const wsEndpoint = versionData.webSocketDebuggerUrl;

            console.log(`📡 WebSocket endpoint: ${wsEndpoint}`);

            // Kết nối Puppeteer
            this.browser = await puppeteer.connect({
                browserWSEndpoint: wsEndpoint,
                defaultViewport: null
            });

            // Tìm page Antigravity (ưu tiên workbench, không chọn Launchpad)
            const pages = await this.browser.pages();
            console.log(`📄 Tìm thấy ${pages.length} pages`);

            for (const page of pages) {
                const title = await page.title().catch(() => '');
                const url = page.url();
                console.log(`   - "${title}": ${url.substring(0, 50)}...`);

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
                console.log('✅ Đã kết nối Antigravity thành công!');
                return true;
            } else {
                throw new Error('Không tìm thấy page Antigravity');
            }

        } catch (err) {
            console.error('❌ Lỗi kết nối:', err.message);
            this.isConnected = false;
            return false;
        }
    }

    /**
     * Gửi tin nhắn đến Antigravity chat
     * @param {string} text - Nội dung tin nhắn
     */
    async sendMessage(text) {
        if (!this.isConnected) {
            const connected = await this.connect();
            if (!connected) return false;
        }

        console.log(`📝 Gửi tin nhắn: "${text.substring(0, 50)}..."`);

        try {
            // Tìm iframe chứa chat input
            const frames = this.page.frames();

            for (const frame of frames) {
                const frameUrl = frame.url();
                if (!frameUrl || frameUrl === 'about:blank') continue;
                if (!frameUrl.includes('extension')) continue;

                try {
                    // Tìm input element
                    const input = await frame.$('textarea, [contenteditable="true"], [role="textbox"]');
                    if (!input) continue;

                    console.log('✅ Tìm thấy input trong iframe');

                    // Clear và nhập text
                    await input.click({ clickCount: 3 }); // Select all
                    await this.page.keyboard.press('Backspace');
                    await input.type(text, { delay: 10 });
                    
                    // Nhấn Enter để gửi
                    await this.page.keyboard.press('Enter');

                    console.log('✅ Đã gửi tin nhắn!');

                    // Lưu lại text hiện tại để so sánh response mới
                    this.lastResponseText = await this.getLatestResponse();

                    return true;

                } catch (frameErr) {
                    // Frame này không có input, thử frame khác
                }
            }

            console.log('⚠️ Không tìm thấy input trong bất kỳ iframe nào');
            return false;

        } catch (err) {
            console.error('❌ Lỗi gửi tin nhắn:', err.message);
            return false;
        }
    }

    /**
     * Lấy response mới nhất từ AI
     */
    async getLatestResponse() {
        if (!this.page) return null;

        try {
            const frames = this.page.frames();

            for (const frame of frames) {
                const frameUrl = frame.url();
                if (!frameUrl || !frameUrl.includes('extension')) continue;

                try {
                    const response = await frame.evaluate(() => {
                        // Tìm các message containers
                        const selectors = [
                            '[class*="message"]',
                            '[class*="response"]',
                            '[class*="assistant"]',
                            '[class*="content"]'
                        ];

                        const seenTexts = new Set();
                        let latestText = '';
                        let maxLen = 0;

                        for (const selector of selectors) {
                            document.querySelectorAll(selector).forEach(el => {
                                const className = el.className?.toLowerCase?.() || '';
                                
                                // Skip UI elements
                                if (className.includes('input')) return;
                                if (className.includes('menu')) return;
                                if (className.includes('dropdown')) return;
                                if (className.includes('sidebar')) return;

                                const text = el.innerText?.trim() || '';
                                if (text.length < 30) return;

                                // Lấy text dài nhất
                                if (text.length > maxLen && !seenTexts.has(text)) {
                                    maxLen = text.length;
                                    latestText = text;
                                    seenTexts.add(text);
                                }
                            });
                        }

                        return latestText;
                    });

                    if (response && response.length > 30) {
                        return response;
                    }
                } catch (e) {
                    // Frame evaluation failed
                }
            }
        } catch (err) {
            console.error('❌ Lỗi lấy response:', err.message);
        }

        return null;
    }

    /**
     * Chờ response mới từ AI
     * @param {number} timeout - Thời gian chờ tối đa (ms)
     */
    async waitForResponse(timeout = config.responseTimeout) {
        console.log(`⏳ Đang chờ phản hồi từ AI (max ${timeout / 1000}s)...`);

        const startTime = Date.now();
        let lastContent = this.lastResponseText;
        let stableCount = 0;
        const STABLE_THRESHOLD = 4; // Chờ 4 chu kỳ ổn định (2 giây)

        while (Date.now() - startTime < timeout) {
            await new Promise(r => setTimeout(r, config.pollInterval));

            const currentContent = await this.getLatestResponse();

            if (!currentContent) continue;

            // Nếu content mới khác với trước đó
            if (currentContent !== lastContent && currentContent !== this.lastResponseText) {
                lastContent = currentContent;
                stableCount = 0; // Reset counter
                console.log(`📝 Content đang thay đổi... (${currentContent.length} chars)`);
            } else if (currentContent.length > 30 && currentContent !== this.lastResponseText) {
                stableCount++;
                console.log(`⏸️ Content ổn định ${stableCount}/${STABLE_THRESHOLD}`);

                if (stableCount >= STABLE_THRESHOLD) {
                    console.log('✅ Phản hồi hoàn tất!');
                    this.lastResponseText = currentContent;
                    return currentContent;
                }
            }
        }

        console.log('⚠️ Timeout - trả về content hiện tại');
        return lastContent || 'Không nhận được phản hồi từ AI.';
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
            console.log('👋 Đã ngắt kết nối Antigravity');
        }
    }
}

module.exports = new AntigravityBridge();
