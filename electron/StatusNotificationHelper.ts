/**
 * StatusNotificationHelper - Manages periodic status notifications and logging
 * Prompts employees every 1.5 hours to provide status updates
 */

import { app, BrowserWindow, dialog, Notification, MessageBoxReturnValue } from "electron"
import fs from "fs"
import path from "path"

export interface StatusEntry {
  timestamp: string
  status: string
  userInput: boolean // true if user provided input, false if auto-generated
}

export interface StatusNotificationOptions {
  interval?: number // in minutes, default 90 (1.5 hours)
  enabled?: boolean
  showNotifications?: boolean
}

export class StatusNotificationHelper {
  private readonly statusLogsDir: string
  private statusTimer: NodeJS.Timeout | null = null
  private notificationInterval: number = 90 * 60 * 1000 // 1.5 hours in milliseconds
  private notificationsEnabled: boolean = true
  private showSystemNotifications: boolean = true
  private mainWindow: BrowserWindow | null = null

  constructor() {
    this.statusLogsDir = path.join(app.getPath("userData"), "status_logs")
    this.ensureDirectoryExists(this.statusLogsDir)
  }

  /**
   * Set the main window reference for showing dialogs
   */
  public setMainWindow(window: BrowserWindow | null): void {
    this.mainWindow = window
  }

  /**
   * Start periodic status notifications
   */
  public startStatusNotifications(options: StatusNotificationOptions = {}): void {
    if (this.statusTimer) {
      console.log("Status notifications are already running")
      return
    }

    this.notificationsEnabled = options.enabled ?? true
    this.showSystemNotifications = options.showNotifications ?? true
    
    if (options.interval) {
      this.notificationInterval = options.interval * 60 * 1000 // convert minutes to milliseconds
    }

    if (!this.notificationsEnabled) {
      return
    }

    console.log(`Starting status notifications every ${options.interval || 90} minutes`)
    
    // Set up timer for periodic notifications
    this.statusTimer = setInterval(() => {
      this.promptForStatus()
    }, this.notificationInterval)

    // Optionally show initial notification after a short delay
    setTimeout(() => {
      this.promptForStatus()
    }, 30000) // 30 seconds delay for initial prompt
  }

  /**
   * Stop status notifications
   */
  public stopStatusNotifications(): void {
    if (this.statusTimer) {
      clearInterval(this.statusTimer)
      this.statusTimer = null
    }
    this.notificationsEnabled = false
    console.log("Status notifications stopped")
  }

  /**
   * Prompt user for status update
   */
  private async promptForStatus(): Promise<void> {
    try {
      // Show system notification first if enabled
      if (this.showSystemNotifications && Notification.isSupported()) {
        const notification = new Notification({
          title: "Status Update Required",
          body: "Please enter what you're currently working on",
          urgency: "normal",
          timeoutType: "default"
        })
        
        notification.show()
      }

      // Show dialog for input
      await this.showStatusDialog()
      
    } catch (error) {
      console.error("Error prompting for status:", error)
      // Log automatic fallback status
      await this.saveStatus("Automatic status check - no user input", false)
    }
  }

  /**
   * Show status input dialog
   */
  private async showStatusDialog(): Promise<void> {
    try {
      if (!this.mainWindow || this.mainWindow.isDestroyed()) {
        console.warn("Main window not available for status dialog")
        await this.saveStatus("Status check - main window unavailable", false)
        return
      }

      // Show text input dialog directly
      await this.showTextInputDialog()
    } catch (error) {
      console.error("Error showing status dialog:", error)
      await this.saveStatus("Error showing status dialog", false)
    }
  }

