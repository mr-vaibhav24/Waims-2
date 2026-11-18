# Automated Audits in CI (Playwright + axe-core + Lighthouse CI)

Implemented for **Queue v6 #9** to continuously verify every page listed in `docs/LANE-B-PLAN.md` without modifying UI code.

## What runs in CI (`.github/workflows/audits.yml`)
1. **Production build**: `pnpm --filter web build` + `pnpm --filter web start`.
2. **Playwright + `@axe-core/playwright`** (`apps/web/e2e/audits-lane-b.spec.ts`):
   - Audits all **15 public pages**, **3 auth pages**, **5 studio pages** (authenticated), **9 admin panel routes** (guard check), plus `/robots.txt` and `/sitemap.xml`.
   - Enforces **zero serious or critical WCAG 2.0 / 2.1 / 2.2 AA violations** (`@axe-core/playwright@4.10.2`).
   - Enforces `<title>`, `<html lang>`, `<h1>`, meta descriptions on public pages, and **zero horizontal overflow at 375 px mobile viewport**.
3. **Lighthouse CI** (`lighthouserc.json`, `@lhci/cli@0.14.0`):
   - Audits 9 key public pages on a production build.
   - Required minimum scores:
     - **Performance**: `>= 90` (`0.90`)
     - **Accessibility**: `>= 95` (`0.95`)
     - **SEO**: `>= 95` (`0.95`)
     - **Best Practices**: `>= 95` (`0.95`)

## Running locally
```bash
pnpm --filter web build
pnpm --filter web start
# In a second terminal:
npx playwright test --config=apps/web/playwright.config.ts apps/web/e2e/audits-lane-b.spec.ts
npx @lhci/cli@0.14.0 autorun --config=lighthouserc.json
```

## Ownership note
Antigravity maintains the audit suite, thresholds, and CI workflow. Any accessibility, contrast, or Core Web Vitals failures reported by CI are logged in `.status/agents.bridge.md` for **Claude** (Lane B UI/UX owner) to resolve.
