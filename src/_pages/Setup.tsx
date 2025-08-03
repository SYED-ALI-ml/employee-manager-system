/**
 * Setup.tsx - First-time setup and permission configuration screen
 * Guides users through granting required permissions for monitoring functionality
 */

import React, { useState, useEffect, useRef } from "react"
import { useQuery } from "react-query"
import {
  Toast,
  ToastTitle,
  ToastDescription,
  ToastVariant,
  ToastMessage
} from "../components/ui/toast"

interface SetupProps {
  onSetupComplete: () => void
}

interface PermissionStatus {
  screenRecording: boolean
  accessibility: boolean
  fullDiskAccess: boolean
  foregroundWindow: boolean
  fileSystem: boolean
}

interface PermissionCheck {
  granted: boolean
  missing: string[]
  errors: string[]
}

const Setup: React.FC<SetupProps> = ({ onSetupComplete }) => {
  const contentRef = useRef<HTMLDivElement>(null)
  const [currentStep, setCurrentStep] = useState(1)
  const [isCheckingPermissions, setIsCheckingPermissions] = useState(false)
  const [permissionCheckResult, setPermissionCheckResult] = useState<PermissionCheck | null>(null)

  const [toastOpen, setToastOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<ToastMessage>({
    title: "",
    description: "",
    variant: "neutral"
  })

  // Get detailed permission status
  const { data: permissionStatus, refetch: refetchPermissions } = useQuery<PermissionStatus | null>(
    ["permission-status"],
    async () => {
      try {
        return await window.electronAPI.getPermissionStatus()
      } catch (error) {
        console.error("Error fetching permission status:", error)
        return null
      }
    },
    {
      enabled: currentStep >= 2,
      refetchInterval: 5000, // Check every 5 seconds during setup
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

  const handleCheckPermissions = async () => {
    setIsCheckingPermissions(true)
    try {
      const result = await window.electronAPI.checkPermissions()
      setPermissionCheckResult(result)
      
      if (result.granted) {
        showToast("All Permissions Granted", "All required permissions are available", "success")
        setCurrentStep(4) // Skip to final step
      } else {
        showToast("Permissions Needed", `Missing: ${result.missing.join(", ")}`, "neutral")
        setCurrentStep(3)
      }
      
      refetchPermissions()
    } catch (error) {
      showToast("Error", "Failed to check permissions", "error")
      console.error("Permission check error:", error)
    } finally {
      setIsCheckingPermissions(false)
    }
  }

  const handleRequestPermissions = async () => {
    if (!permissionCheckResult?.missing.length) return
    
    try {
      const granted = await window.electronAPI.requestPermissions(permissionCheckResult.missing)
      
      if (granted) {
        showToast("Permissions Granted", "All permissions have been granted successfully", "success")
        setCurrentStep(4)
      } else {
        showToast("Permissions Incomplete", "Some permissions may still be missing", "neutral")
        // Re-check permissions
        await handleCheckPermissions()
      }
      
      refetchPermissions()
    } catch (error) {
      showToast("Error", "Failed to request permissions", "error")
      console.error("Permission request error:", error)
    }
  }

  const handleCompleteSetup = async () => {
    try {
      await window.electronAPI.markSetupComplete()
      
      // Start monitoring with permission checks
      const result = await window.electronAPI.startMonitoringWithPermissions()
      
      if (result.success) {
        showToast("Setup Complete", "Employee monitoring has been started successfully", "success")
        setTimeout(() => {
          onSetupComplete()
        }, 2000)
      } else {
        showToast("Setup Complete", "Setup finished but monitoring may have limited functionality", "neutral")
        setTimeout(() => {
          onSetupComplete()
        }, 2000)
      }
    } catch (error) {
      showToast("Error", "Failed to complete setup", "error")
      console.error("Setup completion error:", error)
    }
  }

  const getPermissionIcon = (granted: boolean): string => {
    return granted ? "✅" : "❌"
  }

  const getPermissionColor = (granted: boolean): string => {
    return granted ? "text-green-400" : "text-red-400"
  }

  const renderWelcomeStep = () => (
    <div className="max-w-2xl mx-auto text-center space-y-6">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-white">Welcome to Employee Activity Monitor</h1>
        <p className="text-lg text-gray-300">
          A comprehensive productivity tracking solution that helps monitor employee activity 
          while maintaining transparency and compliance.
        </p>
      </div>

      <div className="bg-gray-800/60 rounded-lg p-6 space-y-4">
        <h2 className="text-xl font-semibold text-white">What This Application Does</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
          <div className="space-y-2">
            <h3 className="font-medium text-blue-400">📸 Screenshot Monitoring</h3>
            <p className="text-sm text-gray-300">
              Automatically captures desktop screenshots every 15 minutes for productivity analysis.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-medium text-green-400">🕒 Activity Tracking</h3>
            <p className="text-sm text-gray-300">
              Monitors active applications and browser usage to understand work patterns.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-medium text-purple-400">📝 Status Updates</h3>
            <p className="text-sm text-gray-300">
              Prompts for regular status updates to maintain communication and accountability.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-yellow-900/30 border border-yellow-600/50 rounded-lg p-4">
        <h3 className="font-medium text-yellow-400 mb-2">Privacy & Transparency</h3>
        <p className="text-sm text-gray-300">
          This application operates with full transparency. All data is stored locally on your device, 
          and you have complete control over your monitoring settings. This tool is designed to promote 
          productivity while respecting privacy rights.
        </p>
      </div>

      <button
        onClick={() => setCurrentStep(2)}
        className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-500 transition-colors font-medium"
      >
        Continue to Permission Setup
      </button>
    </div>
  )

  const renderPermissionExplanation = () => (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">Permission Setup Required</h1>
        <p className="text-gray-300">
          To function properly, this application needs specific permissions from your operating system.
          These permissions enable core monitoring features while ensuring security and privacy.
        </p>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-white">Required Permissions</h2>
        
        {process.platform === "darwin" ? (
          // macOS permissions
          <div className="space-y-3">
            <div className="bg-gray-800/60 rounded-lg p-4">
              <h3 className="font-medium text-blue-400 mb-2">🎥 Screen Recording</h3>
              <p className="text-sm text-gray-300">
                <strong>Purpose:</strong> Enables automatic screenshot capture for productivity monitoring.<br/>
                <strong>Location:</strong> System Preferences → Security & Privacy → Privacy → Screen Recording
              </p>
            </div>
            <div className="bg-gray-800/60 rounded-lg p-4">
              <h3 className="font-medium text-green-400 mb-2">♿ Accessibility</h3>
              <p className="text-sm text-gray-300">
                <strong>Purpose:</strong> Allows monitoring of active applications and window titles.<br/>
                <strong>Location:</strong> System Preferences → Security & Privacy → Privacy → Accessibility
              </p>
            </div>
            <div className="bg-gray-800/60 rounded-lg p-4">
              <h3 className="font-medium text-purple-400 mb-2">💾 Full Disk Access</h3>
              <p className="text-sm text-gray-300">
                <strong>Purpose:</strong> Enables secure storage of monitoring data and reports.<br/>
                <strong>Location:</strong> System Preferences → Security & Privacy → Privacy → Full Disk Access
              </p>
            </div>
          </div>
        ) : (
          // Windows permissions
          <div className="space-y-3">
            <div className="bg-gray-800/60 rounded-lg p-4">
              <h3 className="font-medium text-blue-400 mb-2">🖥️ Screenshot Access</h3>
              <p className="text-sm text-gray-300">
                <strong>Purpose:</strong> Enables automatic desktop screenshot capture.<br/>
                <strong>Note:</strong> May require running as Administrator or antivirus exceptions.
              </p>
            </div>
            <div className="bg-gray-800/60 rounded-lg p-4">
              <h3 className="font-medium text-green-400 mb-2">🪟 Window Access</h3>
              <p className="text-sm text-gray-300">
                <strong>Purpose:</strong> Allows monitoring of active application windows.<br/>
                <strong>Note:</strong> Standard Windows API access, usually available by default.
              </p>
            </div>
            <div className="bg-gray-800/60 rounded-lg p-4">
              <h3 className="font-medium text-purple-400 mb-2">📁 File System Access</h3>
              <p className="text-sm text-gray-300">
                <strong>Purpose:</strong> Enables saving of monitoring data and reports.<br/>
                <strong>Note:</strong> Standard file access to user documents folder.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-center space-x-4">
        <button
          onClick={() => setCurrentStep(1)}
          className="px-6 py-2 bg-gray-600 text-white rounded hover:bg-gray-500 transition-colors"
        >
          Back
        </button>
        <button
          onClick={handleCheckPermissions}
          disabled={isCheckingPermissions}
          className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-500 transition-colors disabled:opacity-50"
        >
          {isCheckingPermissions ? "Checking..." : "Check Permissions"}
        </button>
      </div>
    </div>
  )

  const renderPermissionStatus = () => (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">Permission Status</h1>
        {permissionCheckResult?.granted ? (
          <p className="text-green-400">All required permissions are granted!</p>
        ) : (
          <p className="text-yellow-400">Some permissions need attention</p>
        )}
      </div>

      {permissionStatus && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-white">Current Status</h2>
          
          {process.platform === "darwin" ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between bg-gray-800/60 rounded-lg p-3">
                <span className="text-gray-300">Screen Recording</span>
                <span className={`font-medium ${getPermissionColor(permissionStatus.screenRecording)}`}>
                  {getPermissionIcon(permissionStatus.screenRecording)} {permissionStatus.screenRecording ? "Granted" : "Denied"}
                </span>
              </div>
              <div className="flex items-center justify-between bg-gray-800/60 rounded-lg p-3">
                <span className="text-gray-300">Accessibility</span>
                <span className={`font-medium ${getPermissionColor(permissionStatus.accessibility)}`}>
                  {getPermissionIcon(permissionStatus.accessibility)} {permissionStatus.accessibility ? "Granted" : "Denied"}
                </span>
              </div>
              <div className="flex items-center justify-between bg-gray-800/60 rounded-lg p-3">
                <span className="text-gray-300">Full Disk Access</span>
                <span className={`font-medium ${getPermissionColor(permissionStatus.fullDiskAccess)}`}>
                  {getPermissionIcon(permissionStatus.fullDiskAccess)} {permissionStatus.fullDiskAccess ? "Granted" : "Denied"}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between bg-gray-800/60 rounded-lg p-3">
                <span className="text-gray-300">Screenshot Access</span>
                <span className={`font-medium ${getPermissionColor(permissionStatus.screenRecording)}`}>
                  {getPermissionIcon(permissionStatus.screenRecording)} {permissionStatus.screenRecording ? "Available" : "Restricted"}
                </span>
              </div>
              <div className="flex items-center justify-between bg-gray-800/60 rounded-lg p-3">
                <span className="text-gray-300">Window Access</span>
                <span className={`font-medium ${getPermissionColor(permissionStatus.foregroundWindow)}`}>
                  {getPermissionIcon(permissionStatus.foregroundWindow)} {permissionStatus.foregroundWindow ? "Available" : "Restricted"}
                </span>
              </div>
              <div className="flex items-center justify-between bg-gray-800/60 rounded-lg p-3">
                <span className="text-gray-300">File System Access</span>
                <span className={`font-medium ${getPermissionColor(permissionStatus.fileSystem)}`}>
                  {getPermissionIcon(permissionStatus.fileSystem)} {permissionStatus.fileSystem ? "Available" : "Restricted"}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {permissionCheckResult && !permissionCheckResult.granted && (
        <div className="bg-red-900/30 border border-red-600/50 rounded-lg p-4">
          <h3 className="font-medium text-red-400 mb-2">Missing Permissions</h3>
          <ul className="text-sm text-gray-300 space-y-1">
            {permissionCheckResult.missing.map((permission, index) => (
              <li key={index}>• {permission}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex justify-center space-x-4">
        <button
          onClick={() => setCurrentStep(2)}
          className="px-6 py-2 bg-gray-600 text-white rounded hover:bg-gray-500 transition-colors"
        >
          Back
        </button>
        {permissionCheckResult?.granted ? (
          <button
            onClick={() => setCurrentStep(4)}
            className="px-6 py-2 bg-green-600 text-white rounded hover:bg-green-500 transition-colors"
          >
            Continue
          </button>
        ) : (
          <>
            <button
              onClick={handleRequestPermissions}
              className="px-6 py-2 bg-orange-600 text-white rounded hover:bg-orange-500 transition-colors"
            >
              Grant Permissions
            </button>
            <button
              onClick={() => setCurrentStep(4)}
              className="px-6 py-2 bg-yellow-600 text-white rounded hover:bg-yellow-500 transition-colors"
            >
              Continue Anyway
            </button>
          </>
        )}
      </div>
    </div>
  )

  const renderFinalStep = () => (
    <div className="max-w-2xl mx-auto text-center space-y-6">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-white">Setup Complete!</h1>
        <p className="text-lg text-gray-300">
          Your Employee Activity Monitor is now configured and ready to use.
        </p>
      </div>

      <div className="bg-gray-800/60 rounded-lg p-6 space-y-4">
        <h2 className="text-xl font-semibold text-white">What Happens Next</h2>
        <div className="text-left space-y-3">
          <div className="flex items-start space-x-3">
            <span className="text-blue-400 mt-1">🚀</span>
            <div>
              <p className="font-medium text-white">Monitoring Starts</p>
              <p className="text-sm text-gray-300">
                The application will begin tracking activity in the background automatically.
              </p>
            </div>
          </div>
          <div className="flex items-start space-x-3">
            <span className="text-green-400 mt-1">🔄</span>
            <div>
              <p className="font-medium text-white">Background Operation</p>
              <p className="text-sm text-gray-300">
                The app runs quietly in the background and starts automatically with your system.
              </p>
            </div>
          </div>
          <div className="flex items-start space-x-3">
            <span className="text-purple-400 mt-1">📊</span>
            <div>
              <p className="font-medium text-white">Dashboard Access</p>
              <p className="text-sm text-gray-300">
                Use Cmd/Ctrl+B to toggle the monitoring dashboard anytime.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-blue-900/30 border border-blue-600/50 rounded-lg p-4">
        <h3 className="font-medium text-blue-400 mb-2">Keyboard Shortcuts</h3>
        <div className="text-sm text-gray-300 space-y-1">
          <p><kbd className="bg-gray-700 px-2 py-1 rounded">Cmd/Ctrl + B</kbd> - Toggle window visibility</p>
          <p><kbd className="bg-gray-700 px-2 py-1 rounded">Cmd/Ctrl + H</kbd> - Take manual screenshot</p>
          <p><kbd className="bg-gray-700 px-2 py-1 rounded">Cmd/Ctrl + R</kbd> - Reset and clear data</p>
        </div>
      </div>

      <button
        onClick={handleCompleteSetup}
        className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-500 transition-colors font-medium"
      >
        Start Monitoring
      </button>
    </div>
  )

  const renderCurrentStep = () => {
    switch (currentStep) {
      case 1: return renderWelcomeStep()
      case 2: return renderPermissionExplanation()
      case 3: return renderPermissionStatus()
      case 4: return renderFinalStep()
      default: return renderWelcomeStep()
    }
  }

  return (
    <div ref={contentRef} className="bg-transparent w-full min-h-screen">
      <div className="px-6 py-8">
        <Toast
          open={toastOpen}
          onOpenChange={setToastOpen}
          variant={toastMessage.variant}
          duration={5000}
        >
          <ToastTitle>{toastMessage.title}</ToastTitle>
          <ToastDescription>{toastMessage.description}</ToastDescription>
        </Toast>

        {/* Progress indicator */}
        <div className="mb-8">
          <div className="flex justify-center space-x-2">
            {[1, 2, 3, 4].map((step) => (
              <div
                key={step}
                className={`w-3 h-3 rounded-full transition-colors ${
                  step <= currentStep ? 'bg-blue-500' : 'bg-gray-600'
                }`}
              />
            ))}
          </div>
          <p className="text-center text-sm text-gray-400 mt-2">
            Step {currentStep} of 4
          </p>
        </div>

        {renderCurrentStep()}
      </div>
    </div>
  )
}

export default Setup