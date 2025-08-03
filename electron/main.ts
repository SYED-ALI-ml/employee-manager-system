import { app, BrowserWindow } from "electron"
import { initializeIpcHandlers } from "./ipcHandlers"
import { WindowHelper } from "./WindowHelper"
import { ScreenshotHelper } from "./ScreenshotHelper"
import { ShortcutsHelper } from "./shortcuts"
import { ProcessingHelper } from "./ProcessingHelper"
import { ActivityMonitor } from "./ActivityMonitor"
import { StatusNotificationHelper } from "./StatusNotificationHelper"
import { ReportGenerator } from "./ReportGenerator"
import { StartupHelper } from "./StartupHelper"
import { PermissionHelper } from "./PermissionHelper"
import { TrayHelper } from "./TrayHelper"

export class AppState {
  private static instance: AppState | null = null

  private windowHelper: WindowHelper
  public screenshotHelper: ScreenshotHelper
  public shortcutsHelper: ShortcutsHelper
  public processingHelper: ProcessingHelper
  public activityMonitor: ActivityMonitor
  public statusNotificationHelper: StatusNotificationHelper
  public reportGenerator: ReportGenerator
  public startupHelper: StartupHelper
  public permissionHelper: PermissionHelper
  public trayHelper: TrayHelper

  // View management
  private view: "queue" | "solutions" = "queue"

  private problemInfo: {
    problem_statement: string
    input_format: Record<string, any>
    output_format: Record<string, any>
    constraints: Array<Record<string, any>>
    test_cases: Array<Record<string, any>>
  } | null = null // Allow null

  private hasDebugged: boolean = false

  // Processing events
  public readonly PROCESSING_EVENTS = {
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
  } as const

  constructor() {
    // Initialize WindowHelper with this
    this.windowHelper = new WindowHelper(this)

    // Initialize ScreenshotHelper
    this.screenshotHelper = new ScreenshotHelper(this.view)

    // Initialize ProcessingHelper
    this.processingHelper = new ProcessingHelper(this)

    // Initialize ShortcutsHelper
    this.shortcutsHelper = new ShortcutsHelper(this)

    // Initialize ActivityMonitor
    this.activityMonitor = new ActivityMonitor()

    // Initialize StatusNotificationHelper
    this.statusNotificationHelper = new StatusNotificationHelper()

    // Initialize ReportGenerator
    this.reportGenerator = new ReportGenerator(
      this.activityMonitor,
      this.screenshotHelper,
      this.statusNotificationHelper
    )

    // Initialize StartupHelper
    this.startupHelper = new StartupHelper()

    // Initialize PermissionHelper
    this.permissionHelper = new PermissionHelper()

    // Initialize TrayHelper
    this.trayHelper = new TrayHelper(null) // Will set main window later
  }

  public static getInstance(): AppState {
    if (!AppState.instance) {
      AppState.instance = new AppState()
    }
    return AppState.instance
  }

  // Getters and Setters
  public getMainWindow(): BrowserWindow | null {
    return this.windowHelper.getMainWindow()
  }

  public getView(): "queue" | "solutions" {
    return this.view
  }

  public setView(view: "queue" | "solutions"): void {
    this.view = view
    this.screenshotHelper.setView(view)
  }

  public isVisible(): boolean {
    return this.windowHelper.isVisible()
  }

  public getScreenshotHelper(): ScreenshotHelper {
    return this.screenshotHelper
  }

  public getProblemInfo(): any {
    return this.problemInfo
  }

  public setProblemInfo(problemInfo: any): void {
    this.problemInfo = problemInfo
  }

  public getScreenshotQueue(): string[] {
    return this.screenshotHelper.getScreenshotQueue()
  }

  public getExtraScreenshotQueue(): string[] {
    return this.screenshotHelper.getExtraScreenshotQueue()
  }

  // Window management methods
  public createWindow(): void {
    this.windowHelper.createWindow()
    // Update tray helper with main window reference
    this.trayHelper.setMainWindow(this.windowHelper.getMainWindow())
  }

  public hideMainWindow(): void {
    this.windowHelper.hideMainWindow()
  }

  public showMainWindow(): void {
    this.windowHelper.showMainWindow()
  }

  public toggleMainWindow(): void {
    console.log(
      "Screenshots: ",
      this.screenshotHelper.getScreenshotQueue().length,
      "Extra screenshots: ",
      this.screenshotHelper.getExtraScreenshotQueue().length
    )
    this.windowHelper.toggleMainWindow()
  }

  public setWindowDimensions(width: number, height: number): void {
    this.windowHelper.setWindowDimensions(width, height)
  }

  public clearQueues(): void {
    this.screenshotHelper.clearQueues()

    // Clear problem info
    this.problemInfo = null

    // Reset view to initial state
    this.setView("queue")
  }

