import { useEffect, useState } from 'react'
import { Bug, Check, Copy, Download, ExternalLink, Lightbulb, X } from 'lucide-react'
import {
  GITHUB_REPO_URL,
  buildDiagnosticMarkdown,
  buildGitHubIssueUrl,
  downloadDebugBundle,
  getDiagnosticLogs,
} from '../engine/diagnosticLogEngine'
import { formatShortBuildBadge } from '../engine/versionManifest'
import { WorldState } from '../engine/types'

interface FeedbackIssueModalProps {
  isOpen: boolean
  world?: WorldState | null
  initialKind?: 'bug' | 'feature'
  initialTitle?: string
  initialDescription?: string
  onClose: () => void
}

/**
 * Phase 68–69 (ADR-071 / ADR-072): Simple, 1-click GitHub Issue, Feature Suggestion &
 * In-Game Bug Diagnostics modal with system/subsystem versions and portable Debug Bundle export.
 */
export function FeedbackIssueModal({
  isOpen,
  world,
  initialKind = 'bug',
  initialTitle = '',
  initialDescription = '',
  onClose,
}: FeedbackIssueModalProps) {
  const [kind, setKind] = useState<'bug' | 'feature'>(initialKind)
  const [title, setTitle] = useState(initialTitle)
  const [description, setDescription] = useState(initialDescription)
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true)
  const [includeWorldSummary, setIncludeWorldSummary] = useState(true)
  const [showPreview, setShowPreview] = useState(false)
  const [copied, setCopied] = useState(false)
  const [downloadedBundle, setDownloadedBundle] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setKind(initialKind)
      if (initialTitle) setTitle(initialTitle)
      if (initialDescription) setDescription(initialDescription)
    }
  }, [isOpen, initialKind, initialTitle, initialDescription])

  if (!isOpen) return null

  const logCount = getDiagnosticLogs().length
  const diagnosticPreview = buildDiagnosticMarkdown({
    world,
    includeWorldSummary,
    maxLogs: 12,
  })

  const issueUrl = buildGitHubIssueUrl({
    kind,
    title,
    description,
    world,
    includeDiagnostics,
    includeWorldSummary,
  })

  const handleCopyDiagnostics = async () => {
    try {
      await navigator.clipboard.writeText(diagnosticPreview)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard fallback ignored safely
    }
  }

  const handleDownloadDebugBundle = () => {
    downloadDebugBundle(includeWorldSummary ? world : null)
    setDownloadedBundle(true)
    setTimeout(() => setDownloadedBundle(false), 4000)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Feedback, Suggestions and Bug Reports"
      data-testid="feedback-issue-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl p-5 text-card-foreground space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-border/70">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-primary/10 text-primary">
              {kind === 'bug' ? <Bug className="h-4 w-4" /> : <Lightbulb className="h-4 w-4" />}
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight flex items-center gap-2">
                <span>GitHub Feedback &amp; Issues</span>
                <span
                  data-testid="feedback-build-version-badge"
                  className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border"
                >
                  {formatShortBuildBadge()}
                </span>
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Report a bug with diagnostics, suggest a feature, or browse GitHub
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Feedback Dialog"
            className="p-1 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 bg-muted/50 p-1 rounded-xl border border-border text-xs font-semibold">
          <button
            type="button"
            data-testid="feedback-tab-bug"
            onClick={() => setKind('bug')}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              kind === 'bug'
                ? 'bg-destructive text-destructive-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Bug className="h-3.5 w-3.5" />
            <span>Report a Bug</span>
          </button>
          <button
            type="button"
            data-testid="feedback-tab-feature"
            onClick={() => setKind('feature')}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              kind === 'feature'
                ? 'bg-primary text-primary-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Suggest Feature / Trope</span>
          </button>
        </div>

        {/* Optional Quick Fields */}
        <div className="space-y-2.5 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Short Title (Optional — editable on GitHub)
            </label>
            <input
              type="text"
              data-testid="feedback-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === 'bug'
                  ? 'e.g., River badge not highlighting in Hex mode'
                  : 'e.g., Add Floating Sky-Islands trope preset'
              }
              className="input w-full h-8 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
              Details (Optional)
            </label>
            <textarea
              data-testid="feedback-description-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder={
                kind === 'bug'
                  ? 'What happened and what did you expect?'
                  : 'Describe your idea or how it improves world building...'
              }
              className="input w-full text-xs resize-y"
            />
          </div>
        </div>

        {/* Diagnostics & Debug Bundle Options */}
        <div className="rounded-xl border border-border/80 bg-muted/30 p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={includeDiagnostics}
                onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                className="rounded border-border"
              />
              <span>Attach browser diagnostics &amp; recent logs ({logCount})</span>
            </label>
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="text-[11px] text-primary hover:underline font-medium"
            >
              {showPreview ? 'Hide Preview' : 'Preview'}
            </button>
          </div>

          {includeDiagnostics && world && (
            <label className="flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer pl-5">
              <input
                type="checkbox"
                checked={includeWorldSummary}
                onChange={(e) => setIncludeWorldSummary(e.target.checked)}
                className="rounded border-border"
              />
              <span>
                Include active realm summary (<strong>{world.name}</strong> · Turn #{world.drawHistory.length})
              </span>
            </label>
          )}

          {showPreview && (
            <pre className="text-[10px] font-mono bg-background border border-border rounded-lg p-2 max-h-36 overflow-auto whitespace-pre-wrap text-muted-foreground">
              {diagnosticPreview}
            </pre>
          )}

          {/* Debug Bundle Download + Copy Diagnostics */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              data-testid="download-debug-bundle-btn"
              onClick={handleDownloadDebugBundle}
              className="btn-outline px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1.5"
              title="Downloads a compact JSON file with your world state + full logs to drag & drop onto GitHub"
            >
              {downloadedBundle ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Download className="h-3.5 w-3.5 text-primary" />
              )}
              <span>{downloadedBundle ? 'Bundle Saved — Drag onto GitHub!' : 'Download Debug Bundle (.json)'}</span>
            </button>
            <button
              type="button"
              data-testid="copy-diagnostics-btn"
              onClick={handleCopyDiagnostics}
              className="btn-outline px-2.5 py-1.5 text-[11px] font-medium flex items-center gap-1.5"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'Copied!' : 'Copy Diagnostics'}</span>
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground leading-relaxed">
            GitHub URLs auto-fill your template, logs, and realm summary. To include your full map &amp;
            chronicle file, click <strong>Download Debug Bundle</strong> and drag-and-drop it into the
            GitHub issue box.
          </p>
        </div>

        {/* Primary Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 text-[11px]">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-primary flex items-center gap-1 font-medium"
            >
              <ExternalLink className="h-3 w-3" />
              <span>GitHub Repo</span>
            </a>
            <span className="text-muted-foreground/40">·</span>
            <a
              href={`${GITHUB_REPO_URL}/issues`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-primary flex items-center gap-1 font-medium"
            >
              <span>Browse Issues</span>
            </a>
          </div>

          <a
            href={issueUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="open-github-issue-link"
            className="btn-primary px-4 py-2 text-xs font-bold flex items-center gap-1.5 shadow-sm"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{kind === 'bug' ? 'Open Pre-Filled Bug Report' : 'Open Feature Suggestion'}</span>
          </a>
        </div>
      </div>
    </div>
  )
}
