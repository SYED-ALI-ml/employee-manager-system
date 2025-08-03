/**
 * PermissionHelper - Cross-platform permission management and detection
 * Handles macOS and Windows permission requirements for monitoring functionality
 */

import { app, dialog, BrowserWindow, systemPreferences, Notification, MessageBoxReturnValue } from "electron"
import { exec } from "child_process"
import { promisify } from "util"
import fs from "fs"
import path from "path"

const execAsync = promisify(exec)

export interface PermissionStatus {
  screenRecording: boolean
  accessibility: boolean
  fullDiskAccess: boolean
  foregroundWindow: boolean
  fileSystem: boolean
}

export interface PermissionResult {
  granted: boolean
  missing: string[]
  errors: string[]
}

export class PermissionHelper {
  private readonly permissionLogFile: string
  private readonly platform: string
  private mainWindow: BrowserWindow | null = null

  constructor() {
    this.platform = process.platform
    this.permissionLogFile = path.join(app.getPath("userData"), "permission_errors.log")
    this.ensureLogFile()
  }

  /**
   * Set main window reference for dialogs
   */
  public setMainWindow(window: BrowserWindow | null): void {
    this.mainWindow = window
  }

  /**
   * Check all required permissions for the current platform
   */
  public async checkAllPermissions(): Promise<PermissionResult> {
    try {
      if (this.platform === "darwin") {
        return await this.checkMacPermissions()
      } else if (this.platform === "win32") {
        return await this.checkWindowsPermissions()
      } else {
        // Linux - assume permissions are available
        return {
          granted: true,
          missing: [],
          errors: []
        }
      }
    } catch (error) {
      await this.logPermissionError("General permission check failed", error)
      return {
        granted: false,
        missing: ["unknown"],
        errors: [error.message]
      }
    }
  }

  /**
   * Check macOS specific permissions
   */
  private async checkMacPermissions(): Promise<PermissionResult> {
    const missing: string[] = []
    const errors: string[] = []

    try {
      // Check Screen Recording permission
      const screenRecording = await this.checkMacScreenRecording()
      if (!screenRecording) {
        missing.push("Screen Recording")
      }

      // Check Accessibility permission
      const accessibility = await this.checkMacAccessibility()
      if (!accessibility) {
        missing.push("Accessibility")
      }

      // Check Full Disk Access (for file operations)
      const fullDiskAccess = await this.checkMacFullDiskAccess()
      if (!fullDiskAccess) {
        missing.push("Full Disk Access")
      }

      const granted = missing.length === 0

      if (!granted) {
        await this.logPermissionError("macOS permissions missing", { missing })
      }

      return { granted, missing, errors }

    } catch (error) {
      await this.logPermissionError("macOS permission check failed", error)
      return {
        granted: false,
        missing: ["unknown"],
        errors: [error.message]
      }
    }
  }

  /**
   * Check Windows specific permissions
   */
  private async checkWindowsPermissions(): Promise<PermissionResult> {
    const missing: string[] = []
    const errors: string[] = []

    try {
      // Check foreground window access
      const foregroundWindow = await this.checkWindowsForegroundAccess()
      if (!foregroundWindow) {
        missing.push("Foreground Window Access")
      }

      // Check screenshot capability
      const screenshots = await this.checkWindowsScreenshotAccess()
      if (!screenshots) {
        missing.push("Screenshot Access")
      }

      // Check file system write access
      const fileSystem = await this.checkWindowsFileSystemAccess()
      if (!fileSystem) {
        missing.push("File System Access")
      }

      const granted = missing.length === 0

      if (!granted) {
        await this.logPermissionError("Windows permissions missing", { missing })
      }

      return { granted, missing, errors }

    } catch (error) {
      await this.logPermissionError("Windows permission check failed", error)
      return {
        granted: false,
        missing: ["unknown"],
        errors: [error.message]
      }
    }
  }

  /**
   * Check macOS Screen Recording permission
   */
  private async checkMacScreenRecording(): Promise<boolean> {
    try {
      // Use Electron's systemPreferences API
      const access = systemPreferences.getMediaAccessStatus('screen')
      return access === 'granted'
    } catch (error) {
      console.error("Error checking macOS screen recording permission:", error)
      return false
    }
  }

