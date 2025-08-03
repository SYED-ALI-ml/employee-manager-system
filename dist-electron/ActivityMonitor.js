"use strict";
/**
 * ActivityMonitor - Tracks active applications, window titles, and browser URLs
 * Logs activity every 2 minutes with timestamps
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActivityMonitor = void 0;
const electron_1 = require("electron");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const execAsync = (0, util_1.promisify)(child_process_1.exec);
class ActivityMonitor {
    activityLogs = [];
    logsDir;
    TRACKING_INTERVAL = 2 * 60 * 1000; // 2 minutes
    monitoringTimer = null;
    isMonitoring = false;
    constructor() {
        this.logsDir = path_1.default.join(electron_1.app.getPath("userData"), "activity_logs");
        this.ensureDirectoryExists(this.logsDir);
    }
    /**
     * Start monitoring application activity
     */
    startMonitoring() {
        if (this.isMonitoring) {
            console.log("Activity monitoring is already running");
            return;
        }
        this.isMonitoring = true;
        console.log("Starting activity monitoring...");
        // Initial capture
        this.captureActivity();
        // Set up periodic capture
        this.monitoringTimer = setInterval(() => {
            this.captureActivity();
        }, this.TRACKING_INTERVAL);
    }
    /**
     * Stop monitoring application activity
     */
    stopMonitoring() {
        if (!this.isMonitoring)
            return;
        this.isMonitoring = false;
        if (this.monitoringTimer) {
            clearInterval(this.monitoringTimer);
            this.monitoringTimer = null;
        }
        console.log("Activity monitoring stopped");
    }
    /**
     * Capture current application activity
     */
    async captureActivity() {
        try {
            const activity = await this.getCurrentActivity();
            if (activity) {
                this.activityLogs.push(activity);
                await this.saveActivityLog(activity);
                console.log(`Activity logged: ${activity.applicationName} - ${activity.windowTitle}`);
            }
        }
        catch (error) {
            // Handle permission-related errors gracefully
            if (this.isPermissionError(error)) {
                console.warn("Permission denied for activity capture, logging limited info:", error.message);
                await this.logLimitedActivity(error);
            }
            else {
                console.error("Error capturing activity:", error);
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
            'unauthorized',
            'accessibility',
            'security',
            'not allowed'
        ];
        const errorMessage = error?.message?.toLowerCase() || String(error).toLowerCase();
        return permissionKeywords.some(keyword => errorMessage.includes(keyword));
    }
    /**
     * Log limited activity when permissions are restricted
     */
    async logLimitedActivity(error) {
        try {
            const timestamp = new Date().toISOString();
            const limitedActivity = {
                timestamp,
                applicationName: "Permission Denied",
                windowTitle: `Access restricted: ${error.message}`,
                url: undefined,
                browserType: undefined
            };
            this.activityLogs.push(limitedActivity);
            await this.saveActivityLog(limitedActivity);
        }
        catch (logError) {
            console.error("Failed to log limited activity:", logError);
        }
    }
    /**
     * Get current active application and window information
     */
    async getCurrentActivity() {
        const timestamp = new Date().toISOString();
        try {
            if (process.platform === "darwin") {
                return await this.getMacActivity(timestamp);
            }
            else if (process.platform === "win32") {
                return await this.getWindowsActivity(timestamp);
            }
            else {
                console.warn("Platform not supported for activity monitoring");
                return null;
            }
        }
        catch (error) {
            console.error("Error getting current activity:", error);
            return null;
        }
    }
    /**
     * Get activity information on macOS
     */
    async getMacActivity(timestamp) {
        try {
            // Get active application
            const { stdout: appScript } = await execAsync(`
        osascript -e 'tell application "System Events" to get name of first application process whose frontmost is true'
      `);
            const applicationName = appScript.trim().replace(/"/g, "");
            // Get window title
            const { stdout: titleScript } = await execAsync(`
        osascript -e 'tell application "System Events" to get name of front window of first application process whose frontmost is true'
      `);
            const windowTitle = titleScript.trim().replace(/"/g, "");
            const activity = {
                timestamp,
                applicationName,
                windowTitle
            };
            // Get browser URL if it's a browser
            if (this.isBrowser(applicationName)) {
                const url = await this.getBrowserURL(applicationName);
                if (url) {
                    activity.url = url;
                    activity.browserType = applicationName;
                }
            }
            return activity;
        }
        catch (error) {
            console.error("Error getting Mac activity:", error);
            return null;
        }
    }
    /**
     * Get activity information on Windows
     */
    async getWindowsActivity(timestamp) {
        try {
            // PowerShell script to get active window information
            const script = `
        Add-Type @"
          using System;
          using System.Runtime.InteropServices;
          using System.Text;
          public class Win32 {
            [DllImport("user32.dll")]
            public static extern IntPtr GetForegroundWindow();
            [DllImport("user32.dll")]
            public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
            [DllImport("user32.dll", SetLastError=true)]
            public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
          }
"@
        $hwnd = [Win32]::GetForegroundWindow()
        $title = New-Object System.Text.StringBuilder 256
        [Win32]::GetWindowText($hwnd, $title, 256)
        $processId = 0
        [Win32]::GetWindowThreadProcessId($hwnd, [ref]$processId)
        $process = Get-Process -Id $processId
        Write-Output "$($process.ProcessName)|$($title.ToString())"
      `;
            const { stdout } = await execAsync(`powershell -Command "${script}"`);
            const [applicationName, windowTitle] = stdout.trim().split("|");
            const activity = {
                timestamp,
                applicationName: applicationName || "Unknown",
                windowTitle: windowTitle || "Unknown"
            };
            // Get browser URL if it's a browser
            if (this.isBrowser(applicationName)) {
                const url = await this.getBrowserURL(applicationName);
                if (url) {
                    activity.url = url;
                    activity.browserType = applicationName;
                }
            }
            return activity;
        }
        catch (error) {
            console.error("Error getting Windows activity:", error);
            return null;
        }
    }
    /**
     * Check if application is a browser
     */
    isBrowser(appName) {
        const browsers = [
            "chrome", "firefox", "safari", "edge", "opera",
            "brave", "chromium", "vivaldi", "google chrome",
            "microsoft edge", "mozilla firefox"
        ];
        return browsers.some(browser => appName.toLowerCase().includes(browser.toLowerCase()));
    }
    /**
     * Get current URL from browser
     */
    async getBrowserURL(browserName) {
        try {
            if (process.platform === "darwin") {
                return await this.getMacBrowserURL(browserName);
            }
            else if (process.platform === "win32") {
                return await this.getWindowsBrowserURL(browserName);
            }
            return null;
        }
        catch (error) {
            console.error("Error getting browser URL:", error);
            return null;
        }
    }
    /**
     * Get browser URL on macOS using AppleScript
     */
    async getMacBrowserURL(browserName) {
        try {
            let script = "";
            if (browserName.toLowerCase().includes("chrome")) {
                script = `osascript -e 'tell application "Google Chrome" to get URL of active tab of front window'`;
            }
            else if (browserName.toLowerCase().includes("safari")) {
                script = `osascript -e 'tell application "Safari" to get URL of front document'`;
            }
            else if (browserName.toLowerCase().includes("firefox")) {
                // Firefox doesn't support AppleScript for URL retrieval
                return "Firefox URL (not accessible)";
            }
            if (script) {
                const { stdout } = await execAsync(script);
                return stdout.trim();
            }
            return null;
        }
        catch (error) {
            return null;
        }
    }
    /**
     * Get browser URL on Windows (simplified approach)
     */
    async getWindowsBrowserURL(browserName) {
        // Windows URL extraction is complex and would require additional dependencies
        // For now, return a placeholder that indicates browser activity
        return "Browser URL (tracking enabled)";
    }
    /**
     * Save activity log to daily file
     */
    async saveActivityLog(activity) {
        try {
            const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
            const logFile = path_1.default.join(this.logsDir, `activity_${date}.json`);
            let existingLogs = [];
            // Read existing logs if file exists
            if (fs_1.default.existsSync(logFile)) {
                const fileContent = await fs_1.default.promises.readFile(logFile, 'utf-8');
                existingLogs = JSON.parse(fileContent);
            }
            existingLogs.push(activity);
            // Write updated logs
            await fs_1.default.promises.writeFile(logFile, JSON.stringify(existingLogs, null, 2));
        }
        catch (error) {
            console.error("Error saving activity log:", error);
        }
    }
    /**
     * Get today's activity logs
     */
    async getTodaysActivity() {
        try {
            const date = new Date().toISOString().split('T')[0];
            const logFile = path_1.default.join(this.logsDir, `activity_${date}.json`);
            if (fs_1.default.existsSync(logFile)) {
                const fileContent = await fs_1.default.promises.readFile(logFile, 'utf-8');
                return JSON.parse(fileContent);
            }
            return [];
        }
        catch (error) {
            console.error("Error reading today's activity:", error);
            return [];
        }
    }
    /**
     * Get activity logs for a specific date
     */
    async getActivityForDate(date) {
        try {
            const logFile = path_1.default.join(this.logsDir, `activity_${date}.json`);
            if (fs_1.default.existsSync(logFile)) {
                const fileContent = await fs_1.default.promises.readFile(logFile, 'utf-8');
                return JSON.parse(fileContent);
            }
            return [];
        }
        catch (error) {
            console.error(`Error reading activity for date ${date}:`, error);
            return [];
        }
    }
    /**
     * Get activity summary for applications
     */
    async getApplicationSummary(logs) {
        const summary = {};
        // Count occurrences of each application (each log represents ~2 minutes)
        logs.forEach(log => {
            summary[log.applicationName] = (summary[log.applicationName] || 0) + 2;
        });
        return summary;
    }
    /**
     * Get browser activity summary
     */
    async getBrowserSummary(logs) {
        const summary = {};
        logs
            .filter(log => log.url && log.url !== "Browser URL (tracking enabled)")
            .forEach(log => {
            if (log.url) {
                try {
                    const domain = new URL(log.url).hostname;
                    summary[domain] = (summary[domain] || 0) + 2;
                }
                catch (error) {
                    // Invalid URL, skip
                }
            }
        });
        return summary;
    }
    /**
     * Ensure directory exists
     */
    ensureDirectoryExists(dir) {
        if (!fs_1.default.existsSync(dir)) {
            fs_1.default.mkdirSync(dir, { recursive: true });
        }
    }
    /**
     * Cleanup old logs (keep last 30 days)
     */
    async cleanupOldLogs() {
        try {
            const files = await fs_1.default.promises.readdir(this.logsDir);
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - 30);
            for (const file of files) {
                if (file.startsWith('activity_') && file.endsWith('.json')) {
                    const dateStr = file.replace('activity_', '').replace('.json', '');
                    const fileDate = new Date(dateStr);
                    if (fileDate < cutoffDate) {
                        await fs_1.default.promises.unlink(path_1.default.join(this.logsDir, file));
                        console.log(`Cleaned up old log file: ${file}`);
                    }
                }
            }
        }
        catch (error) {
            console.error("Error cleaning up old logs:", error);
        }
    }
}
exports.ActivityMonitor = ActivityMonitor;
//# sourceMappingURL=ActivityMonitor.js.map