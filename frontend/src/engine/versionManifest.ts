/**
 * versionManifest.ts
 *
 * Phase 69 (ADR-072): Central build & per-subsystem version manifest attached
 * to every in-app bug report, crash screen, and exported Debug Bundle (.json)
 * so playtesters and contributors always report exact build + subsystem versions.
 */

import { CURRENT_SCHEMA_VERSION } from './types'

export interface SubsystemVersions {
  playStudio: string
  mapEngine: string
  deckEngine: string
  worldSchema: number
  catalogTaxonomy: string
  storageVault: string
  twoPagerEngine: string
  diagnostics: string
}

export interface SystemVersionManifest {
  appVersion: string
  gitCommit: string
  gitBranch: string
  buildTimestamp: string
  subsystems: SubsystemVersions
}

function safeDefineString(getter: () => string | undefined, fallback: string): string {
  try {
    const val = getter()
    return typeof val === 'string' && val.trim() ? val : fallback
  } catch {
    return fallback
  }
}

export function getSystemVersionManifest(): SystemVersionManifest {
  return {
    appVersion: safeDefineString(() => __APP_VERSION__, '0.1.0-dev'),
    gitCommit: safeDefineString(() => __GIT_COMMIT__, 'dev'),
    gitBranch: safeDefineString(() => __GIT_BRANCH__, 'local'),
    buildTimestamp: safeDefineString(() => __BUILD_TIMESTAMP__, 'dev-runtime'),
    subsystems: {
      playStudio: '2.1.0',
      mapEngine: '2.4.0',
      deckEngine: '1.6.0',
      worldSchema: CURRENT_SCHEMA_VERSION,
      catalogTaxonomy: '2.0.0',
      storageVault: '2.1.0',
      twoPagerEngine: '1.3.0',
      diagnostics: '1.1.0',
    },
  }
}

export function formatShortBuildBadge(manifest: SystemVersionManifest = getSystemVersionManifest()): string {
  return `v${manifest.appVersion} (${manifest.gitCommit})`
}

export function formatVersionManifestMarkdown(
  manifest: SystemVersionManifest = getSystemVersionManifest()
): string {
  const s = manifest.subsystems
  return [
    '### System & Subsystem Versions',
    `- **Build:** \`v${manifest.appVersion}\` · **Commit:** \`${manifest.gitCommit}\` (\`${manifest.gitBranch}\`) · **Built:** \`${manifest.buildTimestamp}\``,
    `- **Subsystems:** Play Studio \`${s.playStudio}\` · Map Engine \`${s.mapEngine}\` · Deck Engine \`${s.deckEngine}\` · World Schema \`v${s.worldSchema}\` · Catalog \`${s.catalogTaxonomy}\` · Storage/Vault \`${s.storageVault}\` · 2-Pager \`${s.twoPagerEngine}\` · Diagnostics \`${s.diagnostics}\``,
  ].join('\n')
}
