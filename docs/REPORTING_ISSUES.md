# Reporting Issues & Suggesting Features

Found a bug, a confusing button, or an idea for a new fantasy trope or preset? We'd love to hear from you!

---

## Option A: Report Directly From Inside the App (Recommended)

Reporting from inside **World Builder Studio** automatically includes the exact build version, git commit SHA, all 8 subsystem versions, viewport, route, active realm summary, and recent console/runtime error logs.

1. **In Play Studio:** Click **`⋯ More ▾` → `GitHub Feedback & Bug Report`** (or **`☰ Menu` → `Report Bug & Feedback`**).
2. **On Home / Rules / Atlas:** Click **`Feedback ▾`** in the top header.
3. **If an unexpected error occurs:** Click **`Report Bug`** on the bottom-right error toast (or **`Report Crash on GitHub`** on the crash recovery screen).
4. *(Optional but super helpful for bugs)* Click **`Download Debug Bundle (.json)`** to save a compact file with your full logs and current world state.
5. Click **`Open Pre-Filled Bug Report`** (or **`Open Feature Suggestion`**), then **drag-and-drop** any **screenshots** and the downloaded `*-debug-bundle.json` directly into the GitHub issue box and submit!

---

## Option B: File Directly on GitHub

- **Bug Report:** [Open Bug Report Template](https://github.com/InbarRose/world-builder-site/issues/new?template=bug_report.md)
- **Feature or Trope Suggestion:** [Open Feature Request Template](https://github.com/InbarRose/world-builder-site/issues/new?template=feature_request.md)
- **Browse Existing Issues:** [Open Issues](https://github.com/InbarRose/world-builder-site/issues)

---

## What Makes a Great Bug Report?

- **What you expected** vs. **what actually happened**
- **Steps to reproduce** (even 2–3 bullet points help a lot!)
- **Screenshot or short screen recording** (just paste or drag-and-drop into GitHub)
- **Debug Bundle (`.json`)** if the bug involves a specific map layout, region, river, or turn state

---

## For Maintainers: Pulling Reported Issues Locally

Maintainers can fetch open issues — including comments, attached screenshots, and uploaded JSON Debug Bundles — directly into `local-triage/issues/` (git-ignored):

```bash
npm run issues:fetch                  # all open issues
npm run issues:fetch -- --issue 12    # specific issue #12
npm run issues:fetch -- --label bug   # open bugs only
```
