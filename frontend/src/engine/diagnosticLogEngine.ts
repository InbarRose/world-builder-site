/**
 * diagnosticLogEngine.ts
 *
 * Phase 68 (ADR-071): Lightweight in-app diagnostic ring buffer, GitHub Issue
 * URL builder (pre-filled with structured environment + world state + recent logs),
 * and portable Debug Bundle (.json) exporter for 1-click drag-and-drop attachment.
 */

import { serializeWorldForExport } from './storageService'
import { WorldState } from './types'
import {
  formatVersionManifestMarkdown,
  getSystemVersionManifest,
} from './versionManifest'

export const GITHUB_REPO_URL = 'https://github.com/InbarRose/world-builder-site'
export const MAX_DIAGNOSTIC_LOGS = 40
const MAX_GITHUB_BODY_CHARS = 5200

export interface DiagnosticLogEntry {
  timestamp: string
  level: 'error' | 'warn' | 'uncaught'
  message: string
}

export interface DiagnosticEnvironment {
  url: string
  viewport: string
  userAgent: string
  timestamp: string
}

const logBuffer: DiagnosticLogEntry[] = []
type DiagnosticErrorListener = (entry: DiagnosticLogEntry) => void
const uncaughtErrorListeners = new Set<DiagnosticErrorListener>()
let listenersInstalled = false

export function subscribeDiagnosticErrors(listener: DiagnosticErrorListener): () => void {
  uncaughtErrorListeners.add(listener)
  return () => {
    uncaughtErrorListeners.delete(listener)
  }
}

function formatArg(arg: unknown): string {
  if (arg instanceof Error) {
    return `${arg.name}: ${arg.message}`
  }
  if (typeof arg === 'string') return arg
  try {
    return JSON.stringify(arg)
  } catch {
    return String(arg)
  }
}

export function pushDiagnosticLog(
  level: DiagnosticLogEntry['level'],
  message: string
): void {
  const clean = message.trim().slice(0, 400)
  if (!clean) return
  const entry: DiagnosticLogEntry = {
    timestamp: new Date().toISOString(),
    level,
    message: clean,
  }
  logBuffer.push(entry)
  if (logBuffer.length > MAX_DIAGNOSTIC_LOGS) {
    logBuffer.splice(0, logBuffer.length - MAX_DIAGNOSTIC_LOGS)
  }
  if (level === 'uncaught') {
    for (const listener of uncaughtErrorListeners) {
      try {
        listener(entry)
      } catch {
        // Never allow toast/listener failures to cascade
      }
    }
  }
}

export function getDiagnosticLogs(): DiagnosticLogEntry[] {
  return [...logBuffer]
}

export function clearDiagnosticLogs(): void {
  logBuffer.length = 0
}

/**
 * Installs idempotent global error & console listeners so recent warnings/errors
 * are captured automatically for in-game bug reports.
 */
export function installGlobalDiagnosticListeners(): void {
  if (listenersInstalled || typeof window === 'undefined') return
  listenersInstalled = true

  const origError = console.error.bind(console)
  const origWarn = console.warn.bind(console)

  console.error = (...args: unknown[]) => {
    pushDiagnosticLog('error', args.map(formatArg).join(' '))
    origError(...args)
  }

  console.warn = (...args: unknown[]) => {
    pushDiagnosticLog('warn', args.map(formatArg).join(' '))
    origWarn(...args)
  }

  window.addEventListener('error', (event) => {
    pushDiagnosticLog(
      'uncaught',
      `${event.message || 'Uncaught error'} (${event.filename || 'unknown'}:${event.lineno || 0})`
    )
  })

  window.addEventListener('unhandledrejection', (event) => {
    pushDiagnosticLog('uncaught', `UnhandledRejection: ${formatArg(event.reason)}`)
  })
}

export function collectEnvironmentInfo(): DiagnosticEnvironment {
  if (typeof window === 'undefined') {
    return {
      url: 'headless',
      viewport: 'unknown',
      userAgent: 'node',
      timestamp: new Date().toISOString(),
    }
  }
  return {
    url: `${window.location.pathname}${window.location.search}`,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    userAgent: navigator.userAgent || 'unknown',
    timestamp: new Date().toISOString(),
  }
}

