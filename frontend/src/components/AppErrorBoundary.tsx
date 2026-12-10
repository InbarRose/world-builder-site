import React from 'react'
import { Bug, Download, ExternalLink } from 'lucide-react'
import {
  buildGitHubIssueUrl,
  downloadDebugBundle,
  pushDiagnosticLog,
} from '../engine/diagnosticLogEngine'
import { getActiveWorld } from '../engine/storageService'
import { formatShortBuildBadge } from '../engine/versionManifest'

interface AppErrorBoundaryState {
  hasError: boolean
  errorMessage: string
  errorStack: string
  componentStack: string
  downloadedBundle: boolean
}

/**
 * Phase 60 + Phase 69 (ADR-064 / ADR-072): Top-level React Error Boundary preventing
 * white-screen crashes, recording crash diagnostics, and offering 1-click GitHub
 * Crash Reporting + Debug Bundle (.json) export alongside safe reload recovery.
 */
export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = {
      hasError: false,
      errorMessage: '',
      errorStack: '',
      componentStack: '',
      downloadedBundle: false,
    }
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected application error.',
      errorStack: error?.stack?.slice(0, 800) || '',
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const stackSnippet = (info.componentStack || '').trim().slice(0, 600)
    this.setState({ componentStack: stackSnippet })
    pushDiagnosticLog(
      'uncaught',
      `[AppErrorBoundary] ${error?.name || 'Error'}: ${error?.message || 'Unknown crash'}`
    )
    console.error('[AppErrorBoundary] Uncaught render error:', error, info.componentStack)
  }

  private getSafeActiveWorld() {
    try {
      return getActiveWorld()
    } catch {
      return null
    }
  }

  private buildCrashReportUrl(): string {
    const activeWorld = this.getSafeActiveWorld()
    const descParts = [
      'The application hit an uncaught render error (`AppErrorBoundary`).',
      '',
      '### Crash Error',
      '```text',
      this.state.errorMessage || 'Unknown render error',
      ...(this.state.errorStack ? ['', this.state.errorStack] : []),
      '```',
    ]
    if (this.state.componentStack) {
      descParts.push('', '### React Component Stack', '```text', this.state.componentStack, '```')
    }
    return buildGitHubIssueUrl({
      kind: 'bug',
      title: `Crash: ${(this.state.errorMessage || 'Unexpected render error').slice(0, 80)}`,
      description: descParts.join('\n'),
      world: activeWorld,
      includeDiagnostics: true,
      includeWorldSummary: true,
    })
  }

  private handleDownloadCrashBundle = () => {
    downloadDebugBundle(this.getSafeActiveWorld(), 'crash-report')
    this.setState({ downloadedBundle: true })
  }

  render() {
    if (this.state.hasError) {
      const crashIssueUrl = this.buildCrashReportUrl()
      return (
        <div
          role="alert"
          data-testid="app-error-boundary-screen"
          className="min-h-screen flex items-center justify-center bg-background text-foreground p-6"
        >
          <div className="max-w-lg w-full rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <h1 className="text-lg font-bold text-destructive">
                World Builder Studio encountered an error
              </h1>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border shrink-0">
                {formatShortBuildBadge()}
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Your saved realms remain safe in browser storage. You can report this crash in one
              click with version &amp; diagnostic details attached, or reload immediately.
            </p>
            {this.state.errorMessage && (
              <pre className="text-[11px] font-mono bg-muted p-2.5 rounded-lg overflow-x-auto text-muted-foreground max-h-40">
                {this.state.errorMessage}
              </pre>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={crashIssueUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="crash-report-github-link"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
              >
                <Bug className="h-3.5 w-3.5" />
                <span>Report Crash on GitHub</span>
                <ExternalLink className="h-3 w-3 opacity-80" />
              </a>
              <button
                type="button"
                data-testid="crash-download-bundle-btn"
                onClick={this.handleDownloadCrashBundle}
                className="btn-outline px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {this.state.downloadedBundle
                    ? 'Bundle Downloaded (Drag onto Issue)'
                    : 'Download Debug Bundle (.json)'}
                </span>
              </button>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-border/60">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="btn-primary px-4 py-2 text-xs font-semibold"
              >
                Reload Studio
              </button>
              <button
                type="button"
                onClick={() =>
                  this.setState({
                    hasError: false,
                    errorMessage: '',
                    errorStack: '',
                    componentStack: '',
                    downloadedBundle: false,
                  })
                }
                className="btn-outline px-4 py-2 text-xs font-semibold"
              >
                Try Recovering View
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
