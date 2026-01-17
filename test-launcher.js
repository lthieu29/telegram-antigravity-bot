/**
 * Test Launcher - Kiểm tra quy trình mở Antigravity và chat
 * Chạy: node test-launcher.js
 */

require('dotenv').config();
const launcher = require('./src/launcher');
const antigravity = require('./src/antigravity');

const TEST_FOLDER = 'Zalo'; // Folder để test
const TEST_MESSAGE = 'Xin chào';
const UI_WAIT_TIME = 8000; // 8s cho UI load
const RESPONSE_TIMEOUT = 15000; // 15s cho response (giảm để test nhanh)

async function runTest() {
    console.log('='.repeat(60));
    console.log('TEST: Launcher + Antigravity Chat');
    console.log('='.repeat(60));
    console.log();

    try {
        // Step 1: List folders
        console.log('[1/4] Listing folders...');
        const folders = launcher.listFolders();
        if (folders.length === 0) {
            throw new Error('No folders found');
        }
        console.log(`✅ Found ${folders.length} folders`);
        
        // Check test folder exists
        const testFolder = folders.find(f => f.name === TEST_FOLDER);
        if (!testFolder) {
            console.log('Available folders:', folders.map(f => f.name).join(', '));
            throw new Error(`Test folder "${TEST_FOLDER}" not found`);
        }
        console.log(`✅ Test folder exists: ${testFolder.path}`);
        console.log();

        // Step 2: Open Antigravity with folder
        console.log(`[2/4] Opening Antigravity with folder: ${TEST_FOLDER}...`);
        const openResult = await launcher.openAntigravity(TEST_FOLDER);
        console.log(`Result: ${openResult.message}`);
        
        if (!openResult.success) {
            throw new Error('Could not open Antigravity');
        }
        console.log('✅ Antigravity opened successfully');
        console.log();

        // Wait for UI to fully load
        console.log(`[2.5/4] Waiting for Antigravity UI to load (${UI_WAIT_TIME/1000}s)...`);
        await new Promise(r => setTimeout(r, UI_WAIT_TIME));
        console.log('✅ UI wait complete');
        console.log();

        // Step 3: Connect to CDP
        console.log('[3/4] Connecting to CDP...');
        const connected = await antigravity.connect();
        if (!connected) {
            throw new Error('Could not connect to CDP');
        }
        console.log('✅ CDP connected');
        console.log();

        // Step 4: Send test message with timeout
        console.log(`[4/4] Sending message: "${TEST_MESSAGE}"...`);
        
        const sent = await antigravity.sendMessage(TEST_MESSAGE);
        if (!sent) {
            throw new Error('Failed to send message');
        }
        console.log('✅ Message sent, waiting for AI response...');
        
        // Wait for AI response
        let response;
        try {
            response = await Promise.race([
                antigravity.waitForResponse(RESPONSE_TIMEOUT),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Response timeout')), RESPONSE_TIMEOUT + 5000)
                )
            ]);
        } catch (err) {
            console.log(`⚠️ ${err.message}`);
            response = '(timeout - no response received)';
        }
        
        console.log();
        console.log('='.repeat(60));
        console.log('RESPONSE FROM ANTIGRAVITY:');
        console.log('='.repeat(60));
        console.log(response || '(no response)');
        console.log('='.repeat(60));
        console.log();

        console.log('✅ TEST COMPLETED!');
        
    } catch (err) {
        console.error(`❌ Test failed: ${err.message}`);
        process.exitCode = 1;
    } finally {
        // Cleanup
        try {
            await antigravity.disconnect();
            console.log('✅ Disconnected from CDP');
        } catch (e) {
            // Ignore disconnect errors
        }
        
        // Force exit after cleanup
        setTimeout(() => process.exit(process.exitCode || 0), 1000);
    }
}

// Run test
runTest();
