// ScreenshotHelper.ts

import path from "node:path"
import fs from "node:fs"
import { app } from "electron"
import { v4 as uuidv4 } from "uuid"
import screenshot from "screenshot-desktop"

export interface AutoScreenshotOptions {
  interval?: number // in minutes, default 15
  enabled?: boolean
}

export class ScreenshotHelper {
  private screenshotQueue: string[] = []
  private extraScreenshotQueue: string[] = []
  private readonly MAX_SCREENSHOTS = 5

  private readonly screenshotDir: string
  private readonly extraScreenshotDir: string
  private readonly autoScreenshotDir: string

  private view: "queue" | "solutions" = "queue"
  
  // Auto-screenshot functionality
  private autoScreenshotTimer: NodeJS.Timeout | null = null
  private autoScreenshotEnabled: boolean = false
  private autoScreenshotInterval: number = 15 * 60 * 1000 // 15 minutes in milliseconds

  constructor(view: "queue" | "solutions" = "queue") {
    this.view = view

    // Initialize directories
    this.screenshotDir = path.join(app.getPath("userData"), "screenshots")
    this.extraScreenshotDir = path.join(
      app.getPath("userData"),
      "extra_screenshots"
    )
    this.autoScreenshotDir = path.join(
      app.getPath("userData"),
      "automated_screenshots"
    )

    // Create directories if they don't exist
    this.ensureDirectoryExists(this.screenshotDir)
    this.ensureDirectoryExists(this.extraScreenshotDir)
    this.ensureDirectoryExists(this.autoScreenshotDir)
  }

  public getView(): "queue" | "solutions" {
    return this.view
  }

  public setView(view: "queue" | "solutions"): void {
    this.view = view
  }

  public getScreenshotQueue(): string[] {
    return this.screenshotQueue
  }

  public getExtraScreenshotQueue(): string[] {
    return this.extraScreenshotQueue
  }

  public clearQueues(): void {
    // Clear screenshotQueue
    this.screenshotQueue.forEach((screenshotPath) => {
      fs.unlink(screenshotPath, (err) => {
        if (err)
          console.error(`Error deleting screenshot at ${screenshotPath}:`, err)
      })
    })
    this.screenshotQueue = []

    // Clear extraScreenshotQueue
    this.extraScreenshotQueue.forEach((screenshotPath) => {
      fs.unlink(screenshotPath, (err) => {
        if (err)
          console.error(
            `Error deleting extra screenshot at ${screenshotPath}:`,
            err
          )
      })
    })
    this.extraScreenshotQueue = []
  }

  public async takeScreenshot(
    hideMainWindow: () => void,
    showMainWindow: () => void
  ): Promise<string> {
    hideMainWindow()
    let screenshotPath = ""

    if (this.view === "queue") {
      screenshotPath = path.join(this.screenshotDir, `${uuidv4()}.png`)
      await screenshot({ filename: screenshotPath })

      this.screenshotQueue.push(screenshotPath)
      if (this.screenshotQueue.length > this.MAX_SCREENSHOTS) {
        const removedPath = this.screenshotQueue.shift()
        if (removedPath) {
          try {
            await fs.promises.unlink(removedPath)
          } catch (error) {
            console.error("Error removing old screenshot:", error)
          }
        }
      }
    } else {
      screenshotPath = path.join(this.extraScreenshotDir, `${uuidv4()}.png`)
      await screenshot({ filename: screenshotPath })

      this.extraScreenshotQueue.push(screenshotPath)
      if (this.extraScreenshotQueue.length > this.MAX_SCREENSHOTS) {
        const removedPath = this.extraScreenshotQueue.shift()
        if (removedPath) {
          try {
            await fs.promises.unlink(removedPath)
          } catch (error) {
            console.error("Error removing old screenshot:", error)
          }
        }
      }
    }

    showMainWindow()
    return screenshotPath
  }

  public async getImagePreview(filepath: string): Promise<string> {
    try {
      const data = await fs.promises.readFile(filepath)
      return `data:image/png;base64,${data.toString("base64")}`
    } catch (error) {
      console.error("Error reading image:", error)
      throw error
    }
  }