  /**
   * Show text input dialog for status
   */
  private async showTextInputDialog(): Promise<void> {
    try {
      // Create a simple text input dialog window
      const { BrowserWindow } = require("electron")
      
      const inputWindow = new BrowserWindow({
        width: 500,
        height: 250,
        resizable: false,
        minimizable: false,
        maximizable: false,
        alwaysOnTop: true,
        modal: true,
        parent: this.mainWindow || undefined,
        webPreferences: {
          nodeIntegration: true,
          contextIsolation: false
        },
        title: "Status Update - Employee Activity Monitor"
      })

      // Create HTML content for the input dialog
      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Status Update</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
              margin: 0;
              padding: 20px;
              background: #f5f5f5;
              display: flex;
              flex-direction: column;
              justify-content: center;
              height: 100vh;
              box-sizing: border-box;
            }
            .container {
              background: white;
              border-radius: 8px;
              padding: 20px;
              box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            h2 {
              margin: 0 0 15px 0;
              color: #333;
              font-size: 18px;
            }
            p {
              margin: 0 0 15px 0;
              color: #666;
              font-size: 14px;
            }
            textarea {
              width: 100%;
              height: 80px;
              padding: 10px;
              border: 1px solid #ddd;
              border-radius: 4px;
              font-family: inherit;
              font-size: 14px;
              resize: none;
              box-sizing: border-box;
            }
            .buttons {
              display: flex;
              gap: 10px;
              margin-top: 15px;
              justify-content: flex-end;
            }
            button {
              padding: 8px 16px;
              border: none;
              border-radius: 4px;
              cursor: pointer;
              font-size: 14px;
            }
            .primary {
              background: #007bff;
              color: white;
            }
            .primary:hover {
              background: #0056b3;
            }
            .secondary {
              background: #6c757d;
              color: white;
            }
            .secondary:hover {
              background: #545b62;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h2>Status Update</h2>
            <p>Please enter what you're currently working on:</p>
            <textarea id="statusInput" placeholder="e.g., Working on project documentation, attending meeting, taking a break..." autofocus></textarea>
            <div class="buttons">
              <button class="secondary" onclick="skipStatus()">Skip</button>
              <button class="secondary" onclick="remindLater()">Remind Later</button>
              <button class="primary" onclick="submitStatus()">Submit</button>
            </div>
          </div>
          
          <script>
            const { ipcRenderer } = require('electron');
            
            function submitStatus() {
              const status = document.getElementById('statusInput').value.trim();
              if (status) {
                ipcRenderer.send('status-submitted', status);
                setTimeout(() => window.close(), 100);
              } else {
                alert('Please enter your current status before submitting.');
              }
            }
            
            function skipStatus() {
              ipcRenderer.send('status-skipped');
              setTimeout(() => window.close(), 100);
            }
            
            function remindLater() {
              ipcRenderer.send('status-remind-later');
              setTimeout(() => window.close(), 100);
            }
            
            // Submit on Enter key
            document.getElementById('statusInput').addEventListener('keydown', function(e) {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                submitStatus();
              }
            });
            
            // Focus the input
            document.getElementById('statusInput').focus();
          </script>
        </body>
        </html>
      `

      inputWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`)

      // Handle the status actions
      const { ipcMain } = require("electron")
      
      const statusSubmissionHandler = async (event: any, status: string) => {
        try {
          await this.saveStatus(status, true)
          removeAllListeners()
        } catch (error) {
          console.error("Error in status submission handler:", error)
        }
      }
      
      const statusSkipHandler = async (event: any) => {
        try {
          await this.saveStatus("User skipped status update", false)
          removeAllListeners()
        } catch (error) {
          console.error("Error in status skip handler:", error)
        }
      }
      
      const statusRemindLaterHandler = async (event: any) => {
        try {
          // Set a shorter reminder (15 minutes)
          setTimeout(() => {
            this.promptForStatus()
          }, 15 * 60 * 1000)
          removeAllListeners()
        } catch (error) {
          console.error("Error in status remind later handler:", error)
        }
      }
      
      const removeAllListeners = () => {
        ipcMain.removeListener('status-submitted', statusSubmissionHandler)
        ipcMain.removeListener('status-skipped', statusSkipHandler)
        ipcMain.removeListener('status-remind-later', statusRemindLaterHandler)
      }
      
      ipcMain.on('status-submitted', statusSubmissionHandler)
      ipcMain.on('status-skipped', statusSkipHandler)
      ipcMain.on('status-remind-later', statusRemindLaterHandler)

      // Handle window close without submission
      inputWindow.on('closed', () => {
        removeAllListeners()
      })

    } catch (error) {
      console.error("Error showing text input dialog:", error)
      await this.saveStatus("Error showing text input dialog", false)
    }
  }

  /**
   * Save status entry (called from IPC or directly)
   */
  public async saveStatus(status: string, userInput: boolean = true): Promise<void> {
    try {
      const timestamp = new Date().toISOString()
      const statusEntry: StatusEntry = {
        timestamp,
        status: status.trim(),
        userInput
      }

      // Save to daily file
      const date = timestamp.split('T')[0] // YYYY-MM-DD
      const logFile = path.join(this.statusLogsDir, `${date}.txt`)
      
      const logLine = `[${new Date().toLocaleString()}] ${userInput ? 'USER' : 'AUTO'}: ${status}\n`
      
      await fs.promises.appendFile(logFile, logLine, 'utf8')
      
      // Also save as JSON for easier parsing
      const jsonFile = path.join(this.statusLogsDir, `${date}.json`)
      let existingEntries: StatusEntry[] = []
      
      if (fs.existsSync(jsonFile)) {
        const fileContent = await fs.promises.readFile(jsonFile, 'utf8')
        existingEntries = JSON.parse(fileContent)
      }
      
      existingEntries.push(statusEntry)
      await fs.promises.writeFile(jsonFile, JSON.stringify(existingEntries, null, 2))
      
      console.log(`Status saved: ${status}`)
      
    } catch (error) {
      console.error("Error saving status:", error)
    }
  }

  /**
   * Get today's status entries
   */
  public async getTodaysStatus(): Promise<StatusEntry[]> {
    try {
      const date = new Date().toISOString().split('T')[0]
      const jsonFile = path.join(this.statusLogsDir, `${date}.json`)
      
      if (fs.existsSync(jsonFile)) {
        const fileContent = await fs.promises.readFile(jsonFile, 'utf8')
        return JSON.parse(fileContent)
      }
      return []
    } catch (error) {
      console.error("Error reading today's status:", error)
      return []
    }
  }

  /**
   * Get status entries for a specific date
   */
  public async getStatusForDate(date: string): Promise<StatusEntry[]> {
    try {
      const jsonFile = path.join(this.statusLogsDir, `${date}.json`)
      
      if (fs.existsSync(jsonFile)) {
        const fileContent = await fs.promises.readFile(jsonFile, 'utf8')
        return JSON.parse(fileContent)
      }
      return []
    } catch (error) {
      console.error(`Error reading status for date ${date}:`, error)
      return []
    }
  }

  /**
   * Get status summary for a date range
   */
  public async getStatusSummary(startDate: string, endDate: string): Promise<{
    totalEntries: number
    userEntries: number
    autoEntries: number
    entries: StatusEntry[]
  }> {
    try {
      const start = new Date(startDate)
      const end = new Date(endDate)
      const allEntries: StatusEntry[] = []
      
      // Iterate through date range
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split('T')[0]
        const entries = await this.getStatusForDate(dateStr)
        allEntries.push(...entries)
      }
      
      const userEntries = allEntries.filter(entry => entry.userInput).length
      const autoEntries = allEntries.filter(entry => !entry.userInput).length
      
      return {
        totalEntries: allEntries.length,
        userEntries,
        autoEntries,
        entries: allEntries
      }
    } catch (error) {
      console.error("Error getting status summary:", error)
      return {
        totalEntries: 0,
        userEntries: 0,
        autoEntries: 0,
        entries: []
      }
    }
  }

  /**
   * Get notification status
   */
  public getNotificationStatus(): {
    enabled: boolean
    interval: number
    showNotifications: boolean
  } {
    return {
      enabled: this.notificationsEnabled,
      interval: this.notificationInterval / (60 * 1000), // convert back to minutes
      showNotifications: this.showSystemNotifications
    }
  }

  /**
   * Cleanup old status logs (keep last 90 days)
   */
  public async cleanupOldLogs(): Promise<void> {
    try {
      const files = await fs.promises.readdir(this.statusLogsDir)
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - 90)
      
      for (const file of files) {
        if (file.match(/^\d{4}-\d{2}-\d{2}\.(txt|json)$/)) {
          const dateStr = file.split('.')[0]
          const fileDate = new Date(dateStr)
          
          if (fileDate < cutoffDate) {
            await fs.promises.unlink(path.join(this.statusLogsDir, file))
            console.log(`Cleaned up old status log: ${file}`)
          }
        }
      }
    } catch (error) {
      console.error("Error cleaning up old status logs:", error)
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

  /**
   * Handle status input from renderer process
   */
  public async handleStatusInput(status: string): Promise<void> {
    if (status && status.trim().length > 0) {
      await this.saveStatus(status, true)
    } else {
      await this.saveStatus("User provided empty status", false)
    }
  }

  /**
   * Force status prompt (for testing or manual trigger)
   */
  public async forceStatusPrompt(): Promise<void> {
    await this.promptForStatus()
  }
}