  // Screenshot management methods
  public async takeScreenshot(): Promise<string> {
    if (!this.getMainWindow()) throw new Error("No main window available")

    const screenshotPath = await this.screenshotHelper.takeScreenshot(
      () => this.hideMainWindow(),
      () => this.showMainWindow()
    )

    return screenshotPath
  }

  public async getImagePreview(filepath: string): Promise<string> {
    return this.screenshotHelper.getImagePreview(filepath)
  }

  public async deleteScreenshot(
    path: string
  ): Promise<{ success: boolean; error?: string }> {
    return this.screenshotHelper.deleteScreenshot(path)
  }

  // New methods to move the window
  public moveWindowLeft(): void {
    this.windowHelper.moveWindowLeft()
  }

  public moveWindowRight(): void {
    this.windowHelper.moveWindowRight()
  }
  public moveWindowDown(): void {
    this.windowHelper.moveWindowDown()
  }
  public moveWindowUp(): void {
    this.windowHelper.moveWindowUp()
  }

  public setHasDebugged(value: boolean): void {
    this.hasDebugged = value
  }

  public getHasDebugged(): boolean {
    return this.hasDebugged
  }

  // Monitoring control methods
  public async startMonitoring(): Promise<boolean> {
    console.log("Starting employee activity monitoring...")
    
    try {
      // Check permissions first (non-blocking)
      const permissionResult = await this.permissionHelper.checkAllPermissions()
      
      if (!permissionResult.granted) {
        console.warn("Missing permissions for monitoring:", permissionResult.missing)
        console.log("Starting monitoring with limited functionality due to missing permissions")
        return await this.startLimitedMonitoring(permissionResult.missing)
      }
      
      // All permissions granted, start full monitoring
      return await this.startFullMonitoring()
      
    } catch (error) {
      console.error("Error starting monitoring:", error)
      await this.permissionHelper.logPermissionError("Failed to start monitoring", error)
      // Start with limited functionality even if there's an error
      return await this.startLimitedMonitoring([])
    }
  }

  /**
   * Start monitoring with all features enabled
   */
  private async startFullMonitoring(): Promise<boolean> {
    try {
      // Start activity monitoring
      this.activityMonitor.startMonitoring()
      
      // Start automated screenshots
      this.screenshotHelper.startAutomatedScreenshots({
        interval: 15, // 15 minutes
        enabled: true
      })
      
      // Start status notifications
      this.statusNotificationHelper.startStatusNotifications({
        interval: 90, // 1.5 hours
        enabled: true,
        showNotifications: true
      })
      
      // Set main window reference for components
      this.statusNotificationHelper.setMainWindow(this.getMainWindow())
      this.permissionHelper.setMainWindow(this.getMainWindow())
      
      console.log("Employee activity monitoring started successfully with full functionality")
      return true
      
    } catch (error) {
      console.error("Error in full monitoring startup:", error)
      await this.permissionHelper.logPermissionError("Full monitoring startup failed", error)
      return false
    }
  }

  /**
   * Start monitoring with limited functionality when permissions are missing
   */
  private async startLimitedMonitoring(missingPermissions: string[]): Promise<boolean> {
    try {
      let success = false
      
      // Try to start activity monitoring if accessibility is available
      if (!missingPermissions.includes("Accessibility") && !missingPermissions.includes("Foreground Window Access")) {
        try {
          this.activityMonitor.startMonitoring()
          console.log("Activity monitoring started (limited mode)")
          success = true
        } catch (error) {
          await this.permissionHelper.logPermissionError("Activity monitoring failed in limited mode", error)
        }
      } else {
        console.log("Skipping activity monitoring due to missing permissions")
      }
      
      // Try to start screenshots if screen recording is available
      if (!missingPermissions.includes("Screen Recording") && !missingPermissions.includes("Screenshot Access")) {
        try {
          this.screenshotHelper.startAutomatedScreenshots({
            interval: 15,
            enabled: true
          })
          console.log("Screenshot monitoring started (limited mode)")
          success = true
        } catch (error) {
          await this.permissionHelper.logPermissionError("Screenshot monitoring failed in limited mode", error)
        }
      } else {
        console.log("Skipping screenshot monitoring due to missing permissions")
      }
      
      // Status notifications should work regardless of other permissions
      try {
        this.statusNotificationHelper.startStatusNotifications({
          interval: 90,
          enabled: true,
          showNotifications: true
        })
        
        this.statusNotificationHelper.setMainWindow(this.getMainWindow())
        this.permissionHelper.setMainWindow(this.getMainWindow())
        
        console.log("Status notifications started (limited mode)")
        success = true
      } catch (error) {
        await this.permissionHelper.logPermissionError("Status notifications failed in limited mode", error)
      }
      
      if (success) {
        console.log("Monitoring started with limited functionality due to missing permissions:", missingPermissions)
      } else {
        console.error("Failed to start any monitoring features")
      }
      
      return success
      
    } catch (error) {
      console.error("Error in limited monitoring startup:", error)
      await this.permissionHelper.logPermissionError("Limited monitoring startup failed", error)
      return false
    }
  }

