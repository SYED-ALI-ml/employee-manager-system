"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppState = void 0;
const electron_1 = require("electron");
const ipcHandlers_1 = require("./ipcHandlers");
const WindowHelper_1 = require("./WindowHelper");
const ScreenshotHelper_1 = require("./ScreenshotHelper");
const shortcuts_1 = require("./shortcuts");
const ProcessingHelper_1 = require("./ProcessingHelper");
const ActivityMonitor_1 = require("./ActivityMonitor");
const StatusNotificationHelper_1 = require("./StatusNotificationHelper");
const ReportGenerator_1 = require("./ReportGenerator");
const StartupHelper_1 = require("./StartupHelper");
const PermissionHelper_1 = require("./PermissionHelper");
const TrayHelper_1 = require("./TrayHelper");
class AppState {
    static instance = null;
    windowHelper;
    screenshotHelper;
    shortcutsHelper;
    processingHelper;
    activityMonitor;
    statusNotificationHelper;
    reportGenerator;
    startupHelper;
    permissionHelper;
    trayHelper;
    // View management
    view = "queue";
    problemInfo = null; // Allow null
    hasDebugged = false;
    // Processing events
    PROCESSING_EVENTS = {
        //global states
        UNAUTHORIZED: "procesing-unauthorized",
        NO_SCREENSHOTS: "processing-no-screenshots",
        //states for generating the initial solution
        INITIAL_START: "initial-start",
        PROBLEM_EXTRACTED: "problem-extracted",
        SOLUTION_SUCCESS: "solution-success",
        INITIAL_SOLUTION_ERROR: "solution-error",
        //states for processing the debugging
        DEBUG_START: "debug-start",
        DEBUG_SUCCESS: "debug-success",
        DEBUG_ERROR: "debug-error"
    };
    constructor() {
        // Initialize WindowHelper with this
        this.windowHelper = new WindowHelper_1.WindowHelper(this);
        // Initialize ScreenshotHelper
        this.screenshotHelper = new ScreenshotHelper_1.ScreenshotHelper(this.view);
        // Initialize ProcessingHelper
        this.processingHelper = new ProcessingHelper_1.ProcessingHelper(this);
        // Initialize ShortcutsHelper
        this.shortcutsHelper = new shortcuts_1.ShortcutsHelper(this);
        // Initialize ActivityMonitor
        this.activityMonitor = new ActivityMonitor_1.ActivityMonitor();
        // Initialize StatusNotificationHelper
        this.statusNotificationHelper = new StatusNotificationHelper_1.StatusNotificationHelper();
        // Initialize ReportGenerator
        this.reportGenerator = new ReportGenerator_1.ReportGenerator(this.activityMonitor, this.screenshotHelper, this.statusNotificationHelper);
        // Initialize StartupHelper
        this.startupHelper = new StartupHelper_1.StartupHelper();
        // Initialize PermissionHelper
        this.permissionHelper = new PermissionHelper_1.PermissionHelper();
        // Initialize TrayHelper
        this.trayHelper = new TrayHelper_1.TrayHelper(null); // Will set main window later
    }
    static getInstance() {
        if (!AppState.instance) {
            AppState.instance = new AppState();
        }
        return AppState.instance;
    }
    // Getters and Setters
    getMainWindow() {
        return this.windowHelper.getMainWindow();
    }
    getView() {
        return this.view;
    }
    setView(view) {
        this.view = view;
        this.screenshotHelper.setView(view);
    }
    isVisible() {
        return this.windowHelper.isVisible();
    }
    getScreenshotHelper() {
        return this.screenshotHelper;
    }
    getProblemInfo() {
        return this.problemInfo;
    }
    setProblemInfo(problemInfo) {
        this.problemInfo = problemInfo;
    }
    getScreenshotQueue() {
        return this.screenshotHelper.getScreenshotQueue();
    }
    getExtraScreenshotQueue() {
        return this.screenshotHelper.getExtraScreenshotQueue();
    }
    // Window management methods
    createWindow() {
        this.windowHelper.createWindow();
        // Update tray helper with main window reference
        this.trayHelper.setMainWindow(this.windowHelper.getMainWindow());
    }
    hideMainWindow() {
        this.windowHelper.hideMainWindow();
    }
    showMainWindow() {
        this.windowHelper.showMainWindow();
    }
    toggleMainWindow() {
        console.log("Screenshots: ", this.screenshotHelper.getScreenshotQueue().length, "Extra screenshots: ", this.screenshotHelper.getExtraScreenshotQueue().length);
        this.windowHelper.toggleMainWindow();
    }
    setWindowDimensions(width, height) {
        this.windowHelper.setWindowDimensions(width, height);
    }
    clearQueues() {
        this.screenshotHelper.clearQueues();
        // Clear problem info
        this.problemInfo = null;
        // Reset view to initial state
        this.setView("queue");
    }
    // Screenshot management methods
    async takeScreenshot() {
        if (!this.getMainWindow())
            throw new Error("No main window available");
        const screenshotPath = await this.screenshotHelper.takeScreenshot(() => this.hideMainWindow(), () => this.showMainWindow());
        return screenshotPath;
    }
    async getImagePreview(filepath) {
        return this.screenshotHelper.getImagePreview(filepath);
    }
    async deleteScreenshot(path) {
        return this.screenshotHelper.deleteScreenshot(path);
    }
    // New methods to move the window
    moveWindowLeft() {
        this.windowHelper.moveWindowLeft();
    }
    moveWindowRight() {
        this.windowHelper.moveWindowRight();
    }
    moveWindowDown() {
        this.windowHelper.moveWindowDown();
    }
    moveWindowUp() {
        this.windowHelper.moveWindowUp();
    }
    setHasDebugged(value) {
        this.hasDebugged = value;
    }
    getHasDebugged() {
        return this.hasDebugged;
    }
    // Monitoring control methods
    async startMonitoring() {
        console.log("Starting employee activity monitoring...");
        try {
            // Check permissions first (non-blocking)
            const permissionResult = await this.permissionHelper.checkAllPermissions();
            if (!permissionResult.granted) {
                console.warn("Missing permissions for monitoring:", permissionResult.missing);
                console.log("Starting monitoring with limited functionality due to missing permissions");
                return await this.startLimitedMonitoring(permissionResult.missing);
            }
            // All permissions granted, start full monitoring
            return await this.startFullMonitoring();
        }
        catch (error) {
            console.error("Error starting monitoring:", error);
            await this.permissionHelper.logPermissionError("Failed to start monitoring", error);
            // Start with limited functionality even if there's an error
            return await this.startLimitedMonitoring([]);
        }
    }
    /**
     * Start monitoring with all features enabled
     */
    async startFullMonitoring() {
        try {
            // Start activity monitoring
            this.activityMonitor.startMonitoring();
            // Start automated screenshots
            this.screenshotHelper.startAutomatedScreenshots({
                interval: 15, // 15 minutes
                enabled: true
            });
            // Start status notifications
            this.statusNotificationHelper.startStatusNotifications({
                interval: 90, // 1.5 hours
                enabled: true,
                showNotifications: true
            });
            // Set main window reference for components
            this.statusNotificationHelper.setMainWindow(this.getMainWindow());
            this.permissionHelper.setMainWindow(this.getMainWindow());
            console.log("Employee activity monitoring started successfully with full functionality");
            return true;
        }
        catch (error) {
            console.error("Error in full monitoring startup:", error);
            await this.permissionHelper.logPermissionError("Full monitoring startup failed", error);
            return false;
        }
    }
    /**
     * Start monitoring with limited functionality when permissions are missing
     */
    async startLimitedMonitoring(missingPermissions) {
        try {
            let success = false;
            // Try to start activity monitoring if accessibility is available
            if (!missingPermissions.includes("Accessibility") && !missingPermissions.includes("Foreground Window Access")) {
                try {
                    this.activityMonitor.startMonitoring();
                    console.log("Activity monitoring started (limited mode)");
                    success = true;
                }
                catch (error) {
                    await this.permissionHelper.logPermissionError("Activity monitoring failed in limited mode", error);
                }
            }
            else {
                console.log("Skipping activity monitoring due to missing permissions");
            }
            // Try to start screenshots if screen recording is available
            if (!missingPermissions.includes("Screen Recording") && !missingPermissions.includes("Screenshot Access")) {
                try {
                    this.screenshotHelper.startAutomatedScreenshots({
                        interval: 15,
                        enabled: true
                    });
                    console.log("Screenshot monitoring started (limited mode)");
                    success = true;
                }
                catch (error) {
                    await this.permissionHelper.logPermissionError("Screenshot monitoring failed in limited mode", error);
                }
            }
            else {
                console.log("Skipping screenshot monitoring due to missing permissions");
            }
            // Status notifications should work regardless of other permissions
            try {
                this.statusNotificationHelper.startStatusNotifications({
                    interval: 90,
                    enabled: true,
                    showNotifications: true
                });
                this.statusNotificationHelper.setMainWindow(this.getMainWindow());
                this.permissionHelper.setMainWindow(this.getMainWindow());
                console.log("Status notifications started (limited mode)");
                success = true;
            }
            catch (error) {
                await this.permissionHelper.logPermissionError("Status notifications failed in limited mode", error);
            }
            if (success) {
                console.log("Monitoring started with limited functionality due to missing permissions:", missingPermissions);
            }
            else {
                console.error("Failed to start any monitoring features");
            }
            return success;
        }
        catch (error) {
            console.error("Error in limited monitoring startup:", error);
            await this.permissionHelper.logPermissionError("Limited monitoring startup failed", error);
            return false;
        }
    }
    stopMonitoring() {
        console.log("Stopping employee activity monitoring...");
        this.activityMonitor.stopMonitoring();
        this.screenshotHelper.stopAutomatedScreenshots();
        this.statusNotificationHelper.stopStatusNotifications();
        console.log("Employee activity monitoring stopped");
    }
    async generateDailyReport(date) {
        try {
            const reportDate = date || new Date().toISOString().split('T')[0];
            return await this.reportGenerator.generateDailyReport(reportDate, {
                includeScreenshots: true,
                includeDetailedLogs: true,
                format: 'both'
            });
        }
        catch (error) {
            console.error("Error generating daily report:", error);
            throw error;
        }
    }
    async cleanupOldData() {
        try {
            console.log("Cleaning up old monitoring data...");
            await Promise.all([
                this.activityMonitor.cleanupOldLogs(),
                this.statusNotificationHelper.cleanupOldLogs(),
                this.reportGenerator.cleanupOldReports()
            ]);
            console.log("Cleanup completed");
        }
        catch (error) {
            console.error("Error during cleanup:", error);
        }
    }
    // Permission management methods
    async checkPermissions() {
        return await this.permissionHelper.checkAllPermissions();
    }
    async getPermissionStatus() {
        return await this.permissionHelper.getPermissionStatus();
    }
    async requestPermissions(missingPermissions) {
        return await this.permissionHelper.promptUserForPermissionsBlocking(missingPermissions);
    }
    isFirstRun() {
        return this.permissionHelper.isFirstRun();
    }
    async markSetupComplete() {
        await this.permissionHelper.markSetupComplete();
    }
    async logPermissionError(message, error) {
        await this.permissionHelper.logPermissionError(message, error);
    }
}
exports.AppState = AppState;
// Application initialization
async function initializeApp() {
    const appState = AppState.getInstance();
    // Configure background startup behavior
    appState.startupHelper.configureBackgroundStartup();
    // Initialize auto-startup
    await appState.startupHelper.initializeAutoStartup();
    // Initialize IPC handlers before window creation
    (0, ipcHandlers_1.initializeIpcHandlers)(appState);
    electron_1.app.whenReady().then(() => {
        console.log("App is ready");
        // Always start in background mode - create tray icon
        console.log("Starting in background mode with system tray...");
        // Create window but keep it hidden for background operation
        appState.createWindow();
        appState.hideMainWindow();
        // Hide from dock/taskbar by default (user can show via tray menu)
        if (process.platform === 'darwin') {
            electron_1.app.dock?.hide();
        }
        // Create system tray icon
        appState.trayHelper.createTray();
        // Register global shortcuts using ShortcutsHelper
        appState.shortcutsHelper.registerGlobalShortcuts();
        // Start monitoring after a brief delay to ensure app is fully initialized
        setTimeout(async () => {
            try {
                // Always start monitoring (will start with limited functionality if permissions missing)
                console.log("Starting monitoring system...");
                const monitoringStarted = await appState.startMonitoring();
                // Update tray status
                const permissionResult = await appState.permissionHelper.checkAllPermissions();
                appState.trayHelper.updateTrayStatus({
                    monitoring: monitoringStarted,
                    screenshots: appState.screenshotHelper.getAutomatedScreenshotStatus().enabled,
                    activity: monitoringStarted,
                    permissionsGranted: permissionResult.granted
                });
                // Schedule daily cleanup at midnight
                const scheduleCleanup = () => {
                    const now = new Date();
                    const tomorrow = new Date(now);
                    tomorrow.setDate(tomorrow.getDate() + 1);
                    tomorrow.setHours(0, 0, 0, 0);
                    const msUntilMidnight = tomorrow.getTime() - now.getTime();
                    setTimeout(() => {
                        appState.cleanupOldData();
                        setInterval(() => {
                            appState.cleanupOldData();
                        }, 24 * 60 * 60 * 1000); // Daily cleanup
                    }, msUntilMidnight);
                };
                scheduleCleanup();
            }
            catch (error) {
                console.error("Error during app initialization:", error);
            }
        }, 3000); // Delay to ensure app is fully initialized
    });
    electron_1.app.on("activate", () => {
        console.log("App activated");
        if (appState.getMainWindow() === null) {
            appState.createWindow();
        }
    });
    // Don't quit when all windows are closed - keep running in background
    electron_1.app.on("window-all-closed", () => {
        // Keep app running in background with tray icon
        console.log("All windows closed, continuing in background mode");
    });
    // Clean shutdown
    electron_1.app.on("before-quit", () => {
        console.log("App is quitting, stopping monitoring...");
        appState.stopMonitoring();
    });
    electron_1.app.dock?.hide(); // Hide dock icon (optional)
    electron_1.app.commandLine.appendSwitch("disable-background-timer-throttling");
}
// Start the application
initializeApp().catch(console.error);
//# sourceMappingURL=main.js.map