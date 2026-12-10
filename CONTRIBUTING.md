# Contributing to World Builder Studio

Welcome! Whether you are playtesting the live site, filing bug reports, adding new classic tropes/presets, or shipping features, this guide keeps collaboration smooth and reliable.

---

## 1. Quick Start for Playtesters (No Code Required)

See [docs/TESTER_GUIDE.md](docs/TESTER_GUIDE.md) for a 2-minute guide to playtesting live at https://world-building.inbarrose.com/, reporting bugs with automatic build/subsystem versions & logs, and attaching Debug Bundles + screenshots.

---

## 2. Local Development Setup

**Requirements:** Node.js `>= 22.12.0` and `npm`.

```bash
git clone https://github.com/InbarRose/world-builder-site.git
cd world-builder-site
npm --prefix frontend install
npm run dev
```

Open `http://localhost:3000`.

### Repository Layout
- `frontend/src/pages/` — Top-level pages (`Home`, `Rules`, `Play`, `Map`)
- `frontend/src/components/` — Studio UI (`SinglePaneStudioLayout`, `MapCanvas`, `MapInventoryDrawer`, `TimelinePanel`, `EntityRegistry`, `FeedbackIssueModal`, etc.)
- `frontend/src/engine/` — Pure TypeScript engines (state machine, deck, map, geopolitical, 2-pager, diagnostics, version manifest)
- `frontend/src/data/catalog/` — SOLID multi-shard JSON catalog of tropes, presets, species, traits, and graphic specs (easy to expand without touching engine code!)
- `frontend/src/test/` — Vitest unit & integration test suites
- `frontend/e2e/` — Playwright browser E2E, menu audit, chaos, and multi-viewport specs
- `docs/DECISIONS.md` & `docs/PROGRESS.md` — Architecture Decision Records (ADRs) and phase log
- `scripts/fetch-github-issues.mjs` — Fetch open GitHub issues + screenshots/attachments locally into `local-triage/`

---

## 3. Branching, Atomic Commits & PR Workflow

1. **Always branch from `main`:**
   - Features: `feat/<short-topic>`
   - Bug fixes: `fix/<issue-number-or-topic>`
   - Catalog/content additions: `content/<short-topic>`
   - Docs: `docs/<short-topic>`
2. **Keep commits small and atomic** using Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`).
3. **Run all local checks before opening a PR:**
   ```bash
   npm run lint
   npm run build
   npm --prefix frontend run test -- --pool=forks
   npm --prefix frontend run test:e2e
   ```
   > CI enforces **0 ESLint warnings** (`--max-warnings 0`), **0 TypeScript errors**, **0 Vite chunk warnings (< 500 kB)**, **100% Vitest pass**, and **100% Playwright E2E pass**.
4. **Open a Pull Request** targeting `main` and link the issue (`Fixes #<number>`).

---

## 4. Triaging & Fixing GitHub Issues Locally (Including Screenshots)

Requires the [GitHub CLI (`gh`)](https://cli.github.com/) authenticated (`gh auth login`).

```bash
# Fetch all open issues + download attached screenshots & debug bundles
npm run issues:fetch

# Fetch a single issue by number
npm run issues:fetch -- --issue 12

# Fetch only open bug reports
npm run issues:fetch -- --label bug
```

Fetched issues are saved under `local-triage/issues/issue-<N>/` (git-ignored):
- `issue.md` — Issue description, labels, comments, and local paths to downloaded attachments
- `issue.json` — Raw GitHub metadata
- `attachments/` — Downloaded screenshots (`.png`, `.jpg`, `.webp`) and any `.json` Debug Bundles

To reproduce a tester's exact world state, open **Play Studio → Share & Backup → Import `.world.json`** (or inspect the `world` + `diagnosticLogs` + `versions` fields inside their `*-debug-bundle.json`).

---

## 5. Adding New Tropes, Cards & Presets (No Engine Code Needed)

Presets live in JSON shards under `frontend/src/data/catalog/stages/<stage>/`. Add items to an existing shard or register a new shard in the folder's `manifest.json`, then run `npm --prefix frontend run test -- --pool=forks` to verify catalog schema & 54×4 deck integrity.
