import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

function readAppVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
      version?: string
    }
    return pkg.version || '0.1.0'
  } catch {
    return '0.1.0'
  }
}

function readGitValue(cmd: string, fallback: string): string {
  try {
    return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || fallback
  } catch {
    return fallback
  }
}

const APP_VERSION = readAppVersion()
const GIT_COMMIT = process.env.GITHUB_SHA?.slice(0, 7) || readGitValue('git rev-parse --short HEAD', 'local')
const GIT_BRANCH = process.env.GITHUB_REF_NAME || readGitValue('git rev-parse --abbrev-ref HEAD', 'local')
const BUILD_TIMESTAMP = new Date().toISOString()

// https://vitejs.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __GIT_COMMIT__: JSON.stringify(GIT_COMMIT),
    __GIT_BRANCH__: JSON.stringify(GIT_BRANCH),
    __BUILD_TIMESTAMP__: JSON.stringify(BUILD_TIMESTAMP),
  },
  server: {
    port: 3000,
    host: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('lucide-react')) return 'vendor-icons'
            if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) {
              return 'vendor-react'
            }
            return 'vendor-misc'
          }
          if (id.includes('/src/data/catalog/')) return 'catalog-data'
          if (id.includes('/src/engine/')) return 'engine-core'
          if (id.includes('/src/components/MapCanvas.tsx')) return 'studio-map-canvas'
          if (id.includes('/src/components/EntityRegistry.tsx') || id.includes('/src/components/TimelinePanel.tsx')) {
            return 'studio-codex-chronicle'
          }
          if (id.includes('/src/components/') && id.includes('Modal.tsx')) {
            return 'studio-modals'
          }
        },
      },
    },
  },
})