  public stopMonitoring(): void {
    console.log("Stopping employee activity monitoring...")
    
    this.activityMonitor.stopMonitoring()
    this.screenshotHelper.stopAutomatedScreenshots()
    this.statusNotificationHelper.stopStatusNotifications()
    
    console.log("Employee activity monitoring stopped")
  }

  public async generateDailyReport(date?: string): Promise<any> {
    try {
      const reportDate = date || new Date().toISOString().split('T')[0]
      return await this.reportGenerator.generateDailyReport(reportDate, {
        includeScreenshots: true,
        includeDetailedLogs: true,
        format: 'both'
      })
    } catch (error) {
      console.error("Error generating daily report:", error)
      throw error
    }
  }

  public async cleanupOldData(): Promise<void> {
    try {
      console.log("Cleaning up old monitoring data...")
      await Promise.all([
        this.activityMonitor.cleanupOldLogs(),
        this.statusNotificationHelper.cleanupOldLogs(),
        this.reportGenerator.cleanupOldReports()
      ])
      console.log("Cleanup completed")
    } catch (error) {
      console.error("Error during cleanup:", error)
    }
  }

  // Permission management methods
  public async checkPermissions(): Promise<any> {
    return await this.permissionHelper.checkAllPermissions()
  }

  public async getPermissionStatus(): Promise<any> {
    return await this.permissionHelper.getPermissionStatus()
  }

  public async requestPermissions(missingPermissions: string[]): Promise<boolean> {
    return await this.permissionHelper.promptUserForPermissionsBlocking(missingPermissions)
  }

  public isFirstRun(): boolean {
    return this.permissionHelper.isFirstRun()
  }

  public async markSetupComplete(): Promise<void> {
    await this.permissionHelper.markSetupComplete()
  }

  public async logPermissionError(message: string, error: any): Promise<void> {
    await this.permissionHelper.logPermissionError(message, error)
  }
}

// Application initialization
async function initializeApp() {
  const appState = AppState.getInstance()

  // Configure background startup behavior
  appState.startupHelper.configureBackgroundStartup()
  
  // Initialize auto-startup
  await appState.startupHelper.initializeAutoStartup()

  // Initialize IPC handlers before window creation
  initializeIpcHandlers(appState)

  app.whenReady().then(() => {
    console.log("App is ready")
    
    // Always start in background mode - create tray icon
    console.log("Starting in background mode with system tray...")
    
    // Create window but keep it hidden for background operation
    appState.createWindow()
    appState.hideMainWindow()
    
    // Hide from dock/taskbar by default (user can show via tray menu)
    if (process.platform === 'darwin') {
      app.dock?.hide()
    }
    
    // Create system tray icon
    appState.trayHelper.createTray()
    
    // Register global shortcuts using ShortcutsHelper
    appState.shortcutsHelper.registerGlobalShortcuts()
    
    // Start monitoring after a brief delay to ensure app is fully initialized
    setTimeout(async () => {
      try {
        // Always start monitoring (will start with limited functionality if permissions missing)
        console.log("Starting monitoring system...")
        const monitoringStarted = await appState.startMonitoring()
        
        // Update tray status
        const permissionResult = await appState.permissionHelper.checkAllPermissions()
        appState.trayHelper.updateTrayStatus({
          monitoring: monitoringStarted,
          screenshots: appState.screenshotHelper.getAutomatedScreenshotStatus().enabled,
          activity: monitoringStarted,
          permissionsGranted: permissionResult.granted
        })
        
        // Schedule daily cleanup at midnight
        const scheduleCleanup = () => {
          const now = new Date()
          const tomorrow = new Date(now)
          tomorrow.setDate(tomorrow.getDate() + 1)
          tomorrow.setHours(0, 0, 0, 0)
          const msUntilMidnight = tomorrow.getTime() - now.getTime()
          
          setTimeout(() => {
            appState.cleanupOldData()
            setInterval(() => {
              appState.cleanupOldData()
            }, 24 * 60 * 60 * 1000) // Daily cleanup
          }, msUntilMidnight)
        }
        
        scheduleCleanup()
      } catch (error) {
        console.error("Error during app initialization:", error)
      }
    }, 3000) // Delay to ensure app is fully initialized
  })

  app.on("activate", () => {
    console.log("App activated")
    if (appState.getMainWindow() === null) {
      appState.createWindow()
    }
  })

  // Don't quit when all windows are closed - keep running in background
  app.on("window-all-closed", () => {
    // Keep app running in background with tray icon
    console.log("All windows closed, continuing in background mode")
  })

  // Clean shutdown
  app.on("before-quit", () => {
    console.log("App is quitting, stopping monitoring...")
    appState.stopMonitoring()
  })

  app.dock?.hide() // Hide dock icon (optional)
  app.commandLine.appendSwitch("disable-background-timer-throttling")
}

// Start the application
initializeApp().catch(console.error)