  /**
   * Check macOS Accessibility permission
   */
  private async checkMacAccessibility(): Promise<boolean> {
    try {
      // Check if we can access accessibility features
      const script = `
        osascript -e 'tell application "System Events"
          try
            get name of first application process whose frontmost is true
            return "true"
          on error
            return "false"
          end try
        end tell'
      `
      
      const { stdout } = await execAsync(script)
      return stdout.trim() !== "false"
    } catch (error) {
      console.error("Error checking macOS accessibility permission:", error)
      return false
    }
  }

  /**
   * Check macOS Full Disk Access permission
   */
  private async checkMacFullDiskAccess(): Promise<boolean> {
    try {
      // Try to access a protected location that requires Full Disk Access
      const testPaths = [
        path.join(require('os').homedir(), 'Library', 'Application Support'),
        path.join(require('os').homedir(), 'Documents')
      ]

      for (const testPath of testPaths) {
        try {
          await fs.promises.access(testPath, fs.constants.R_OK | fs.constants.W_OK)
          return true
        } catch (error) {
          continue
        }
      }

      return false
    } catch (error) {
      console.error("Error checking macOS full disk access:", error)
      return false
    }
  }

  /**
   * Check Windows foreground window access
   */
  private async checkWindowsForegroundAccess(): Promise<boolean> {
    try {
      const script = `
        Add-Type @"
          using System;
          using System.Runtime.InteropServices;
          public class Win32 {
            [DllImport("user32.dll")]
            public static extern IntPtr GetForegroundWindow();
          }
"@
        $hwnd = [Win32]::GetForegroundWindow()
        if ($hwnd -ne [IntPtr]::Zero) { 
          Write-Output "true" 
        } else { 
          Write-Output "false" 
        }
      `

      const { stdout } = await execAsync(`powershell -Command "${script}"`)
      return stdout.trim() === "true"
    } catch (error) {
      console.error("Error checking Windows foreground access:", error)
      return false
    }
  }

  /**
   * Check Windows screenshot access
   */
  private async checkWindowsScreenshotAccess(): Promise<boolean> {
    try {
      // Try to access screen capture functionality
      const testScript = `
        Add-Type -AssemblyName System.Drawing
        $bounds = [System.Drawing.Rectangle]::FromLTRB(0, 0, 100, 100)
        $bmp = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
        $graphics = [System.Drawing.Graphics]::FromImage($bmp)
        try {
          $graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
          Write-Output "true"
        } catch {
          Write-Output "false"
        } finally {
          $graphics.Dispose()
          $bmp.Dispose()
        }
      `

      const { stdout } = await execAsync(`powershell -Command "${testScript}"`)
      return stdout.trim() === "true"
    } catch (error) {
      console.error("Error checking Windows screenshot access:", error)
      return false
    }
  }

  /**
   * Check Windows file system access
   */
  private async checkWindowsFileSystemAccess(): Promise<boolean> {
    try {
      const testDir = app.getPath("userData")
      const testFile = path.join(testDir, "permission_test.tmp")
      
      await fs.promises.writeFile(testFile, "test")
      await fs.promises.unlink(testFile)
      
      return true
    } catch (error) {
      console.error("Error checking Windows file system access:", error)
      return false
    }
  }

  /**
   * Prompt user to grant permissions with platform-specific instructions
   */
  public async promptUserForPermissions(missing: string[]): Promise<boolean> {
    try {
      if (this.platform === "darwin") {
        return await this.promptMacPermissions(missing)
      } else if (this.platform === "win32") {
        return await this.promptWindowsPermissions(missing)
      }
      return true
    } catch (error) {
      await this.logPermissionError("Permission prompting failed", error)
      return false
    }
  }

  /**
   * Show macOS permission instructions
   */
  private async promptMacPermissions(missing: string[]): Promise<boolean> {
    // Log the missing permissions silently (no notifications)
    console.log("Missing macOS permissions:", missing)
    await this.logPermissionError("Missing permissions detected", { missing })
    
    // Return false so the app starts with limited functionality
    // The user can configure permissions through the UI when they want to
    return false
  }

  /**
   * Show Windows permission instructions
   */
  private async promptWindowsPermissions(missing: string[]): Promise<boolean> {
    // Log the missing permissions silently (no notifications)
    console.log("Missing Windows permissions:", missing)
    await this.logPermissionError("Missing permissions detected", { missing })
    
    // Return false so the app starts with limited functionality
    // The user can configure permissions through the UI when they want to
    return false
  }

