/**
 * StartupHelper - Manages application auto-startup configuration
 * Enables the app to start automatically on system boot for background monitoring
 */

import { app } from "electron"
import path from "path"
import fs from "fs"

export class StartupHelper {
  private readonly appName: string = "Employee Activity Monitor"
  private readonly execPath: string

  constructor() {
    this.execPath = process.execPath
  }

  /**
   * Enable auto-startup for the application
   */
  public enableAutoStartup(): boolean {
    try {
      if (process.platform === "darwin") {
        return this.enableMacAutoStartup()
      } else if (process.platform === "win32") {
        return this.enableWindowsAutoStartup()
      } else if (process.platform === "linux") {
        return this.enableLinuxAutoStartup()
      }
      
      console.warn("Auto-startup not supported on this platform")
      return false
    } catch (error) {
      console.error("Error enabling auto-startup:", error)
      return false
    }
  }

  /**
   * Disable auto-startup for the application
   */
  public disableAutoStartup(): boolean {
    try {
      if (process.platform === "darwin") {
        return this.disableMacAutoStartup()
      } else if (process.platform === "win32") {
        return this.disableWindowsAutoStartup()
      } else if (process.platform === "linux") {
        return this.disableLinuxAutoStartup()
      }
      
      console.warn("Auto-startup not supported on this platform")
      return false
    } catch (error) {
      console.error("Error disabling auto-startup:", error)
      return false
    }
  }

  /**
   * Check if auto-startup is currently enabled
   */
  public isAutoStartupEnabled(): boolean {
    try {
      if (process.platform === "darwin") {
        return this.isMacAutoStartupEnabled()
      } else if (process.platform === "win32") {
        return this.isWindowsAutoStartupEnabled()
      } else if (process.platform === "linux") {
        return this.isLinuxAutoStartupEnabled()
      }
      
      return false
    } catch (error) {
      console.error("Error checking auto-startup status:", error)
      return false
    }
  }

  /**
   * macOS auto-startup implementation using Login Items
   */
  private enableMacAutoStartup(): boolean {
    try {
      app.setLoginItemSettings({
        openAtLogin: true,
        openAsHidden: true,
        name: this.appName,
        path: this.execPath
      })
      return true
    } catch (error) {
      console.error("Error enabling macOS auto-startup:", error)
      return false
    }
  }

  private disableMacAutoStartup(): boolean {
    try {
      app.setLoginItemSettings({
        openAtLogin: false,
        name: this.appName
      })
      return true
    } catch (error) {
      console.error("Error disabling macOS auto-startup:", error)
      return false
    }
  }

  private isMacAutoStartupEnabled(): boolean {
    try {
      const settings = app.getLoginItemSettings()
      return settings.openAtLogin
    } catch (error) {
      console.error("Error checking macOS auto-startup:", error)
      return false
    }
  }

  /**
   * Windows auto-startup implementation using Registry
   */
  private enableWindowsAutoStartup(): boolean {
    try {
      // Use electron's built-in method for Windows
      app.setLoginItemSettings({
        openAtLogin: true,
        openAsHidden: true,
        name: this.appName,
        path: this.execPath,
        args: ['--hidden']
      })
      return true
    } catch (error) {
      console.error("Error enabling Windows auto-startup:", error)
      return false
    }
  }

  private disableWindowsAutoStartup(): boolean {
    try {
      app.setLoginItemSettings({
        openAtLogin: false,
        name: this.appName
      })
      return true
    } catch (error) {
      console.error("Error disabling Windows auto-startup:", error)
      return false
    }
  }

  private isWindowsAutoStartupEnabled(): boolean {
    try {
      const settings = app.getLoginItemSettings()
      return settings.openAtLogin
    } catch (error) {
      console.error("Error checking Windows auto-startup:", error)
      return false
    }
  }

  /**
   * Linux auto-startup implementation using .desktop files
   */
  private enableLinuxAutoStartup(): boolean {
    try {
      const homeDir = require('os').homedir()
      const autostartDir = path.join(homeDir, '.config', 'autostart')
      const desktopFile = path.join(autostartDir, `${this.appName.replace(/\s+/g, '')}.desktop`)

      // Ensure autostart directory exists
      if (!fs.existsSync(autostartDir)) {
        fs.mkdirSync(autostartDir, { recursive: true })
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
`

      fs.writeFileSync(desktopFile, desktopContent)
      
      // Make file executable
      fs.chmodSync(desktopFile, '755')
      
      return true
    } catch (error) {
      console.error("Error enabling Linux auto-startup:", error)
      return false
    }
  }

  private disableLinuxAutoStartup(): boolean {
    try {
      const homeDir = require('os').homedir()
      const autostartDir = path.join(homeDir, '.config', 'autostart')
      const desktopFile = path.join(autostartDir, `${this.appName.replace(/\s+/g, '')}.desktop`)

      if (fs.existsSync(desktopFile)) {
        fs.unlinkSync(desktopFile)
      }
      
      return true
    } catch (error) {
      console.error("Error disabling Linux auto-startup:", error)
      return false
    }
  }

  private isLinuxAutoStartupEnabled(): boolean {
    try {
      const homeDir = require('os').homedir()
      const autostartDir = path.join(homeDir, '.config', 'autostart')
      const desktopFile = path.join(autostartDir, `${this.appName.replace(/\s+/g, '')}.desktop`)

      return fs.existsSync(desktopFile)
    } catch (error) {
      console.error("Error checking Linux auto-startup:", error)
      return false
    }
  }

  /**
   * Initialize auto-startup based on application settings
   */
  public async initializeAutoStartup(): Promise<void> {
    try {
      // Check if running in development mode
      const isDev = process.env.NODE_ENV === "development"
      
      if (isDev) {
        console.log("Development mode detected, skipping auto-startup configuration")
        return
      }

      // Enable auto-startup for production builds
      if (!this.isAutoStartupEnabled()) {
        console.log("Enabling auto-startup for employee monitoring...")
        const success = this.enableAutoStartup()
        
        if (success) {
          console.log("Auto-startup enabled successfully")
        } else {
          console.warn("Failed to enable auto-startup")
        }
      } else {
        console.log("Auto-startup is already enabled")
      }

    } catch (error) {
      console.error("Error initializing auto-startup:", error)
    }
  }

  /**
   * Handle command line arguments for startup behavior
   */
  public handleStartupArgs(): { shouldHide: boolean; isAutoStart: boolean } {
    const args = process.argv.slice(1)
    const shouldHide = args.includes('--hidden') || args.includes('--startup')
    const isAutoStart = args.includes('--hidden') || args.includes('--startup')

    return { shouldHide, isAutoStart }
  }

  /**
   * Configure app for background startup
   */
  public configureBackgroundStartup(): void {
    const { shouldHide, isAutoStart } = this.handleStartupArgs()

    if (isAutoStart) {
      console.log("Application started automatically, running in background mode")
      
      // Hide dock icon on macOS when starting automatically
      if (process.platform === "darwin") {
        app.dock?.hide()
      }

      // Prevent app from quitting when all windows are closed (important for background operation)
      app.on('window-all-closed', (event: Electron.Event) => {
        // Don't quit the app, keep it running in background
        event.preventDefault()
        console.log("All windows closed, but keeping app running in background")
      })

      // Handle app activation (clicking dock icon on macOS or taskbar on Windows)
      app.on('activate', () => {
        // Show the main window when user activates the app
        const appState = require('./main').AppState.getInstance()
        if (appState.getMainWindow() === null) {
          appState.createWindow()
        } else {
          appState.showMainWindow()
        }
      })
    }
  }
}