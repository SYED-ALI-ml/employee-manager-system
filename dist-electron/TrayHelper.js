"use strict";
/**
 * TrayHelper - Manages system tray icon and menu
 * Provides menu bar integration for background operation
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TrayHelper = void 0;
const electron_1 = require("electron");
class TrayHelper {
    tray = null;
    mainWindow = null;
    constructor(mainWindow) {
        this.mainWindow = mainWindow;
    }
    /**
     * Create and setup the system tray icon
     */
    createTray() {
        try {
            // Create a simple icon for the tray (16x16 px)
            const iconPath = this.createTrayIcon();
            this.tray = new electron_1.Tray(iconPath);
            this.tray.setToolTip('Employee Activity Monitor - Running in background');
            // Create context menu
            const contextMenu = electron_1.Menu.buildFromTemplate([
                {
                    label: 'Open Dashboard',
                    click: () => {
                        this.showMainWindow();
                    }
                },
                {
                    type: 'separator'
                },
                {
                    label: 'Status',
                    submenu: [
                        {
                            label: '🟢 Monitoring Active',
                            enabled: false
                        },
                        {
                            label: '📸 Screenshots: Every 15min',
                            enabled: false
                        },
                        {
                            label: '📝 Activity Tracking: Every 2min',
                            enabled: false
                        }
                    ]
                },
                {
                    type: 'separator'
                },
                {
                    label: 'Show in Dock/Taskbar',
                    type: 'checkbox',
                    checked: false,
                    click: (menuItem) => {
                        if (menuItem.checked) {
                            if (process.platform === 'darwin') {
                                electron_1.app.dock?.show();
                            }
                        }
                        else {
                            if (process.platform === 'darwin') {
                                electron_1.app.dock?.hide();
                            }
                        }
                    }
                },
                {
                    type: 'separator'
                },
                {
                    label: 'Quit Employee Monitor',
                    click: () => {
                        electron_1.app.quit();
                    }
                }
            ]);
            this.tray.setContextMenu(contextMenu);
            // Double-click to show main window
            this.tray.on('double-click', () => {
                this.showMainWindow();
            });
            console.log("System tray icon created successfully");
        }
        catch (error) {
            console.error("Error creating system tray:", error);
        }
    }
    /**
     * Show the main window
     */
    showMainWindow() {
        if (this.mainWindow) {
            this.mainWindow.show();
            this.mainWindow.focus();
            // Show in dock when window is visible (macOS)
            if (process.platform === 'darwin') {
                electron_1.app.dock?.show();
            }
        }
    }
    /**
     * Update tray menu with current status
     */
    updateTrayStatus(status) {
        if (!this.tray)
            return;
        const contextMenu = electron_1.Menu.buildFromTemplate([
            {
                label: 'Open Dashboard',
                click: () => {
                    this.showMainWindow();
                }
            },
            {
                type: 'separator'
            },
            {
                label: 'Status',
                submenu: [
                    {
                        label: status.monitoring ? '🟢 Monitoring Active' : '🟡 Limited Monitoring',
                        enabled: false
                    },
                    {
                        label: status.screenshots ? '📸 Screenshots: Active' : '📸 Screenshots: Disabled',
                        enabled: false
                    },
                    {
                        label: status.activity ? '📝 Activity Tracking: Active' : '📝 Activity Tracking: Limited',
                        enabled: false
                    },
                    {
                        label: status.permissionsGranted ? '🔓 Permissions: Granted' : '🔒 Permissions: Limited',
                        enabled: false
                    }
                ]
            },
            {
                type: 'separator'
            },
            {
                label: 'Show in Dock/Taskbar',
                type: 'checkbox',
                checked: false,
                click: (menuItem) => {
                    if (menuItem.checked) {
                        if (process.platform === 'darwin') {
                            electron_1.app.dock?.show();
                        }
                    }
                    else {
                        if (process.platform === 'darwin') {
                            electron_1.app.dock?.hide();
                        }
                    }
                }
            },
            {
                type: 'separator'
            },
            {
                label: 'Quit Employee Monitor',
                click: () => {
                    electron_1.app.quit();
                }
            }
        ]);
        this.tray.setContextMenu(contextMenu);
    }
    /**
     * Create a simple tray icon
     */
    createTrayIcon() {
        // Create a simple 16x16 icon programmatically
        // This creates a small circle icon for the system tray
        const iconData = Buffer.from([
            0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
            0x00, 0x00, 0x00, 0x10, 0x00, 0x00, 0x00, 0x10, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0xF3, 0xFF,
            0x61, 0x00, 0x00, 0x00, 0x19, 0x74, 0x45, 0x58, 0x74, 0x53, 0x6F, 0x66, 0x74, 0x77, 0x61, 0x72,
            0x65, 0x00, 0x41, 0x64, 0x6F, 0x62, 0x65, 0x20, 0x49, 0x6D, 0x61, 0x67, 0x65, 0x52, 0x65, 0x61,
            0x64, 0x79, 0xCC, 0xE8, 0x5D, 0x0F, 0x00, 0x00, 0x00, 0x4A, 0x49, 0x44, 0x41, 0x54, 0x38, 0xCB,
            0x63, 0x20, 0x16, 0x60, 0x00, 0x82, 0x46, 0x46, 0x06, 0xC6, 0x10, 0x88, 0x89, 0x89, 0x89, 0x7C,
            0x40, 0x40, 0x80, 0x1C, 0x20, 0x38, 0x38, 0x38, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20,
            0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20,
            0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20,
            0x20, 0x03, 0x00, 0x0E, 0x1C, 0x02, 0x0A, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
            0x42, 0x60, 0x82
        ]);
        return electron_1.nativeImage.createFromBuffer(iconData);
    }
    /**
     * Destroy the tray icon
     */
    destroyTray() {
        if (this.tray) {
            this.tray.destroy();
            this.tray = null;
        }
    }
    /**
     * Set main window reference
     */
    setMainWindow(window) {
        this.mainWindow = window;
    }
}
exports.TrayHelper = TrayHelper;
//# sourceMappingURL=TrayHelper.js.map