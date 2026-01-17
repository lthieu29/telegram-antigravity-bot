/**
 * DOM Debug - Dump cấu trúc DOM của Antigravity để phân tích
 * Gửi prompt /explain đầy đủ và đợi 120s
 */
require('dotenv').config();

const fs = require('fs');
const TEST_FOLDER = 'Zalo';
const WAIT_TIME = 600000; // 300s (5 phút) cho AI xử lý

// Lấy prompt từ commands.js
const commands = require('./src/commands');
const EXPLAIN_PROMPT = commands.getPrompt('explain');

async function debugDOM() {
    console.log('Starting DOM debug...');
    
    const launcher = require('./src/launcher');
    const antigravity = require('./src/antigravity');
    
    // 1. Open folder
    console.log('1. Opening folder...');
    const result = await launcher.openAntigravity(TEST_FOLDER);
    if (!result.success) {
        console.log('Error:', result.message);
        process.exit(1);
    }
    
    // 2. Wait for UI
    console.log('2. Waiting 5s for UI...');
    await new Promise(r => setTimeout(r, 5000));
    
    // 3. Connect
    console.log('3. Connecting to CDP...');
    const connected = await antigravity.connect();
    if (!connected) {
        console.log('Failed to connect');
        process.exit(1);
    }
    
    // 4. Send /explain prompt
    console.log('4. Sending /explain prompt...');
    console.log(`   Prompt length: ${EXPLAIN_PROMPT.length} chars`);
    const sent = await antigravity.sendMessage(EXPLAIN_PROMPT);
    console.log('   Sent:', sent);
    
    if (!sent) {
        console.log('Failed to send message');
        process.exit(1);
    }
    
    // 5. Wait 120s for AI to process
    console.log(`5. Waiting ${WAIT_TIME/1000}s for AI to complete...`);
    const startTime = Date.now();
    while (Date.now() - startTime < WAIT_TIME) {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        process.stdout.write(`\r   Elapsed: ${elapsed}s / ${WAIT_TIME/1000}s`);
        await new Promise(r => setTimeout(r, 5000));
    }
    console.log('\n');
    
    // 6. Dump DOM structure từ TẤT CẢ frames
    console.log('6. Dumping DOM structure from ALL frames...');
    
    const page = antigravity.page;
    const frames = page.frames();
    let domDump = `=== DOM DUMP at ${new Date().toISOString()} ===\n`;
    domDump += `Command: /explain\n`;
    domDump += `Wait time: ${WAIT_TIME/1000}s\n\n`;
    domDump += `Total frames: ${frames.length}\n\n`;
    
    for (let i = 0; i < frames.length; i++) {
        const frame = frames[i];
        const frameUrl = frame.url();
        
        domDump += `\n${'='.repeat(80)}\n`;
        domDump += `FRAME ${i}: ${frameUrl || '(empty)'}\n`;
        domDump += `${'='.repeat(80)}\n\n`;
        
        if (!frameUrl || frameUrl === 'about:blank') {
            domDump += '(empty frame - skipped)\n';
            continue;
        }
        
        try {
            const domInfo = await frame.evaluate(() => {
                const result = {
                    elements: [],
                    bodyText: document.body?.innerText?.substring(0, 500) || '(no body)'
                };
                
                // Find all potential message containers
                const selectors = [
                    '[class*="message"]',
                    '[class*="response"]', 
                    '[class*="assistant"]',
                    '[class*="thinking"]',
                    '[class*="thought"]',
                    '[class*="turn-"]',
                    '[class*="content"]',
                    '[class*="prose"]',
                    '[class*="chat"]',
                    '[class*="bubble"]',
                    'article',
                    '[data-role]',
                    '[aria-label*="message"]',
                    '[aria-label*="response"]',
                    // Thêm generic selectors
                    'div > p',
                    'section'
                ];
                
                const seenTexts = new Set();
                
                for (const selector of selectors) {
                    try {
                        document.querySelectorAll(selector).forEach(el => {
                            const text = (el.innerText || '').trim();
                            if (text.length < 30) return;
                            
                            // Dedupe by text preview
                            const key = text.substring(0, 100);
                            if (seenTexts.has(key)) return;
                            seenTexts.add(key);
                            
                            // Get parent chain
                            let parentChain = [];
                            let parent = el.parentElement;
                            for (let j = 0; j < 3 && parent; j++) {
                                parentChain.push({
                                    tag: parent.tagName,
                                    class: parent.className?.toString?.()?.substring(0, 80) || ''
                                });
                                parent = parent.parentElement;
                            }
                            
                            result.elements.push({
                                selector: selector,
                                tagName: el.tagName,
                                className: el.className?.toString?.() || '',
                                id: el.id || '',
                                ariaLabel: el.getAttribute('aria-label') || '',
                                dataRole: el.getAttribute('data-role') || '',
                                textPreview: text.substring(0, 400),
                                textLength: text.length,
                                parentChain: parentChain,
                                childCount: el.children.length
                            });
                        });
                    } catch (e) {}
                }
                
                return result;
            });
            
            domDump += `Body text preview: "${domInfo.bodyText}"\n\n`;
            domDump += `Found ${domInfo.elements.length} unique elements:\n\n`;
            
            for (const el of domInfo.elements) {
                domDump += `${'─'.repeat(60)}\n`;
                domDump += `Selector: ${el.selector}\n`;
                domDump += `Tag: ${el.tagName}\n`;
                domDump += `Class: ${el.className}\n`;
                domDump += `ID: ${el.id || '(none)'}\n`;
                domDump += `aria-label: ${el.ariaLabel || '(none)'}\n`;
                domDump += `data-role: ${el.dataRole || '(none)'}\n`;
                domDump += `Children: ${el.childCount}\n`;
                domDump += `Text Length: ${el.textLength}\n`;
                domDump += `Parent Chain:\n`;
                for (const p of el.parentChain) {
                    domDump += `  └─ ${p.tag} class="${p.class}"\n`;
                }
                domDump += `Text Preview:\n`;
                domDump += `  "${el.textPreview}"\n\n`;
            }
            
        } catch (e) {
            domDump += `Error evaluating frame: ${e.message}\n`;
        }
    }
    
    // Save to file
    const dumpFile = 'logs/dom-dump.txt';
    fs.writeFileSync(dumpFile, domDump);
    console.log(`7. DOM dump saved to: ${dumpFile}`);
    console.log(`   File size: ${fs.statSync(dumpFile).size} bytes`);
    
    await antigravity.disconnect();
    console.log('Done!');
    process.exit(0);
}

debugDOM().catch(err => {
    console.error('Error:', err.message);
    process.exit(1);
});