export function buildDiagnosticMarkdown(options: {
  world?: WorldState | null
  includeWorldSummary?: boolean
  maxLogs?: number
}): string {
  const env = collectEnvironmentInfo()
  const logs = getDiagnosticLogs().slice(-(options.maxLogs ?? 12))
  const lines: string[] = [
    formatVersionManifestMarkdown(),
    '',
    '### Environment Diagnostics',
    `- **Route:** \`${env.url}\``,
    `- **Viewport:** \`${env.viewport}\``,
    `- **Timestamp:** \`${env.timestamp}\``,
    `- **User Agent:** \`${env.userAgent.slice(0, 140)}\``,
  ]

  if (options.includeWorldSummary && options.world) {
    const w = options.world
    const recentTurns = w.drawHistory.slice(-5).map(
      (r) => `  - Turn #${r.moveId} (${r.stage || w.currentStage}): \`${r.card.value}${r.card.suit}\` — ${r.actionTitle || r.power || 'Event'}`
    )
    lines.push(
      '',
      '### Active Realm State Summary',
      `- **Realm:** ${w.name} (\`seed: ${w.generationSettings?.seed || 'custom'}\`, preset: \`${w.generationSettings?.geographyPreset || 'continent'}\`)`,
      `- **Stage & Progress:** \`${w.currentStage}\` · **Turns:** \`${w.drawHistory.length}\` · **Map:** \`${w.map.width}x${w.map.height}\` · **Codex Entities:** \`${w.entities.length}\``,
      ...(recentTurns.length > 0 ? ['- **Recent Turns:**', ...recentTurns] : [])
    )
  }

  lines.push('', `### Recent App Logs (${logs.length} captured)`)
  if (logs.length === 0) {
    lines.push('_No console warnings or uncaught errors captured in this session._')
  } else {
    lines.push('```text')
    for (const entry of logs) {
      lines.push(`[${entry.timestamp.slice(11, 19)}] [${entry.level.toUpperCase()}] ${entry.message}`)
    }
    lines.push('```')
  }

  return lines.join('\n')
}

export function buildGitHubIssueUrl(options: {
  kind: 'bug' | 'feature'
  title?: string
  description?: string
  world?: WorldState | null
  includeDiagnostics?: boolean
  includeWorldSummary?: boolean
}): string {
  const isBug = options.kind === 'bug'
  const template = isBug ? 'bug_report.md' : 'feature_request.md'
  const labels = isBug ? 'bug,from-app' : 'enhancement,from-app'
  const prefix = isBug ? '[Bug]: ' : '[Suggestion]: '
  const cleanTitle = options.title?.trim()
    ? options.title.trim().startsWith('[')
      ? options.title.trim()
      : `${prefix}${options.title.trim()}`
    : prefix

  const bodyParts: string[] = []
  if (isBug) {
    bodyParts.push('## What happened?')
    bodyParts.push(options.description?.trim() || '_Describe what happened here..._')
    bodyParts.push('', '## Steps to Reproduce', '1. ', '2. ', '3. ')
    if (options.includeDiagnostics !== false) {
      bodyParts.push(
        '',
        buildDiagnosticMarkdown({
          world: options.world,
          includeWorldSummary: options.includeWorldSummary !== false,
          maxLogs: 12,
        })
      )
      bodyParts.push(
        '',
        '> **Optional:** Drag & drop your downloaded `*-debug-bundle.json` file here to attach your exact `.world.json` state.'
      )
    }
  } else {
    bodyParts.push('## Summary of Suggestion')
    bodyParts.push(options.description?.trim() || '_Describe your feature or trope idea here..._')
    bodyParts.push('', '## How would this improve world building?', '')
    if (options.includeDiagnostics && options.world) {
      bodyParts.push(
        '',
        buildDiagnosticMarkdown({
          world: options.world,
          includeWorldSummary: Boolean(options.includeWorldSummary),
          maxLogs: 0,
        })
      )
    }
  }

  const fullBody = bodyParts.join('\n').slice(0, MAX_GITHUB_BODY_CHARS)
  const params = new URLSearchParams({
    template,
    labels,
    title: cleanTitle,
    body: fullBody,
  })
  return `${GITHUB_REPO_URL}/issues/new?${params.toString()}`
}

/**
 * Builds a compact, portable JSON debug bundle containing environment info,
 * full diagnostic log buffer, and the compact exported WorldState (without
 * redundant per-turn full-map snapshots).
 */
export function buildDebugBundleJson(world?: WorldState | null): string {
  const bundle = {
    schema: 'world-builder-debug-bundle-v1',
    exportedAt: new Date().toISOString(),
    versions: getSystemVersionManifest(),
    environment: collectEnvironmentInfo(),
    diagnosticLogs: getDiagnosticLogs(),
    world: world ? JSON.parse(serializeWorldForExport(world, false)) : null,
  }
  return JSON.stringify(bundle, null, 2)
}

export function downloadDebugBundle(
  world?: WorldState | null,
  filenamePrefix?: string
): void {
  const json = buildDebugBundleJson(world)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const slug = (filenamePrefix || world?.name || 'world-builder')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const a = document.createElement('a')
  a.href = url
  a.download = `${slug || 'world-builder'}-debug-bundle.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
