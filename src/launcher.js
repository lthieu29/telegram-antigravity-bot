/**
 * Launcher Module - Antigravity Launcher with Folder Selection
 * Liệt kê folders và mở Antigravity với folder được chọn
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const config = require('./config');
const logger = require('./logger');

class Launcher {
    constructor() {
        this.antigravityProcess = null;
        this.cdpPort = 9000;
        this.maxWaitTime = 15000; // 15 seconds
    }

    /**
     * Liệt kê folders trong workspace base path
     * @returns {Array<{name: string, path: string}>}
     */
    listFolders() {
        const basePath = config.workspaceBasePath;
        logger.info(`Listing folders in: ${basePath}`);

        if (!basePath) {
            logger.error('WORKSPACE_BASE_PATH not configured');
            return [];
        }

        if (!fs.existsSync(basePath)) {
            logger.error(`Base path does not exist: ${basePath}`);
            return [];
        }

        try {
            const items = fs.readdirSync(basePath, { withFileTypes: true });
            const folders = items
                .filter(item => item.isDirectory())
                .filter(item => !item.name.startsWith('.')) // Skip hidden
                .filter(item => !['node_modules', '__pycache__', '.git'].includes(item.name))
                .map(item => ({
                    name: item.name,
                    path: path.join(basePath, item.name)
                }))
                .sort((a, b) => a.name.localeCompare(b.name));

            logger.info(`Found ${folders.length} folders`);
            return folders;
        } catch (err) {
            logger.error('Error listing folders:', err.message);
            return [];
        }
    }

    /**
     * Validate folder name (prevent path traversal)
     * @param {string} folderName 
     * @returns {boolean}
     */
    isValidFolderName(folderName) {
        if (!folderName) return false;
        if (folderName.includes('..')) return false;
        if (folderName.includes('/')) return false;
        if (folderName.includes('\\')) return false;
        if (folderName.startsWith('.')) return false;
        return true;
    }

    /**
     * Kiểm tra CDP có đang listen không
     * @returns {Promise<boolean>}
     */
    async isCDPReady() {
        try {
            const response = await fetch(`http://127.0.0.1:${this.cdpPort}/json/version`);
            return response.ok;
        } catch (err) {
            return false;
        }
    }

    /**
     * Chờ CDP sẵn sàng
     * @param {number} timeout - Timeout in ms
     * @returns {Promise<boolean>}
     */
    async waitForCDP(timeout = this.maxWaitTime) {
        logger.info(`Waiting for CDP on port ${this.cdpPort}...`);
        const startTime = Date.now();

        while (Date.now() - startTime < timeout) {
            if (await this.isCDPReady()) {
                logger.info('CDP is ready!');
                return true;
            }
            await new Promise(r => setTimeout(r, 1000));
        }

        logger.warn(`CDP not ready after ${timeout / 1000}s`);
        return false;
    }

    /**
     * Kill existing Antigravity processes
     * Cross-platform: Windows uses taskkill, Linux uses pkill
     */
    async killExisting() {
        return new Promise((resolve) => {
            const isWindows = process.platform === 'win32';
            let kill;
            
            if (isWindows) {
                // Windows: taskkill /F /IM antigravity.exe
                kill = spawn('taskkill', ['/F', '/IM', 'antigravity.exe'], { shell: true });
            } else {
                // Linux/Mac: pkill -f antigravity
                kill = spawn('pkill', ['-f', 'antigravity']);
            }
            
            kill.on('close', () => {
                logger.info('Killed existing Antigravity processes');
                setTimeout(resolve, 1000);
            });
            kill.on('error', () => resolve());
        });
    }

    /**
     * Mở Antigravity với folder được chọn
     * @param {string} folderName - Tên folder (không phải full path)
     * @returns {Promise<{success: boolean, message: string}>}
     */
    async openAntigravity(folderName) {
        // Validate folder name
        if (!this.isValidFolderName(folderName)) {
            logger.error(`Invalid folder name: ${folderName}`);
            return { success: false, message: 'Tên folder không hợp lệ!' };
        }

        const basePath = config.workspaceBasePath;
        const folderPath = path.join(basePath, folderName);

        // Check folder exists
        if (!fs.existsSync(folderPath) || !fs.statSync(folderPath).isDirectory()) {
            logger.error(`Folder not found: ${folderPath}`);
            return { success: false, message: `Folder không tồn tại: ${folderName}` };
        }

        const antigravityPath = config.antigravityPath;
        if (!fs.existsSync(antigravityPath)) {
            logger.error(`Antigravity not found: ${antigravityPath}`);
            return { success: false, message: `Antigravity không tìm thấy: ${antigravityPath}` };
        }

        // Check if CDP already running
        if (await this.isCDPReady()) {
            logger.info('CDP already running, killing existing process...');
            await this.killExisting();
        }

        // Launch Antigravity
        logger.info(`Launching Antigravity with folder: ${folderPath}`);
        
        try {
            const isWindows = process.platform === 'win32';
            const spawnOptions = isWindows 
                ? { shell: true, windowsHide: false }  // Windows: use shell for .cmd files
                : { detached: true, stdio: 'ignore' }; // Linux: detach process
            
            this.antigravityProcess = spawn(antigravityPath, [
                `--remote-debugging-port=${this.cdpPort}`,
                folderPath
            ], spawnOptions);

            if (!isWindows) {
                this.antigravityProcess.unref();
            }
            logger.info(`Antigravity spawned with PID: ${this.antigravityProcess.pid}`);

            // Wait for CDP
            const cdpReady = await this.waitForCDP();

            if (cdpReady) {
                return { 
                    success: true, 
                    message: `✅ Antigravity đã mở với folder: ${folderName}\n🔌 CDP: http://127.0.0.1:${this.cdpPort}` 
                };
            } else {
                return { 
                    success: false, 
                    message: '⚠️ Antigravity đã mở nhưng CDP chưa sẵn sàng. Thử /reconnect sau vài giây.' 
                };
            }
        } catch (err) {
            logger.error(`Failed to launch Antigravity: ${err.message}`);
            return { success: false, message: `Lỗi mở Antigravity: ${err.message}` };
        }
    }
}

module.exports = new Launcher();
