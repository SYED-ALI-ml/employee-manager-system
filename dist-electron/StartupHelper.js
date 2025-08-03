"use strict";
/**
 * StartupHelper - Manages application auto-startup configuration
 * Enables the app to start automatically on system boot for background monitoring
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StartupHelper = void 0;
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
class StartupHelper {
    appName = "Employee Activity Monitor";
    execPath;
    constructor() {
        this.execPath = process.execPath;
    }
    /**
     * Enable auto-startup for the application
     */
    enableAutoStartup() {
        try {
            if (process.platform === "darwin") {
                return this.enableMacAutoStartup();
            }
            else if (process.platform === "win32") {
                return this.enableWindowsAutoStartup();
            }
            else if (process.platform === "linux") {
                return this.enableLinuxAutoStartup();
            }
            console.warn("Auto-startup not supported on this platform");
            return false;
        }
        catch (error) {
            console.error("Error enabling auto-startup:", error);
            return false;
        }
    }
    /**
     * Disable auto-startup for the application
     */
    disableAutoStartup() {
        try {
            if (process.platform === "darwin") {
                return this.disableMacAutoStartup();
            }
            else if (process.platform === "win32") {
                return this.disableWindowsAutoStartup();
            }
            else if (process.platform === "linux") {
                return this.disableLinuxAutoStartup();
            }
            console.warn("Auto-startup not supported on this platform");
            return false;
        }
        catch (error) {
            console.error("Error disabling auto-startup:", error);
            return false;
        }
    }
    /**
     * Check if auto-startup is currently enabled
     */
    isAutoStartupEnabled() {
        try {
            if (process.platform === "darwin") {
                return this.isMacAutoStartupEnabled();
            }
            else if (process.platform === "win32") {
                return this.isWindowsAutoStartupEnabled();
            }
            else if (process.platform === "linux") {
                return this.isLinuxAutoStartupEnabled();
            }
            return false;
        }
        catch (error) {
            console.error("Error checking auto-startup status:", error);
            return false;
        }
    }
    /**
     * macOS auto-startup implementation using Login Items
     */
    enableMacAutoStartup() {
        try {
            electron_1.app.setLoginItemSettings({
                openAtLogin: true,
                openAsHidden: true,
                name: this.appName,
                path: this.execPath
            });
            return true;
        }
        catch (error) {
            console.error("Error enabling macOS auto-startup:", error);
            return false;
        }
    }
    disableMacAutoStartup() {
        try {
            electron_1.app.setLoginItemSettings({
                openAtLogin: false,
                name: this.appName
            });
            return true;
        }
        catch (error) {
            console.error("Error disabling macOS auto-startup:", error);
            return false;
        }
    }
    isMacAutoStartupEnabled() {
        try {
            const settings = electron_1.app.getLoginItemSettings();
            return settings.openAtLogin;
        }
        catch (error) {
            console.error("Error checking macOS auto-startup:", error);
            return false;
        }
    }
    /**
     * Windows auto-startup implementation using Registry
     */
    enableWindowsAutoStartup() {
        try {
            // Use electron's built-in method for Windows
            electron_1.app.setLoginItemSettings({
                openAtLogin: true,
                openAsHidden: true,
                name: this.appName,
                path: this.execPath,
                args: ['--hidden']
            });
            return true;
        }
        catch (error) {
            console.error("Error enabling Windows auto-startup:", error);
            return false;
        }
    }
    disableWindowsAutoStartup() {
        try {
            electron_1.app.setLoginItemSettings({
                openAtLogin: false,
                name: this.appName
            });
            return true;
        }
        catch (error) {
            console.error("Error disabling Windows auto-startup:", error);
            return false;
        }
    }
    isWindowsAutoStartupEnabled() {
        try {
            const settings = electron_1.app.getLoginItemSettings();
            return settings.openAtLogin;
        }
        catch (error) {
            console.error("Error checking Windows auto-startup:", error);
            return false;
        }
    }
    /**
     * Linux auto-startup implementation using .desktop files
     */
    enableLinuxAutoStartup() {
        try {
            const homeDir = require('os').homedir();
            const autostartDir = path_1.default.join(homeDir, '.config', 'autostart');
            const desktopFile = path_1.default.join(autostartDir, `${this.appName.replace(/\s+/g, '')}.desktop`);
            // Ensure autostart directory exists
            if (!fs_1.default.existsSync(autostartDir)) {
                fs_1.default.mkdirSync(autostartDir, { recursive: true });
            }
            // Create .desktop file
            const desktopContent = `[Desktop Entry]
Type=Application
Name=${this.appName}
Exec=${this.execPath} --hidden
Hidden=false
NoDisplay=false
X-GNOME-Autostart-enabled=true
Comment=Employee Activity Monitoring Tool
`;
            fs_1.default.writeFileSync(desktopFile, desktopContent);
            // Make file executable
            fs_1.default.chmodSync(desktopFile, '755');
            return true;
        }
        catch (error) {
            console.error("Error enabling Linux auto-startup:", error);
            return false;
        }
    }
    disableLinuxAutoStartup() {
        try {
            const homeDir = require('os').homedir();
            const autostartDir = path_1.default.join(homeDir, '.config', 'autostart');
            const desktopFile = path_1.default.join(autostartDir, `${this.appName.replace(/\s+/g, '')}.desktop`);
            if (fs_1.default.existsSync(desktopFile)) {
                fs_1.default.unlinkSync(desktopFile);
            }
            return true;
        }
        catch (error) {
            console.error("Error disabling Linux auto-startup:", error);
            return false;
        }
    }
    isLinuxAutoStartupEnabled() {
        try {
            const homeDir = require('os').homedir();
            const autostartDir = path_1.default.join(homeDir, '.config', 'autostart');
            const desktopFile = path_1.default.join(autostartDir, `${this.appName.replace(/\s+/g, '')}.desktop`);
            return fs_1.default.existsSync(desktopFile);
        }
        catch (error) {
            console.error("Error checking Linux auto-startup:", error);
            return false;
        }
    }
    /**
     * Initialize auto-startup based on application settings
     */
    async initializeAutoStartup() {
        try {
            // Check if running in development mode
            const isDev = process.env.NODE_ENV === "development";
            if (isDev) {
                console.log("Development mode detected, skipping auto-startup configuration");
                return;
            }
            // Enable auto-startup for production builds
            if (!this.isAutoStartupEnabled()) {
                console.log("Enabling auto-startup for employee monitoring...");
                const success = this.enableAutoStartup();
                if (success) {
                    console.log("Auto-startup enabled successfully");
                }
                else {
                    console.warn("Failed to enable auto-startup");
                }
            }
            else {
                console.log("Auto-startup is already enabled");
            }
        }
        catch (error) {
            console.error("Error initializing auto-startup:", error);
        }
    }
    /**
     * Handle command line arguments for startup behavior
     */
    handleStartupArgs() {
        const args = process.argv.slice(1);
        const shouldHide = args.includes('--hidden') || args.includes('--startup');
        const isAutoStart = args.includes('--hidden') || args.includes('--startup');
        return { shouldHide, isAutoStart };
    }
    /**
     * Configure app for background startup
     */
    configureBackgroundStartup() {
        const { shouldHide, isAutoStart } = this.handleStartupArgs();
        if (isAutoStart) {
            console.log("Application started automatically, running in background mode");
            // Hide dock icon on macOS when starting automatically
            if (process.platform === "darwin") {
                electron_1.app.dock?.hide();
            }
            // Prevent app from quitting when all windows are closed (important for background operation)
            electron_1.app.on('window-all-closed', (event) => {
                // Don't quit the app, keep it running in background
                event.preventDefault();
                console.log("All windows closed, but keeping app running in background");
            });
            // Handle app activation (clicking dock icon on macOS or taskbar on Windows)
            electron_1.app.on('activate', () => {
                // Show the main window when user activates the app
                const appState = require('./main').AppState.getInstance();
                if (appState.getMainWindow() === null) {
                    appState.createWindow();
                }
                else {
                    appState.showMainWindow();
                }
            });
        }
    }
}
exports.StartupHelper = StartupHelper;
//# sourceMappingURL=StartupHelper.js.map