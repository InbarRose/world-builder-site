import { describe, it, expect, beforeEach } from 'vitest'
import {
  GITHUB_REPO_URL,
  MAX_DIAGNOSTIC_LOGS,
  buildDebugBundleJson,
  buildDiagnosticMarkdown,
  buildGitHubIssueUrl,
  clearDiagnosticLogs,
  getDiagnosticLogs,
  pushDiagnosticLog,
} from '../engine/diagnosticLogEngine'
import { createNewWorld } from '../engine/storageService'

describe('diagnosticLogEngine (Phase 68 · ADR-071)', () => {
  beforeEach(() => {
    clearDiagnosticLogs()
  })

  it('caps the rolling diagnostic ring buffer at MAX_DIAGNOSTIC_LOGS', () => {
    for (let i = 0; i < MAX_DIAGNOSTIC_LOGS + 15; i++) {
      pushDiagnosticLog('warn', `Test warning #${i}`)
    }
    const logs = getDiagnosticLogs()
    expect(logs.length).toBe(MAX_DIAGNOSTIC_LOGS)
    expect(logs[0].message).toBe('Test warning #15')
    expect(logs[logs.length - 1].message).toBe(`Test warning #${MAX_DIAGNOSTIC_LOGS + 14}`)
  })

  it('builds structured diagnostic markdown including active realm summary and recent logs', () => {
    const world = createNewWorld('Aethelgard Diagnostics')
    pushDiagnosticLog('error', 'Simulated render error')

    const md = buildDiagnosticMarkdown({
      world,
      includeWorldSummary: true,
      maxLogs: 10,
    })

    expect(md).toContain('### Environment Diagnostics')
    expect(md).toContain('### Active Realm State Summary')
    expect(md).toContain('Aethelgard Diagnostics')
    expect(md).toContain(`${world.map.width}x${world.map.height}`)
    expect(md).toContain('### Recent App Logs')
    expect(md).toContain('Simulated render error')
  })

  it('builds pre-filled GitHub Bug Report and Feature Suggestion URLs within safe URL limits', () => {
    const world = createNewWorld('URL Test Realm')
    pushDiagnosticLog('error', 'Canvas hit-test mismatch')

    const bugUrl = buildGitHubIssueUrl({
      kind: 'bug',
      title: 'River badge misaligned',
      description: 'Clicking the river badge near (2,2) selected plains instead.',
      world,
      includeDiagnostics: true,
      includeWorldSummary: true,
    })

    expect(bugUrl.startsWith(`${GITHUB_REPO_URL}/issues/new?`)).toBe(true)
    const parsedBug = new URL(bugUrl)
    expect(parsedBug.searchParams.get('template')).toBe('bug_report.md')
    expect(parsedBug.searchParams.get('labels')).toBe('bug,from-app')
    expect(parsedBug.searchParams.get('title')).toBe('[Bug]: River badge misaligned')
    const bugBody = parsedBug.searchParams.get('body') ?? ''
    expect(bugBody).toContain('Clicking the river badge near (2,2)')
    expect(bugBody).toContain('URL Test Realm')
    expect(bugBody).toContain('Canvas hit-test mismatch')
    expect(bugUrl.length).toBeLessThan(8000)

    const featureUrl = buildGitHubIssueUrl({
      kind: 'feature',
      title: 'Add volcanic island presets',
      description: 'More tropical archipelago tropes for Age I.',
      world,
      includeDiagnostics: false,
      includeWorldSummary: false,
    })
    const parsedFeature = new URL(featureUrl)
    expect(parsedFeature.searchParams.get('template')).toBe('feature_request.md')
    expect(parsedFeature.searchParams.get('labels')).toBe('enhancement,from-app')
    expect(parsedFeature.searchParams.get('title')).toBe('[Suggestion]: Add volcanic island presets')
    expect(parsedFeature.searchParams.get('body') ?? '').not.toContain('URL Test Realm')
  })

  it('exports a compact portable debug bundle JSON with stripped snapshots and full diagnostic logs', () => {
    const world = createNewWorld('Bundle Export Realm')
    world.snapshots = [
      {
        moveId: 1,
        currentStage: 'genesis',
        currentPlayerIndex: 0,
        map: world.map,
        entities: [],
      },
    ]
    pushDiagnosticLog('warn', 'Low storage warning')

    const raw = buildDebugBundleJson(world)
    const parsed = JSON.parse(raw) as {
      schema: string
      diagnosticLogs: Array<{ message: string }>
      world: { name: string; snapshots: unknown[] } | null
    }

    expect(parsed.schema).toBe('world-builder-debug-bundle-v1')
    expect(parsed.diagnosticLogs.length).toBe(1)
    expect(parsed.diagnosticLogs[0].message).toBe('Low storage warning')
    expect(parsed.world?.name).toBe('Bundle Export Realm')
    expect(parsed.world?.snapshots).toEqual([])
  })
})
