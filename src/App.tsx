import { ToastProvider } from "./components/ui/toast"
import Queue from "./_pages/Queue"
import { ToastViewport } from "@radix-ui/react-toast"
import { useEffect, useRef, useState } from "react"
import Solutions from "./_pages/Solutions"
import Monitor from "./_pages/Monitor"
import Setup from "./_pages/Setup"
import { QueryClient, QueryClientProvider } from "react-query"

declare global {
  interface Window {
    electronAPI: {
      //RANDOM GETTER/SETTERS
      updateContentDimensions: (dimensions: {
        width: number
        height: number
      }) => Promise<void>
      getScreenshots: () => Promise<Array<{ path: string; preview: string }>>

      //GLOBAL EVENTS
      //TODO: CHECK THAT PROCESSING NO SCREENSHOTS AND TAKE SCREENSHOTS ARE BOTH CONDITIONAL
      onUnauthorized: (callback: () => void) => () => void
      onScreenshotTaken: (
        callback: (data: { path: string; preview: string }) => void
      ) => () => void
      onProcessingNoScreenshots: (callback: () => void) => () => void
      onResetView: (callback: () => void) => () => void
      takeScreenshot: () => Promise<void>

      //INITIAL SOLUTION EVENTS
      deleteScreenshot: (
        path: string
      ) => Promise<{ success: boolean; error?: string }>
      onSolutionStart: (callback: () => void) => () => void
      onSolutionError: (callback: (error: string) => void) => () => void
      onSolutionSuccess: (callback: (data: any) => void) => () => void
      onProblemExtracted: (callback: (data: any) => void) => () => void

      onDebugSuccess: (callback: (data: any) => void) => () => void

      onDebugStart: (callback: () => void) => () => void
      onDebugError: (callback: (error: string) => void) => () => void

      // Audio Processing
      analyzeAudioFromBase64: (data: string, mimeType: string) => Promise<{ text: string; timestamp: number }>
      analyzeAudioFile: (path: string) => Promise<{ text: string; timestamp: number }>

      moveWindowLeft: () => Promise<void>
      moveWindowRight: () => Promise<void>
      quitApp: () => Promise<void>

      // === NEW MONITORING API METHODS ===
      submitStatus: (status: string) => Promise<{ success: boolean; error?: string }>
      forceStatusPrompt: () => Promise<{ success: boolean; error?: string }>
      getMonitoringStatus: () => Promise<{
        activity: boolean
        screenshots: { enabled: boolean; interval: number }
        notifications: { enabled: boolean; interval: number; showNotifications: boolean }
      } | null>
      startMonitoring: () => Promise<{ success: boolean; error?: string }>
      stopMonitoring: () => Promise<{ success: boolean; error?: string }>
      getTodaysActivity: () => Promise<{
        activity: any[]
        screenshots: Array<{ path: string; filename: string }>
        status: any[]
      } | null>
      generateDailyReport: (date?: string) => Promise<any>
      getAvailableReportDates: () => Promise<string[]>
      getActivitySummary: (startDate: string, endDate: string) => Promise<any>
      cleanupOldData: () => Promise<{ success: boolean; error?: string }>
      onStatusInput: (callback: () => void) => () => void

      // === PERMISSION MANAGEMENT API ===
      checkPermissions: () => Promise<{
        granted: boolean
        missing: string[]
        errors: string[]
      }>
      getPermissionStatus: () => Promise<{
        screenRecording: boolean
        accessibility: boolean
        fullDiskAccess: boolean
        foregroundWindow: boolean
        fileSystem: boolean
      } | null>
      requestPermissions: (missingPermissions: string[]) => Promise<boolean>
      isFirstRun: () => Promise<boolean>
      markSetupComplete: () => Promise<{ success: boolean; error?: string }>
      startMonitoringWithPermissions: () => Promise<{ success: boolean; error?: string }>
      logPermissionError: (message: string, error: any) => Promise<{ success: boolean; error?: string }>
    }
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      cacheTime: Infinity
    }
  }
})

const App: React.FC = () => {
  const [view, setView] = useState<"queue" | "solutions" | "debug" | "monitor" | "setup">("queue")
  const [isFirstRun, setIsFirstRun] = useState<boolean | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Effect for first-run detection and height monitoring
  useEffect(() => {
    // Check if this is the first run
    const checkFirstRun = async () => {
      try {
        const firstRun = await window.electronAPI.isFirstRun()
        setIsFirstRun(firstRun)
        if (firstRun) {
          setView("setup")
        }
      } catch (error) {
        console.error("Error checking first run:", error)
        setIsFirstRun(false)
      }
    }

    checkFirstRun()

    const cleanup = window.electronAPI.onResetView(() => {
      console.log("Received 'reset-view' message from main process.")
      queryClient.invalidateQueries(["screenshots"])
      queryClient.invalidateQueries(["problem_statement"])
      queryClient.invalidateQueries(["solution"])
      queryClient.invalidateQueries(["new_solution"])
      setView("queue")
    })

    return () => {
      cleanup()
    }
  }, [])

  useEffect(() => {
    if (!containerRef.current) return

    const updateHeight = () => {
      if (!containerRef.current) return
      const height = containerRef.current.scrollHeight
      const width = containerRef.current.scrollWidth
      window.electronAPI?.updateContentDimensions({ width, height })
    }

    const resizeObserver = new ResizeObserver(() => {
      updateHeight()
    })

    // Initial height update
    updateHeight()

    // Observe for changes
    resizeObserver.observe(containerRef.current)

    // Also update height when view changes
    const mutationObserver = new MutationObserver(() => {
      updateHeight()
    })

    mutationObserver.observe(containerRef.current, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    })

    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
    }
  }, [view]) // Re-run when view changes

  useEffect(() => {
    const cleanupFunctions = [
      window.electronAPI.onSolutionStart(() => {
        setView("solutions")
        console.log("starting processing")
      }),

      window.electronAPI.onUnauthorized(() => {
        queryClient.removeQueries(["screenshots"])
        queryClient.removeQueries(["solution"])
        queryClient.removeQueries(["problem_statement"])
        setView("queue")
        console.log("Unauthorized")
      }),
      // Update this reset handler
      window.electronAPI.onResetView(() => {
        console.log("Received 'reset-view' message from main process")

        queryClient.removeQueries(["screenshots"])
        queryClient.removeQueries(["solution"])
        queryClient.removeQueries(["problem_statement"])
        setView("queue")
        console.log("View reset to 'queue' via Command+R shortcut")
      }),
      window.electronAPI.onProblemExtracted((data: any) => {
        if (view === "queue") {
          console.log("Problem extracted successfully")
          queryClient.invalidateQueries(["problem_statement"])
          queryClient.setQueryData(["problem_statement"], data)
        }
      })
    ]
    return () => cleanupFunctions.forEach((cleanup) => cleanup())
  }, [])

  const handleSetupComplete = () => {
    setIsFirstRun(false)
    setView("queue")
  }

  // Don't render anything until we know if it's first run
  if (isFirstRun === null) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-white text-lg">Loading...</div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="min-h-0">
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          {view === "setup" ? (
            <Setup onSetupComplete={handleSetupComplete} />
          ) : view === "queue" ? (
            <Queue setView={setView} />
          ) : view === "solutions" ? (
            <Solutions setView={setView} />
          ) : view === "monitor" ? (
            <Monitor setView={setView} />
          ) : (
            <></>
          )}
          <ToastViewport />
        </ToastProvider>
      </QueryClientProvider>
    </div>
  )
}

export default App