  /**
   * Show blocking permission dialogs when user explicitly requests it from UI
   */
  public async promptUserForPermissionsBlocking(missingPermissions: string[]): Promise<boolean> {
    try {
      if (this.platform === "darwin") {
        return await this.promptMacPermissionsBlocking(missingPermissions)
      } else if (this.platform === "win32") {
        return await this.promptWindowsPermissionsBlocking(missingPermissions)
      }
      return true
    } catch (error) {
      await this.logPermissionError("Permission prompting failed", error)
      return false
    }
  }

  /**
   * Show blocking macOS permission dialogs when explicitly requested
   */
  private async promptMacPermissionsBlocking(missing: string[]): Promise<boolean> {
    const instructions = this.getMacPermissionInstructions(missing)
    
    const result = await dialog.showMessageBox(this.mainWindow!, {
      type: "warning",
      title: "Permissions Required - Employee Activity Monitor",
      message: "Additional permissions are required for monitoring to work properly.",
      detail: instructions,
      buttons: ["Open System Preferences", "I've Granted Permissions", "Cancel"],
      defaultId: 0,
      cancelId: 2
    })

    switch ((result as any).response) {
      case 0: // Open System Preferences
        await this.openMacSystemPreferences()
        return false // Let user manually check after opening settings
      
      case 1: // I've Granted Permissions
        const verifyResult = await this.checkAllPermissions()
        return verifyResult.granted
      
      case 2: // Cancel
      default:
        return false
    }
  }

  /**
   * Show blocking Windows permission dialogs when explicitly requested
   */
  private async promptWindowsPermissionsBlocking(missing: string[]): Promise<boolean> {
    const instructions = this.getWindowsPermissionInstructions(missing)
    
    const result = await dialog.showMessageBox(this.mainWindow!, {
      type: "warning",
      title: "Permissions Required - Employee Activity Monitor",
      message: "Additional permissions or administrative access may be required.",
      detail: instructions,
      buttons: ["I've Fixed Permissions", "Cancel"],
      defaultId: 0,
      cancelId: 1
    })

    switch ((result as any).response) {
      case 0: // I've Fixed Permissions
        const verifyResult = await this.checkAllPermissions()
        return verifyResult.granted
      
      case 1: // Cancel
      default:
        return false
    }
  }

  /**
   * Get macOS permission instructions
   */
  private getMacPermissionInstructions(missing: string[]): string {
    let instructions = "To grant the required permissions:\n\n"
    instructions += "1. Open System Preferences > Security & Privacy\n"
    instructions += "2. Go to the Privacy tab\n\n"

    if (missing.includes("Screen Recording")) {
      instructions += "For Screen Recording:\n"
      instructions += "• Select 'Screen Recording' from the left sidebar\n"
      instructions += "• Check the box next to 'Employee Activity Monitor'\n"
      instructions += "• You may need to restart the app\n\n"
    }

    if (missing.includes("Accessibility")) {
      instructions += "For Accessibility:\n"
      instructions += "• Select 'Accessibility' from the left sidebar\n"
      instructions += "• Check the box next to 'Employee Activity Monitor'\n\n"
    }

    if (missing.includes("Full Disk Access")) {
      instructions += "For Full Disk Access:\n"
      instructions += "• Select 'Full Disk Access' from the left sidebar\n"
      instructions += "• Check the box next to 'Employee Activity Monitor'\n\n"
    }

    instructions += "Note: You may need to quit and restart the application after granting permissions."

    return instructions
  }

  /**
   * Get Windows permission instructions
   */
  private getWindowsPermissionInstructions(missing: string[]): string {
    let instructions = "To resolve permission issues:\n\n"

    if (missing.includes("Foreground Window Access")) {
      instructions += "For Window Access:\n"
      instructions += "• Ensure the application is not blocked by antivirus software\n"
      instructions += "• Try running as Administrator\n\n"
    }

    if (missing.includes("Screenshot Access")) {
      instructions += "For Screenshot Access:\n"
      instructions += "• Check Windows Defender or antivirus settings\n"
      instructions += "• Ensure the app is allowed screen capture\n"
      instructions += "• Try running as Administrator\n\n"
    }

    if (missing.includes("File System Access")) {
      instructions += "For File System Access:\n"
      instructions += "• Ensure write permissions to user documents\n"
      instructions += "• Check that antivirus is not blocking file operations\n"
      instructions += "• Try running as Administrator\n\n"
    }

    instructions += "If issues persist, try:\n"
    instructions += "• Temporarily disable antivirus real-time protection\n"
    instructions += "• Add the application to antivirus exceptions\n"
    instructions += "• Restart Windows and try again"

    return instructions
  }

