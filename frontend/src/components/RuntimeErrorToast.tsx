import { useEffect, useState } from 'react'
import { AlertTriangle, Bug, X } from 'lucide-react'
import {
  DiagnosticLogEntry,
  subscribeDiagnosticErrors,
} from '../engine/diagnosticLogEngine'
import { getActiveWorld } from '../engine/storageService'
import { FeedbackIssueModal } from './FeedbackIssueModal'

/**
 * Phase 69 (ADR-072): Non-intrusive runtime error alert toast.
 * Whenever an uncaught JS error or unhandled promise rejection fires during playtesting,
 * surfaces a dismissible banner with a 1-click "Report Bug" button pre-filled with the error.
 */
export function RuntimeErrorToast() {
  const [recentError, setRecentError] = useState<DiagnosticLogEntry | null>(null)
  const [showReportModal, setShowReportModal] = useState(false)

  useEffect(() => {
    return subscribeDiagnosticErrors((entry) => {
      setRecentError(entry)
    })
  }, [])

  const activeWorld = showReportModal ? (() => {
    try {
      return getActiveWorld()
    } catch {
      return null
    }
  })() : null

  return (
    <>
      {recentError && !showReportModal && (
        <div
          role="alert"
          data-testid="runtime-error-toast"
          className="fixed bottom-4 right-4 z-[60] max-w-sm rounded-xl border border-rose-500/40 bg-card/95 backdrop-blur shadow-2xl p-3.5 text-card-foreground space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="text-xs font-bold">Unexpected error caught</span>
            </div>
            <button
              type="button"
              onClick={() => setRecentError(null)}
              aria-label="Dismiss error alert"
              className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-[11px] font-mono text-muted-foreground bg-muted/60 rounded-lg px-2 py-1.5 line-clamp-2 break-words">
            {recentError.message}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setRecentError(null)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-muted-foreground hover:bg-muted"
            >
              Dismiss
            </button>
            <button
              type="button"
              data-testid="runtime-error-report-btn"
              onClick={() => setShowReportModal(true)}
              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Bug className="h-3 w-3" />
              <span>Report Bug</span>
            </button>
          </div>
        </div>
      )}

      <FeedbackIssueModal
        isOpen={showReportModal}
        world={activeWorld}
        initialKind="bug"
        initialTitle={
          recentError ? `Runtime error: ${recentError.message.slice(0, 72)}` : ''
        }
        initialDescription={
          recentError
            ? `Caught runtime error while using the app:\n\n\`\`\`text\n${recentError.message}\n\`\`\`\n\nWhat I was doing right before this happened:`
            : ''
        }
        onClose={() => {
          setShowReportModal(false)
          setRecentError(null)
        }}
      />
    </>
  )
}
