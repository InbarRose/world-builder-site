#!/usr/bin/env node
/**
 * scripts/fetch-github-issues.mjs
 *
 * Phase 69 (ADR-072): Fetches open GitHub issues (including comments, attached
 * screenshots, and uploaded JSON debug bundles) into `local-triage/issues/`
 * so maintainers and agents can inspect screenshots and reproduce bugs locally.
 *
 * Usage:
 *   node scripts/fetch-github-issues.mjs                 # all open issues
 *   node scripts/fetch-github-issues.mjs --issue 12      # single issue #12
 *   node scripts/fetch-github-issues.mjs --label bug     # filter by label
 *   node scripts/fetch-github-issues.mjs --state all     # open + closed
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const REPO = 'InbarRose/world-builder-site'
const OUT_ROOT = resolve(process.cwd(), 'local-triage', 'issues')

function parseArgs(argv) {
  const opts = { issue: null, label: null, state: 'open', limit: 30 }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--issue' && argv[i + 1]) opts.issue = Number(argv[++i])
    else if (arg === '--label' && argv[i + 1]) opts.label = argv[++i]
    else if (arg === '--state' && argv[i + 1]) opts.state = argv[++i]
    else if (arg === '--limit' && argv[i + 1]) opts.limit = Number(argv[++i])
  }
  return opts
}

function runGhJson(args) {
  const stdout = execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  return JSON.parse(stdout)
}

function getGhToken() {
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}

function extractAttachmentUrls(text) {
  if (!text) return []
  const urls = new Set()

  // Markdown images/links: ![alt](url) or [name](url)
  const mdRegex = /!?\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g
  let m
  while ((m = mdRegex.exec(text)) !== null) {
    urls.add(m[1])
  }

  // HTML <img src="..."> or <a href="...">
  const htmlRegex = /(?:src|href)=["'](https?:\/\/[^"']+)["']/gi
  while ((m = htmlRegex.exec(text)) !== null) {
    urls.add(m[1])
  }

  return [...urls].filter((u) => {
    const lower = u.toLowerCase()
    return (
      lower.includes('github.com/user-attachments/') ||
      lower.includes('user-images.githubusercontent.com/') ||
      /\.(png|jpe?g|gif|webp|svg|json|txt|log)(\?|$)/i.test(lower)
    )
  })
}

function guessExtension(url, contentType) {
  const pathMatch = url.split('?')[0].match(/\.([a-z0-9]{2,5})$/i)
  if (pathMatch) return `.${pathMatch[1].toLowerCase()}`
  const ct = (contentType || '').toLowerCase()
  if (ct.includes('png')) return '.png'
  if (ct.includes('jpeg') || ct.includes('jpg')) return '.jpg'
  if (ct.includes('webp')) return '.webp'
  if (ct.includes('gif')) return '.gif'
  if (ct.includes('svg')) return '.svg'
  if (ct.includes('json')) return '.json'
  if (ct.includes('text')) return '.txt'
  return '.bin'
}

async function downloadAttachment(url, destDir, index, token) {
  const headers = { 'User-Agent': 'world-builder-issue-triage' }
  if (token && url.includes('github.com')) {
    headers.Authorization = `Bearer ${token}`
  }
  const res = await fetch(url, { headers, redirect: 'follow' })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading ${url}`)
  }
  const buf = Buffer.from(await res.arrayBuffer())
  const ext = guessExtension(url, res.headers.get('content-type'))
  const filename = `attachment-${String(index + 1).padStart(2, '0')}${ext}`
  const fullPath = join(destDir, filename)
  writeFileSync(fullPath, buf)
  return { filename, fullPath, bytes: buf.length, url }
}

async function fetchIssues() {
  const opts = parseArgs(process.argv.slice(2))
  const token = getGhToken()
  mkdirSync(OUT_ROOT, { recursive: true })

  let issues = []
  if (opts.issue) {
    const single = runGhJson([
      'issue',
      'view',
      String(opts.issue),
      '--repo',
      REPO,
      '--json',
      'number,title,state,url,author,createdAt,updatedAt,labels,body,comments',
    ])
    issues = [single]
  } else {
    const args = [
      'issue',
      'list',
      '--repo',
      REPO,
      '--state',
      opts.state,
      '--limit',
      String(opts.limit),
      '--json',
      'number,title,state,url,author,createdAt,updatedAt,labels,body,comments',
    ]
    if (opts.label) {
      args.push('--label', opts.label)
    }
    issues = runGhJson(args)
  }

  if (issues.length === 0) {
    console.log(`No matching issues found in ${REPO} (state=${opts.state}).`)
    return
  }

  console.log(`Fetched ${issues.length} issue(s) from ${REPO} into ${OUT_ROOT}:`)

  for (const issue of issues) {
    const issueDir = join(OUT_ROOT, `issue-${issue.number}`)
    const attachDir = join(issueDir, 'attachments')
    mkdirSync(issueDir, { recursive: true })

    const allTexts = [issue.body || '', ...(issue.comments || []).map((c) => c.body || '')]
    const urls = [...new Set(allTexts.flatMap(extractAttachmentUrls))]

    const downloaded = []
    if (urls.length > 0) {
      mkdirSync(attachDir, { recursive: true })
      for (let i = 0; i < urls.length; i++) {
        try {
          const info = await downloadAttachment(urls[i], attachDir, i, token)
          downloaded.push(info)
        } catch (err) {
          console.warn(`  ! Issue #${issue.number}: failed to download ${urls[i]} (${err.message})`)
        }
      }
    }

    const labelNames = (issue.labels || []).map((l) => l.name).join(', ') || 'none'
    const mdLines = [
      `# #${issue.number}: ${issue.title}`,
      '',
      `- **URL:** ${issue.url}`,
      `- **State:** ${issue.state}`,
      `- **Author:** @${issue.author?.login || 'unknown'}`,
      `- **Labels:** ${labelNames}`,
      `- **Created:** ${issue.createdAt}`,
      '',
      '## Description',
      '',
      issue.body || '_No description provided._',
    ]

    if (downloaded.length > 0) {
      mdLines.push('', '## Downloaded Attachments', '')
      for (const d of downloaded) {
        mdLines.push(`- \`attachments/${d.filename}\` (${d.bytes} bytes) — ${d.url}`)
      }
    }

    if (issue.comments && issue.comments.length > 0) {
      mdLines.push('', '## Comments', '')
      for (const c of issue.comments) {
        mdLines.push(`### @${c.author?.login || 'unknown'} (${c.createdAt})`, '', c.body || '', '')
      }
    }

    writeFileSync(join(issueDir, 'issue.md'), mdLines.join('\n'), 'utf8')
    writeFileSync(join(issueDir, 'issue.json'), JSON.stringify({ ...issue, downloadedAttachments: downloaded }, null, 2), 'utf8')
    console.log(`  - #${issue.number}: ${issue.title} (${downloaded.length} attachment(s)) -> local-triage/issues/issue-${issue.number}/issue.md`)
  }
}

fetchIssues().catch((err) => {
  console.error('Failed to fetch GitHub issues:', err.message)
  process.exit(1)
})
