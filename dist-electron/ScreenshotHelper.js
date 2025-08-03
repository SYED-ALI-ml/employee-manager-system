"use strict";
// ScreenshotHelper.ts
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScreenshotHelper = void 0;
const node_path_1 = __importDefault(require("node:path"));
const node_fs_1 = __importDefault(require("node:fs"));
const electron_1 = require("electron");
const uuid_1 = require("uuid");
const screenshot_desktop_1 = __importDefault(require("screenshot-desktop"));
class ScreenshotHelper {
    screenshotQueue = [];
    extraScreenshotQueue = [];
    MAX_SCREENSHOTS = 5;
    screenshotDir;
    extraScreenshotDir;
    autoScreenshotDir;
    view = "queue";
    // Auto-screenshot functionality
    autoScreenshotTimer = null;
    autoScreenshotEnabled = false;
    autoScreenshotInterval = 15 * 60 * 1000; // 15 minutes in milliseconds
    constructor(view = "queue") {
        this.view = view;
        // Initialize directories
        this.screenshotDir = node_path_1.default.join(electron_1.app.getPath("userData"), "screenshots");
        this.extraScreenshotDir = node_path_1.default.join(electron_1.app.getPath("userData"), "extra_screenshots");
        this.autoScreenshotDir = node_path_1.default.join(electron_1.app.getPath("userData"), "automated_screenshots");
        // Create directories if they don't exist
        this.ensureDirectoryExists(this.screenshotDir);
        this.ensureDirectoryExists(this.extraScreenshotDir);
        this.ensureDirectoryExists(this.autoScreenshotDir);
    }
    getView() {
        return this.view;
    }
    setView(view) {
        this.view = view;
    }
    getScreenshotQueue() {
        return this.screenshotQueue;
    }
    getExtraScreenshotQueue() {
        return this.extraScreenshotQueue;
    }
    clearQueues() {
        // Clear screenshotQueue
        this.screenshotQueue.forEach((screenshotPath) => {
            node_fs_1.default.unlink(screenshotPath, (err) => {
                if (err)
                    console.error(`Error deleting screenshot at ${screenshotPath}:`, err);
            });
        });
        this.screenshotQueue = [];
        // Clear extraScreenshotQueue
        this.extraScreenshotQueue.forEach((screenshotPath) => {
            node_fs_1.default.unlink(screenshotPath, (err) => {
                if (err)
                    console.error(`Error deleting extra screenshot at ${screenshotPath}:`, err);
            });
        });
        this.extraScreenshotQueue = [];
    }
    async takeScreenshot(hideMainWindow, showMainWindow) {
        hideMainWindow();
        let screenshotPath = "";
        if (this.view === "queue") {
            screenshotPath = node_path_1.default.join(this.screenshotDir, `${(0, uuid_1.v4)()}.png`);
            await (0, screenshot_desktop_1.default)({ filename: screenshotPath });
            this.screenshotQueue.push(screenshotPath);
            if (this.screenshotQueue.length > this.MAX_SCREENSHOTS) {
                const removedPath = this.screenshotQueue.shift();
                if (removedPath) {
                    try {
                        await node_fs_1.default.promises.unlink(removedPath);
                    }
                    catch (error) {
                        console.error("Error removing old screenshot:", error);
                    }
                }
            }
        }
        else {
            screenshotPath = node_path_1.default.join(this.extraScreenshotDir, `${(0, uuid_1.v4)()}.png`);
            await (0, screenshot_desktop_1.default)({ filename: screenshotPath });
            this.extraScreenshotQueue.push(screenshotPath);
            if (this.extraScreenshotQueue.length > this.MAX_SCREENSHOTS) {
                const removedPath = this.extraScreenshotQueue.shift();
                if (removedPath) {
                    try {
                        await node_fs_1.default.promises.unlink(removedPath);
                    }
                    catch (error) {
                        console.error("Error removing old screenshot:", error);
                    }
                }
            }
        }
        showMainWindow();
        return screenshotPath;
    }
    async getImagePreview(filepath) {
        try {
            const data = await node_fs_1.default.promises.readFile(filepath);
            return `data:image/png;base64,${data.toString("base64")}`;
        }
        catch (error) {
            console.error("Error reading image:", error);
            throw error;
        }
    }
    async deleteScreenshot(path) {
        try {
            await node_fs_1.default.promises.unlink(path);
            if (this.view === "queue") {
                this.screenshotQueue = this.screenshotQueue.filter((filePath) => filePath !== path);
            }
            else {
                this.extraScreenshotQueue = this.extraScreenshotQueue.filter((filePath) => filePath !== path);
            }
            return { success: true };
        }
        catch (error) {
            console.error("Error deleting file:", error);
            return { success: false, error: error.message };
        }
    }
    /**
     * Start automated screenshot capture
     */
    startAutomatedScreenshots(options = {}) {
        if (this.autoScreenshotEnabled) {
            console.log("Automated screenshots are already running");
            return;
        }
        this.autoScreenshotEnabled = options.enabled ?? true;
        if (options.interval) {
            this.autoScreenshotInterval = options.interval * 60 * 1000; // convert minutes to milliseconds
        }
        if (!this.autoScreenshotEnabled) {
            return;
        }
        console.log(`Starting automated screenshots every ${options.interval || 15} minutes`);
        // Take initial screenshot
        this.takeAutomatedScreenshot();
        // Set up timer for periodic screenshots
        this.autoScreenshotTimer = setInterval(() => {
            this.takeAutomatedScreenshot();
        }, this.autoScreenshotInterval);
    }
    /**
     * Stop automated screenshot capture
     */
    stopAutomatedScreenshots() {
        if (this.autoScreenshotTimer) {
            clearInterval(this.autoScreenshotTimer);
            this.autoScreenshotTimer = null;
        }
        this.autoScreenshotEnabled = false;
        console.log("Automated screenshots stopped");
    }
    /**
     * Take an automated screenshot
     */
    async takeAutomatedScreenshot() {
        try {
            const now = new Date();
            const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
            const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-'); // HH-MM-SS
            // Create date-specific directory
            const dailyDir = node_path_1.default.join(this.autoScreenshotDir, dateStr);
            this.ensureDirectoryExists(dailyDir);
            const filename = `screenshot_${timeStr}_${(0, uuid_1.v4)().substring(0, 8)}.png`;
            const screenshotPath = node_path_1.default.join(dailyDir, filename);
            await (0, screenshot_desktop_1.default)({ filename: screenshotPath });
            console.log(`Automated screenshot saved: ${screenshotPath}`);
            // Cleanup old screenshots if needed
            await this.cleanupOldAutomatedScreenshots();
        }
        catch (error) {
            // Handle permission-related errors gracefully
            if (this.isPermissionError(error)) {
                console.warn("Permission denied for screenshot capture:", error.message);
                await this.logScreenshotError(error);
            }
            else {
                console.error("Error taking automated screenshot:", error);
            }
        }
    }
    /**
     * Check if error is permission-related
     */
    isPermissionError(error) {
        const permissionKeywords = [
            'permission denied',
            'access denied',
            'screen recording',
            'screen capture',
            'unauthorized',
            'security',
            'not allowed',
            'restricted'
        ];
        const errorMessage = error?.message?.toLowerCase() || String(error).toLowerCase();
        return permissionKeywords.some(keyword => errorMessage.includes(keyword));
    }
    /**
     * Log screenshot permission errors
     */
    async logScreenshotError(error) {
        try {
            const now = new Date();
            const dateStr = now.toISOString().split('T')[0];
            const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');
            // Create date-specific directory for error logs
            const dailyDir = node_path_1.default.join(this.autoScreenshotDir, dateStr);
            this.ensureDirectoryExists(dailyDir);
            const errorFile = node_path_1.default.join(dailyDir, `screenshot_error_${timeStr}.txt`);
            const errorInfo = `Screenshot failed due to permissions at ${now.toISOString()}: ${error.message}\n`;
            await node_fs_1.default.promises.writeFile(errorFile, errorInfo);
            console.log(`Screenshot error logged: ${errorFile}`);
        }
        catch (logError) {
            console.error("Failed to log screenshot error:", logError);
        }
    }
    /**
     * Get automated screenshots for a specific date
     */
    async getAutomatedScreenshotsForDate(date) {
        try {
            const dailyDir = node_path_1.default.join(this.autoScreenshotDir, date);
            if (!node_fs_1.default.existsSync(dailyDir)) {
                return [];
            }
            const files = await node_fs_1.default.promises.readdir(dailyDir);
            return files
                .filter(file => file.endsWith('.png'))
                .map(file => node_path_1.default.join(dailyDir, file))
                .sort();
        }
        catch (error) {
            console.error(`Error getting automated screenshots for ${date}:`, error);
            return [];
        }
    }
    /**
     * Get today's automated screenshots
     */
    async getTodaysAutomatedScreenshots() {
        const today = new Date().toISOString().split('T')[0];
        return this.getAutomatedScreenshotsForDate(today);
    }
    /**
     * Cleanup old automated screenshots (keep last 30 days)
     */
    async cleanupOldAutomatedScreenshots() {
        try {
            const dirs = await node_fs_1.default.promises.readdir(this.autoScreenshotDir);
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - 30);
            for (const dir of dirs) {
                try {
                    const dirDate = new Date(dir);
                    if (dirDate < cutoffDate) {
                        const dirPath = node_path_1.default.join(this.autoScreenshotDir, dir);
                        await node_fs_1.default.promises.rmdir(dirPath, { recursive: true });
                        console.log(`Cleaned up old screenshot directory: ${dir}`);
                    }
                }
                catch (error) {
                    // Skip invalid directory names
                    continue;
                }
            }
        }
        catch (error) {
            console.error("Error cleaning up old automated screenshots:", error);
        }
    }
    /**
     * Get automated screenshot status
     */
    getAutomatedScreenshotStatus() {
        return {
            enabled: this.autoScreenshotEnabled,
            interval: this.autoScreenshotInterval / (60 * 1000) // convert back to minutes
        };
    }
    /**
     * Ensure directory exists
     */
    ensureDirectoryExists(dir) {
        if (!node_fs_1.default.existsSync(dir)) {
            node_fs_1.default.mkdirSync(dir, { recursive: true });
        }
    }
}
exports.ScreenshotHelper = ScreenshotHelper;
//# sourceMappingURL=ScreenshotHelper.js.map