  public async deleteScreenshot(
    path: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      await fs.promises.unlink(path)
      if (this.view === "queue") {
        this.screenshotQueue = this.screenshotQueue.filter(
          (filePath) => filePath !== path
        )
      } else {
        this.extraScreenshotQueue = this.extraScreenshotQueue.filter(
          (filePath) => filePath !== path
        )
      }
      return { success: true }
    } catch (error) {
      console.error("Error deleting file:", error)
      return { success: false, error: error.message }
    }
  }

  /**
   * Start automated screenshot capture
   */
  public startAutomatedScreenshots(options: AutoScreenshotOptions = {}): void {
    if (this.autoScreenshotEnabled) {
      console.log("Automated screenshots are already running")
      return
    }

    this.autoScreenshotEnabled = options.enabled ?? true
    if (options.interval) {
      this.autoScreenshotInterval = options.interval * 60 * 1000 // convert minutes to milliseconds
    }

    if (!this.autoScreenshotEnabled) {
      return
    }

    console.log(`Starting automated screenshots every ${options.interval || 15} minutes`)
    
    // Take initial screenshot
    this.takeAutomatedScreenshot()
    
    // Set up timer for periodic screenshots
    this.autoScreenshotTimer = setInterval(() => {
      this.takeAutomatedScreenshot()
    }, this.autoScreenshotInterval)
  }

  /**
   * Stop automated screenshot capture
   */
  public stopAutomatedScreenshots(): void {
    if (this.autoScreenshotTimer) {
      clearInterval(this.autoScreenshotTimer)
      this.autoScreenshotTimer = null
    }
    this.autoScreenshotEnabled = false
    console.log("Automated screenshots stopped")
  }

  /**
   * Take an automated screenshot
   */
  private async takeAutomatedScreenshot(): Promise<void> {
    try {
      const now = new Date()
      const dateStr = now.toISOString().split('T')[0] // YYYY-MM-DD
      const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-') // HH-MM-SS
      
      // Create date-specific directory
      const dailyDir = path.join(this.autoScreenshotDir, dateStr)
      this.ensureDirectoryExists(dailyDir)
      
      const filename = `screenshot_${timeStr}_${uuidv4().substring(0, 8)}.png`
      const screenshotPath = path.join(dailyDir, filename)
      
      await screenshot({ filename: screenshotPath })
      console.log(`Automated screenshot saved: ${screenshotPath}`)
      
      // Cleanup old screenshots if needed
      await this.cleanupOldAutomatedScreenshots()
      
    } catch (error) {
      // Handle permission-related errors gracefully
      if (this.isPermissionError(error)) {
        console.warn("Permission denied for screenshot capture:", error.message)
        await this.logScreenshotError(error)
      } else {
        console.error("Error taking automated screenshot:", error)
      }
    }
  }

  /**
   * Check if error is permission-related
   */
  private isPermissionError(error: any): boolean {
    const permissionKeywords = [
      'permission denied',
      'access denied',
      'screen recording',
      'screen capture',
      'unauthorized',
      'security',
      'not allowed',
      'restricted'
    ]
    
    const errorMessage = error?.message?.toLowerCase() || String(error).toLowerCase()
    return permissionKeywords.some(keyword => errorMessage.includes(keyword))
  }

  /**
   * Log screenshot permission errors
   */
  private async logScreenshotError(error: any): Promise<void> {
    try {
      const now = new Date()
      const dateStr = now.toISOString().split('T')[0]
      const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-')
      
      // Create date-specific directory for error logs
      const dailyDir = path.join(this.autoScreenshotDir, dateStr)
      this.ensureDirectoryExists(dailyDir)
      
      const errorFile = path.join(dailyDir, `screenshot_error_${timeStr}.txt`)
      const errorInfo = `Screenshot failed due to permissions at ${now.toISOString()}: ${error.message}\n`
      
      await fs.promises.writeFile(errorFile, errorInfo)
      console.log(`Screenshot error logged: ${errorFile}`)
    } catch (logError) {
      console.error("Failed to log screenshot error:", logError)
    }
  }

  /**
   * Get automated screenshots for a specific date
   */
  public async getAutomatedScreenshotsForDate(date: string): Promise<string[]> {
    try {
      const dailyDir = path.join(this.autoScreenshotDir, date)
      
      if (!fs.existsSync(dailyDir)) {
        return []
      }
      
      const files = await fs.promises.readdir(dailyDir)
      return files
        .filter(file => file.endsWith('.png'))
        .map(file => path.join(dailyDir, file))
        .sort()
    } catch (error) {
      console.error(`Error getting automated screenshots for ${date}:`, error)
      return []
    }
  }

  /**
   * Get today's automated screenshots
   */
  public async getTodaysAutomatedScreenshots(): Promise<string[]> {
    const today = new Date().toISOString().split('T')[0]
    return this.getAutomatedScreenshotsForDate(today)
  }

  /**
   * Cleanup old automated screenshots (keep last 30 days)
   */
  private async cleanupOldAutomatedScreenshots(): Promise<void> {
    try {
      const dirs = await fs.promises.readdir(this.autoScreenshotDir)
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - 30)
      
      for (const dir of dirs) {
        try {
          const dirDate = new Date(dir)
          if (dirDate < cutoffDate) {
            const dirPath = path.join(this.autoScreenshotDir, dir)
            await fs.promises.rmdir(dirPath, { recursive: true })
            console.log(`Cleaned up old screenshot directory: ${dir}`)
          }
        } catch (error) {
          // Skip invalid directory names
          continue
        }
      }
    } catch (error) {
      console.error("Error cleaning up old automated screenshots:", error)
    }
  }

  /**
   * Get automated screenshot status
   */
  public getAutomatedScreenshotStatus(): { enabled: boolean; interval: number } {
    return {
      enabled: this.autoScreenshotEnabled,
      interval: this.autoScreenshotInterval / (60 * 1000) // convert back to minutes
    }
  }

  /**
   * Ensure directory exists
   */
  private ensureDirectoryExists(dir: string): void {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
  }
}
