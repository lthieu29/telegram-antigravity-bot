/**
 * Simple Test - Test mở Antigravity và gửi message
 * Dùng polling giống AntiBridge (không đợi cố định)
 */
require('dotenv').config();

const TEST_FOLDER = 'Zalo';
const TEST_MESSAGE = 'Xin chào';
const POLL_INTERVAL = 500;      // Poll mỗi 500ms
const STABLE_THRESHOLD = 3;     // Chờ 3 cycles ổn định (1.5s)
const MAX_WAIT = 30000;         // Tối đa 30s

async function test() {
    console.log('Starting simple test...');
    
    const launcher = require('./src/launcher');
    const antigravity = require('./src/antigravity');
    
    // 1. Open folder
    console.log('1. Opening folder...');
    const result = await launcher.openAntigravity(TEST_FOLDER);
    console.log('Open result:', result.success ? 'OK' : 'FAIL');
    if (!result.success) {
        console.log('Error:', result.message);
        process.exit(1);
    }
    
    // 2. Wait for UI to load then connect
    console.log('2. Waiting for UI to load (5s)...');
    await new Promise(r => setTimeout(r, 5000)); // 5s cho UI load
    
    console.log('3. Connecting to CDP...');
    const connected = await antigravity.connect();
    console.log('Connected:', connected);
    if (!connected) process.exit(1);
    
    // 4. Send message
    console.log('3. Sending message:', TEST_MESSAGE);
    const sent = await antigravity.sendMessage(TEST_MESSAGE);
    console.log('Sent:', sent);
    if (!sent) {
        console.log('Failed to send message');
        process.exit(1);
    }
    
    // 4. Poll for response (giống AntiBridge)
    console.log('4. Polling for response...');
    const startTime = Date.now();
    let lastContent = '';
    let stableCount = 0;
    let response = null;
    
    while (Date.now() - startTime < MAX_WAIT) {
        await new Promise(r => setTimeout(r, POLL_INTERVAL));
        
        const currentContent = await antigravity.getLatestResponse();
        
        if (!currentContent) {
            console.log('   ... waiting for response');
            continue;
        }
        
        // Check if content changed
        if (currentContent !== lastContent) {
            lastContent = currentContent;
            stableCount = 0;
            console.log(`   ... content changing (${currentContent.length} chars)`);
        } else {
            stableCount++;
            console.log(`   ... stable ${stableCount}/${STABLE_THRESHOLD}`);
            
            if (stableCount >= STABLE_THRESHOLD) {
                response = currentContent;
                break;
            }
        }
    }
    
    // 5. Show result
    console.log('\n' + '='.repeat(60));
    console.log('RESPONSE:');
    console.log('='.repeat(60));
    console.log(response || '(no response)');
    console.log('='.repeat(60));
    
    // Cleanup
    await antigravity.disconnect();
    console.log('\nDone!');
    process.exit(0);
}

test().catch(err => {
    console.error('Error:', err.message);
    process.exit(1);
});
