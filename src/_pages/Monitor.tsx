/**
 * Monitor.tsx - Employee Activity Monitoring Dashboard
 * Displays real-time monitoring status, activity summaries, and controls
 */

import React, { useState, useEffect, useRef } from "react"
import { useQuery, useQueryClient } from "react-query"
import {
  Toast,
  ToastTitle,
  ToastDescription,
  ToastVariant,
  ToastMessage
} from "../components/ui/toast"

interface MonitorProps {
  setView: React.Dispatch<React.SetStateAction<"queue" | "solutions" | "debug" | "monitor" | "setup">>
}

interface MonitoringStatus {
  activity: boolean
  screenshots: { enabled: boolean; interval: number }
  notifications: { enabled: boolean; interval: number; showNotifications: boolean }
}

interface TodaysActivity {
  activity: any[]
  screenshots: Array<{ path: string; filename: string }>
  status: any[]
}

const Monitor: React.FC<MonitorProps> = ({ setView }) => {
  const queryClient = useQueryClient()
  const contentRef = useRef<HTMLDivElement>(null)

  const [toastOpen, setToastOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<ToastMessage>({
    title: "",
    description: "",
    variant: "neutral"
  })

  const [statusInput, setStatusInput] = useState("")
  const [showStatusDialog, setShowStatusDialog] = useState(false)

  // Fetch monitoring status
  const { data: monitoringStatus, refetch: refetchStatus } = useQuery<MonitoringStatus | null>(
    ["monitoring-status"],
    async () => {
      try {
        return await window.electronAPI.getMonitoringStatus()
      } catch (error) {
        console.error("Error fetching monitoring status:", error)
        return null
      }
    },
    {
      refetchInterval: 30000, // Refresh every 30 seconds
      staleTime: 25000
    }
  )

  // Fetch today's activity
  const { data: todaysActivity, refetch: refetchActivity } = useQuery<TodaysActivity | null>(
    ["todays-activity"],
    async () => {
      try {
        return await window.electronAPI.getTodaysActivity()
      } catch (error) {
        console.error("Error fetching today's activity:", error)
        return null
      }
    },
    {
      refetchInterval: 60000, // Refresh every minute
      staleTime: 55000
    }
  )

  const showToast = (
    title: string,
    description: string,
    variant: ToastVariant
  ) => {
    setToastMessage({ title, description, variant })
    setToastOpen(true)
  }

  // Listen for status input requests
  useEffect(() => {
    const cleanup = window.electronAPI.onStatusInput(() => {
      setShowStatusDialog(true)
    })

    return cleanup
  }, [])

  const handleStartMonitoring = async () => {
    try {
      const result = await window.electronAPI.startMonitoring()
      if (result.success) {
        showToast("Monitoring Started", "Employee activity monitoring is now active", "success")
        refetchStatus()
      } else {
        showToast("Error", result.error || "Failed to start monitoring", "error")
      }
    } catch (error) {
      showToast("Error", "Failed to start monitoring", "error")
    }
  }

  const handleStopMonitoring = async () => {
    try {
      const result = await window.electronAPI.stopMonitoring()
      if (result.success) {
        showToast("Monitoring Stopped", "Employee activity monitoring has been disabled", "neutral")
        refetchStatus()
      } else {
        showToast("Error", result.error || "Failed to stop monitoring", "error")
      }
    } catch (error) {
      showToast("Error", "Failed to stop monitoring", "error")
    }
  }

  const handleSubmitStatus = async () => {
    if (!statusInput.trim()) {
      showToast("Invalid Input", "Please enter a status message", "error")
      return
    }

    try {
      const result = await window.electronAPI.submitStatus(statusInput)
      if (result.success) {
        showToast("Status Submitted", "Your status has been recorded", "success")
        setStatusInput("")
        setShowStatusDialog(false)
        refetchActivity()
      } else {
        showToast("Error", result.error || "Failed to submit status", "error")
      }
    } catch (error) {
      showToast("Error", "Failed to submit status", "error")
    }
  }

  const handleGenerateReport = async () => {
    try {
      await window.electronAPI.generateDailyReport()
      showToast("Report Generated", "Daily report has been generated successfully", "success")
    } catch (error) {
      showToast("Error", "Failed to generate daily report", "error")
    }
  }

  const handleCleanupData = async () => {
    try {
      const result = await window.electronAPI.cleanupOldData()
      if (result.success) {
        showToast("Cleanup Complete", "Old monitoring data has been cleaned up", "success")
      } else {
        showToast("Error", result.error || "Failed to cleanup data", "error")
      }
    } catch (error) {
      showToast("Error", "Failed to cleanup data", "error")
    }
  }

  const getStatusColor = (enabled: boolean): string => {
    return enabled ? "text-green-400" : "text-red-400"
  }

  const formatTime = (minutes: number): string => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }

  return (
    <div ref={contentRef} className="bg-transparent w-full">
      <div className="px-4 py-3">
        <Toast
          open={toastOpen}
          onOpenChange={setToastOpen}
          variant={toastMessage.variant}
          duration={3000}
        >
          <ToastTitle>{toastMessage.title}</ToastTitle>
          <ToastDescription>{toastMessage.description}</ToastDescription>
        </Toast>

        {/* Status Input Dialog */}
        {showStatusDialog && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-gray-800 p-6 rounded-lg max-w-md w-full mx-4">
              <h3 className="text-lg font-medium text-white mb-4">Status Update</h3>
              <p className="text-gray-300 mb-4">Please enter what you're currently working on:</p>
              <textarea
                value={statusInput}
                onChange={(e) => setStatusInput(e.target.value)}
                placeholder="Enter your current status..."
                className="w-full p-3 bg-gray-700 text-white rounded border border-gray-600 focus:border-blue-500 focus:outline-none resize-none"
                rows={3}
                autoFocus
              />
              <div className="flex justify-end gap-2 mt-4">
                <button
                  onClick={() => {
                    setShowStatusDialog(false)
                    setStatusInput("")
                  }}
                  className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-500 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmitStatus}
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-500 transition-colors"
                >
                  Submit
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-4 w-fit">
          {/* Header */}
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-white">Activity Monitor</h1>
            <div className="flex gap-2">
              <button
                onClick={() => setView("queue")}
                className="px-3 py-1 text-sm bg-gray-600 text-white rounded hover:bg-gray-500 transition-colors"
              >
                Back to Queue
              </button>
            </div>
          </div>

          {/* Monitoring Status */}
          <div className="bg-gray-800/80 rounded-lg p-4">
            <h2 className="text-lg font-medium text-white mb-3">Monitoring Status</h2>
            {monitoringStatus ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-gray-300">Activity Tracking</h3>
                  <p className={`text-sm font-bold ${getStatusColor(monitoringStatus.activity)}`}>
                    {monitoringStatus.activity ? "Active" : "Inactive"}
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-gray-300">Screenshots</h3>
                  <p className={`text-sm font-bold ${getStatusColor(monitoringStatus.screenshots.enabled)}`}>
                    {monitoringStatus.screenshots.enabled 
                      ? `Every ${monitoringStatus.screenshots.interval} min` 
                      : "Disabled"}
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-gray-300">Status Prompts</h3>
                  <p className={`text-sm font-bold ${getStatusColor(monitoringStatus.notifications.enabled)}`}>
                    {monitoringStatus.notifications.enabled 
                      ? `Every ${monitoringStatus.notifications.interval} min` 
                      : "Disabled"}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-gray-400">Loading status...</p>
            )}

            {/* Control Buttons */}
            <div className="flex gap-2 mt-4">
              {monitoringStatus?.activity ? (
                <button
                  onClick={handleStopMonitoring}
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-500 transition-colors"
                >
                  Stop Monitoring
                </button>
              ) : (
                <button
                  onClick={handleStartMonitoring}
                  className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-500 transition-colors"
                >
                  Start Monitoring
                </button>
              )}
              <button
                onClick={() => setShowStatusDialog(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-500 transition-colors"
              >
                Add Status
              </button>
            </div>
          </div>

          {/* Today's Activity Summary */}
          <div className="bg-gray-800/80 rounded-lg p-4">
            <h2 className="text-lg font-medium text-white mb-3">Today's Activity</h2>
            {todaysActivity ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-gray-300">Activity Logs</h3>
                  <p className="text-2xl font-bold text-blue-400">
                    {todaysActivity.activity.length}
                  </p>
                  <p className="text-xs text-gray-400">tracking entries</p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-gray-300">Screenshots</h3>
                  <p className="text-2xl font-bold text-green-400">
                    {todaysActivity.screenshots.length}
                  </p>
                  <p className="text-xs text-gray-400">captured images</p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-gray-300">Status Updates</h3>
                  <p className="text-2xl font-bold text-purple-400">
                    {todaysActivity.status.length}
                  </p>
                  <p className="text-xs text-gray-400">status entries</p>
                </div>
              </div>
            ) : (
              <p className="text-gray-400">Loading activity data...</p>
            )}
          </div>

          {/* Recent Status Updates */}
          {todaysActivity?.status && todaysActivity.status.length > 0 && (
            <div className="bg-gray-800/80 rounded-lg p-4">
              <h2 className="text-lg font-medium text-white mb-3">Recent Status Updates</h2>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {todaysActivity.status.slice(-5).reverse().map((status: any, index: number) => (
                  <div key={index} className="p-2 bg-gray-700/50 rounded text-sm">
                    <div className="flex justify-between items-start">
                      <p className="text-gray-200">{status.status}</p>
                      <span className={`text-xs px-2 py-1 rounded ${
                        status.userInput ? 'bg-green-600' : 'bg-gray-600'
                      }`}>
                        {status.userInput ? 'USER' : 'AUTO'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(status.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Permission Status */}
          <div className="bg-gray-800/80 rounded-lg p-4">
            <h2 className="text-lg font-medium text-white mb-3">System Permissions</h2>
            <div className="space-y-2">
              <button
                onClick={async () => {
                  try {
                    const permissions = await window.electronAPI.checkPermissions()
                    if (permissions.granted) {
                      showToast("Permissions Check", "All permissions are granted", "success")
                    } else {
                      showToast("Permissions Missing", `Missing: ${permissions.missing.join(", ")}`, "neutral")
                    }
                  } catch (error) {
                    showToast("Error", "Failed to check permissions", "error")
                  }
                }}
                className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-500 transition-colors"
              >
                Check Permissions
              </button>
              <button
                onClick={() => setView("setup")}
                className="px-4 py-2 bg-cyan-600 text-white rounded hover:bg-cyan-500 transition-colors"
              >
                Reconfigure Permissions
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="bg-gray-800/80 rounded-lg p-4">
            <h2 className="text-lg font-medium text-white mb-3">Actions</h2>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleGenerateReport}
                className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-500 transition-colors"
              >
                Generate Report
              </button>
              <button
                onClick={handleCleanupData}
                className="px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-500 transition-colors"
              >
                Cleanup Old Data
              </button>
              <button
                onClick={() => {
                  refetchStatus()
                  refetchActivity()
                }}
                className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-500 transition-colors"
              >
                Refresh
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Monitor