  /**
   * Open macOS System Preferences to Privacy settings
   */
  private async openMacSystemPreferences(): Promise<void> {
    try {
      await execAsync('osascript -e \'tell application "System Preferences" to reveal pane "com.apple.preference.security"\'')
    } catch (error) {
      console.error("Error opening System Preferences:", error)
    }
  }

  /**
   * Log permission errors to file
   */
  public async logPermissionError(message: string, error: any): Promise<void> {
    try {
      const timestamp = new Date().toISOString()
      const errorInfo = typeof error === 'object' ? JSON.stringify(error, null, 2) : String(error)
      const logEntry = `[${timestamp}] ${message}: ${errorInfo}\n`
      
      await fs.promises.appendFile(this.permissionLogFile, logEntry)
      console.error(`Permission Error: ${message}`, error)
    } catch (logError) {
      console.error("Failed to log permission error:", logError)
    }
  }

  /**
   * Request specific permission on macOS
   */
  public async requestMacPermission(type: 'camera' | 'microphone'): Promise<boolean> {
    try {
      if (this.platform !== "darwin") return true
      
      const status = systemPreferences.getMediaAccessStatus(type)
      if (status === 'granted') return true
      
      if (status === 'not-determined') {
        const granted = await systemPreferences.askForMediaAccess(type)
        return granted
      }
      
      return false
    } catch (error) {
      await this.logPermissionError(`Failed to request ${type} permission`, error)
      return false
    }
  }

  /**
   * Get current permission status summary
   */
  public async getPermissionStatus(): Promise<PermissionStatus> {
    const defaultStatus: PermissionStatus = {
      screenRecording: false,
      accessibility: false,
      fullDiskAccess: false,
      foregroundWindow: false,
      fileSystem: false
    }

    try {
      if (this.platform === "darwin") {
        return {
          screenRecording: await this.checkMacScreenRecording(),
          accessibility: await this.checkMacAccessibility(),
          fullDiskAccess: await this.checkMacFullDiskAccess(),
          foregroundWindow: true, // Not applicable on macOS
          fileSystem: true
        }
      } else if (this.platform === "win32") {
        return {
          screenRecording: await this.checkWindowsScreenshotAccess(),
          accessibility: true, // Not applicable on Windows
          fullDiskAccess: true, // Not applicable on Windows
          foregroundWindow: await this.checkWindowsForegroundAccess(),
          fileSystem: await this.checkWindowsFileSystemAccess()
        }
      }

      // Linux - assume all permissions available
      return {
        screenRecording: true,
        accessibility: true,
        fullDiskAccess: true,
        foregroundWindow: true,
        fileSystem: true
      }
    } catch (error) {
      await this.logPermissionError("Failed to get permission status", error)
      return defaultStatus
    }
  }

  /**
   * Check if it's the first run (for setup screen)
   */
  public isFirstRun(): boolean {
    const settingsFile = path.join(app.getPath("userData"), "settings.json")
    return !fs.existsSync(settingsFile)
  }

  /**
   * Mark setup as completed
   */
  public async markSetupComplete(): Promise<void> {
    try {
      const settingsFile = path.join(app.getPath("userData"), "settings.json")
      const settings = {
        setupCompleted: true,
        setupCompletedAt: new Date().toISOString()
      }
      await fs.promises.writeFile(settingsFile, JSON.stringify(settings, null, 2))
    } catch (error) {
      await this.logPermissionError("Failed to mark setup as complete", error)
    }
  }

  /**
   * Ensure permission log file exists
   */
  private ensureLogFile(): void {
    try {
      const logDir = path.dirname(this.permissionLogFile)
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true })
      }
      
      if (!fs.existsSync(this.permissionLogFile)) {
        fs.writeFileSync(this.permissionLogFile, `Permission Log - Created ${new Date().toISOString()}\n`)
      }
    } catch (error) {
      console.error("Failed to ensure permission log file:", error)
    }
  }
}