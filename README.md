# World Builder Studio

Interactive, 100% client-side **card-driven tabletop world-building studio** featuring a 70/30 Single-Pane Cartography & Lore workspace, 4-Age deck progression (**Genesis → Primal → Civilization → Intrigue**), layered map editing, searchable map asset inventory, deterministic 2-Page World Overview, and offline-ready local persistence.

- **Live Studio:** [world-building.inbarrose.com](https://world-building.inbarrose.com)
- **Playtester Quickstart:** [docs/TESTER_GUIDE.md](docs/TESTER_GUIDE.md)
- **Report a Bug / Suggest a Feature:** [docs/REPORTING_ISSUES.md](docs/REPORTING_ISSUES.md)
- **Contributing Guide:** [CONTRIBUTING.md](CONTRIBUTING.md)
- **Code of Conduct:** [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

---

## Quick Start (Local Development)

**Requirements:** Node.js `>= 22.12.0` and `npm`.

```bash
git clone https://github.com/InbarRose/world-builder-site.git
cd world-builder-site
npm --prefix frontend install
npm run dev
```

Open `http://localhost:3000`.

### Common Commands

```bash
npm run dev                                        # Start Vite dev server
npm run lint                                       # ESLint (--max-warnings 0)
npm run build                                      # TypeScript + Vite production build
npm --prefix frontend run test -- --pool=forks     # Vitest unit & simulation suites
npm --prefix frontend run test:e2e                 # Playwright Chromium E2E & chaos suite
npm run issues:fetch                               # Pull open GitHub issues + screenshots locally
```

---

## Reporting Bugs & Contributing

- **Testing live?** Use **`⋯ More ▾ → GitHub Feedback & Bug Report`** (inside Play Studio) or **`Feedback ▾`** (in the site header). It automatically attaches exact build/subsystem versions, route, viewport, realm summary, and recent logs — plus a 1-click **`Download Debug Bundle (.json)`** you can drag-and-drop onto the GitHub issue along with screenshots.
- **Want to help build or add tropes?** Read [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, PR standards, and how to add new cards/tropes via JSON shards in `frontend/src/data/catalog/`.

---

## Project Structure

```text
world-builder-site/
├── .github/
│   ├── ISSUE_TEMPLATE/         # Pre-filled Bug Report & Feature Request templates
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/              # CI (lint, build, Vitest, Playwright) & GitHub Pages deploy
├── docs/
│   ├── TESTER_GUIDE.md         # 2-minute playtester quickstart
│   ├── REPORTING_ISSUES.md     # Bug reporting, Debug Bundles & local issue triage
│   ├── DECISIONS.md            # Architecture Decision Records (ADRs)
│   └── PROGRESS.md             # Completed phase history
├── frontend/
│   ├── public/data/            # Canonical card deck JSON data
│   ├── src/
│   │   ├── components/         # SinglePaneStudioLayout, MapCanvas, MapInventoryDrawer, Modals
│   │   ├── data/catalog/       # SOLID multi-shard JSON catalog of tropes, presets & graphics
│   │   ├── engine/             # Pure engines (deck, map, geopolitical, 2-pager, diagnostics, versions)
│   │   ├── pages/              # Home, Rules, Play Studio, World Atlas
│   │   └── test/               # Vitest unit, simulation & resilience suites
│   └── e2e/                    # Playwright browser E2E, menu audit & chaos specs
├── scripts/
│   └── fetch-github-issues.mjs # Local GitHub issue + screenshot/attachment downloader
├── CONTRIBUTING.md
└── CODE_OF_CONDUCT.md
```

---

## Deployment

Every push to `main` is verified by CI (`.github/workflows/ci.yml`) and automatically deployed to GitHub Pages (`.github/workflows/deploy.yml`) at [world-building.inbarrose.com](https://world-building.inbarrose.com).

## License

MIT. See [LICENSE](LICENSE).
