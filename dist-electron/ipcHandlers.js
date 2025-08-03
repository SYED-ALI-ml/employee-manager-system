"use strict";
// ipcHandlers.ts
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeIpcHandlers = initializeIpcHandlers;
const electron_1 = require("electron");
function initializeIpcHandlers(appState) {
    electron_1.ipcMain.handle("update-content-dimensions", async (event, { width, height }) => {
        if (width && height) {
            appState.setWindowDimensions(width, height);
        }
    });
    electron_1.ipcMain.handle("delete-screenshot", async (event, path) => {
        return appState.deleteScreenshot(path);
    });
    electron_1.ipcMain.handle("take-screenshot", async () => {
        try {
            const screenshotPath = await appState.takeScreenshot();
            const preview = await appState.getImagePreview(screenshotPath);
            return { path: screenshotPath, preview };
        }
        catch (error) {
            console.error("Error taking screenshot:", error);
            throw error;
        }
    });
    electron_1.ipcMain.handle("get-screenshots", async () => {
        console.log({ view: appState.getView() });
        try {
            let previews = [];
            if (appState.getView() === "queue") {
                previews = await Promise.all(appState.getScreenshotQueue().map(async (path) => ({
                    path,
                    preview: await appState.getImagePreview(path)
                })));
            }
            else {
                previews = await Promise.all(appState.getExtraScreenshotQueue().map(async (path) => ({
                    path,
                    preview: await appState.getImagePreview(path)
                })));
            }
            previews.forEach((preview) => console.log(preview.path));
            return previews;
        }
        catch (error) {
            console.error("Error getting screenshots:", error);
            throw error;
        }
    });
    electron_1.ipcMain.handle("toggle-window", async () => {
        appState.toggleMainWindow();
    });
    electron_1.ipcMain.handle("reset-queues", async () => {
        try {
            appState.clearQueues();
            console.log("Screenshot queues have been cleared.");
            return { success: true };
        }
        catch (error) {
            console.error("Error resetting queues:", error);
            return { success: false, error: error.message };
        }
    });
    // IPC handler for analyzing audio from base64 data
    electron_1.ipcMain.handle("analyze-audio-base64", async (event, data, mimeType) => {
        try {
            const result = await appState.processingHelper.processAudioBase64(data, mimeType);
            return result;
        }
        catch (error) {
            console.error("Error in analyze-audio-base64 handler:", error);
            throw error;
        }
    });
    // IPC handler for analyzing audio from file path
    electron_1.ipcMain.handle("analyze-audio-file", async (event, path) => {
        try {
            const result = await appState.processingHelper.processAudioFile(path);
            return result;
        }
        catch (error) {
            console.error("Error in analyze-audio-file handler:", error);
            throw error;
        }
    });
    // IPC handler for analyzing image from file path
    electron_1.ipcMain.handle("analyze-image-file", async (event, path) => {
        try {
            const result = await appState.processingHelper.getLLMHelper().analyzeImageFile(path);
            return result;
        }
        catch (error) {
            console.error("Error in analyze-image-file handler:", error);
            throw error;
        }
    });
    electron_1.ipcMain.handle("quit-app", () => {
        electron_1.app.quit();
    });
    // === NEW MONITORING IPC HANDLERS ===
    // Status input handler
    electron_1.ipcMain.handle("submit-status", async (event, status) => {
        try {
            await appState.statusNotificationHelper.handleStatusInput(status);
            return { success: true };
        }
        catch (error) {
            console.error("Error submitting status:", error);
            return { success: false, error: error.message };
        }
    });
    // Force status prompt (for testing)
    electron_1.ipcMain.handle("force-status-prompt", async () => {
        try {
            await appState.statusNotificationHelper.forceStatusPrompt();
            return { success: true };
        }
        catch (error) {
            console.error("Error forcing status prompt:", error);
            return { success: false, error: error.message };
        }
    });
    // Get monitoring status
    electron_1.ipcMain.handle("get-monitoring-status", async () => {
        try {
            return {
                activity: appState.activityMonitor ? true : false,
                screenshots: appState.screenshotHelper.getAutomatedScreenshotStatus(),
                notifications: appState.statusNotificationHelper.getNotificationStatus()
            };
        }
        catch (error) {
            console.error("Error getting monitoring status:", error);
            return null;
        }
    });
    // Start/stop monitoring
    electron_1.ipcMain.handle("start-monitoring", async () => {
        try {
            appState.startMonitoring();
            return { success: true };
        }
        catch (error) {
            console.error("Error starting monitoring:", error);
            return { success: false, error: error.message };
        }
    });
    electron_1.ipcMain.handle("stop-monitoring", async () => {
        try {
            appState.stopMonitoring();
            return { success: true };
        }
        catch (error) {
            console.error("Error stopping monitoring:", error);
            return { success: false, error: error.message };
        }
    });
    // Get today's activity data
    electron_1.ipcMain.handle("get-todays-activity", async () => {
        try {
            const activity = await appState.activityMonitor.getTodaysActivity();
            const screenshots = await appState.screenshotHelper.getTodaysAutomatedScreenshots();
            const status = await appState.statusNotificationHelper.getTodaysStatus();
            return {
                activity,
                screenshots: screenshots.map(path => ({ path, filename: require('path').basename(path) })),
                status
            };
        }
        catch (error) {
            console.error("Error getting today's activity:", error);
            return null;
        }
    });
    // Generate daily report
    electron_1.ipcMain.handle("generate-daily-report", async (event, date) => {
        try {
            const report = await appState.generateDailyReport(date);
            return report;
        }
        catch (error) {
            console.error("Error generating daily report:", error);
            throw error;
        }
    });
    // Get available report dates
    electron_1.ipcMain.handle("get-available-report-dates", async () => {
        try {
            return await appState.reportGenerator.getAvailableReportDates();
        }
        catch (error) {
            console.error("Error getting available report dates:", error);
            return [];
        }
    });
    // Get activity summary for date range
    electron_1.ipcMain.handle("get-activity-summary", async (event, startDate, endDate) => {
        try {
            const statusSummary = await appState.statusNotificationHelper.getStatusSummary(startDate, endDate);
            // Get activity for each day in range
            const start = new Date(startDate);
            const end = new Date(endDate);
            const dailyActivity = [];
            for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
                const dateStr = d.toISOString().split('T')[0];
                const activity = await appState.activityMonitor.getActivityForDate(dateStr);
                const appSummary = await appState.activityMonitor.getApplicationSummary(activity);
                const browserSummary = await appState.activityMonitor.getBrowserSummary(activity);
                dailyActivity.push({
                    date: dateStr,
                    applicationTime: appSummary,
                    browserActivity: browserSummary,
                    totalTime: Object.values(appSummary).reduce((sum, time) => sum + time, 0)
                });
            }
            return {
                statusSummary,
                dailyActivity
            };
        }
        catch (error) {
            console.error("Error getting activity summary:", error);
            return null;
        }
    });
    // Cleanup old data
    electron_1.ipcMain.handle("cleanup-old-data", async () => {
        try {
            await appState.cleanupOldData();
            return { success: true };
        }
        catch (error) {
            console.error("Error cleaning up old data:", error);
            return { success: false, error: error.message };
        }
    });
    // === PERMISSION MANAGEMENT IPC HANDLERS ===
    // Check all required permissions
    electron_1.ipcMain.handle("check-permissions", async () => {
        try {
            return await appState.checkPermissions();
        }
        catch (error) {
            console.error("Error checking permissions:", error);
            return { granted: false, missing: ["unknown"], errors: [error.message] };
        }
    });
    // Get detailed permission status
    electron_1.ipcMain.handle("get-permission-status", async () => {
        try {
            return await appState.getPermissionStatus();
        }
        catch (error) {
            console.error("Error getting permission status:", error);
            return null;
        }
    });
    // Request missing permissions
    electron_1.ipcMain.handle("request-permissions", async (event, missingPermissions) => {
        try {
            return await appState.requestPermissions(missingPermissions);
        }
        catch (error) {
            console.error("Error requesting permissions:", error);
            return false;
        }
    });
    // Check if this is the first run
    electron_1.ipcMain.handle("is-first-run", () => {
        try {
            return appState.isFirstRun();
        }
        catch (error) {
            console.error("Error checking first run:", error);
            return false;
        }
    });
    // Mark setup as complete
    electron_1.ipcMain.handle("mark-setup-complete", async () => {
        try {
            await appState.markSetupComplete();
            return { success: true };
        }
        catch (error) {
            console.error("Error marking setup complete:", error);
            return { success: false, error: error.message };
        }
    });
    // Start monitoring with permission checks
    electron_1.ipcMain.handle("start-monitoring-with-permissions", async () => {
        try {
            const result = await appState.startMonitoring();
            return { success: result };
        }
        catch (error) {
            console.error("Error starting monitoring with permissions:", error);
            return { success: false, error: error.message };
        }
    });
    // Log permission error from renderer
    electron_1.ipcMain.handle("log-permission-error", async (event, message, error) => {
        try {
            await appState.logPermissionError(message, error);
            return { success: true };
        }
        catch (logError) {
            console.error("Error logging permission error:", logError);
            return { success: false, error: logError.message };
        }
    });
}
//# sourceMappingURL=ipcHandlers.js.map