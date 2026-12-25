<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Stack
- Next.js 16 App Router + React 19 + TypeScript, Tailwind CSS, `@base-ui/react`, `cobe` globe, `next-themes`, Lucide.
- Fully client-side/privacy-first: state in `localStorage`, no cookies/accounts/tracking. Live weather comes from Open-Meteo (the only third-party origin allowed by CSP in `next.config.ts`).
- Tests: Node `node --test tests-unit/*.test.ts`, Playwright in `tests/` (Chromium; includes responsive, weather, globe perf, security headers, and screenshot audit). CI and Docker use Node 24; `engines.node >=22`.

## Commands
- Install: `npm ci` (README shows `npm install`).
- Dev: `npm run dev` — `http://localhost:3000`.
- Lint: `npm run lint`.
- Typecheck: `npx tsc --noEmit` (no `typecheck` script; CI runs this).
- Tests: `npm run test` (unit + full Playwright suite; first run `npx playwright install chromium`); `npm run test:unit` only.
- Build/start: `npm run build`, `npm run start` (standalone output; Docker runs `node server.js` on port 3009).

## Deployment
- Target 1 — GitHub Pages: `.github/workflows/pages.yml` runs on push to `main` (or manual dispatch), builds with `GITHUB_PAGES=true` and `NEXT_PUBLIC_SITE_URL=https://manaiakalani.github.io/world-clock`, exports static `out/`, and deploys via `actions/deploy-pages`. Redeploy: push/merge to `main` or run the workflow.
- Target 2 — Docker/self-host: `docker compose up -d --build`; compose builds with `NEXT_PUBLIC_SITE_URL` build arg and publishes `${PORT:-3009}:3009`. The checked-in compose attaches to external network `docker_default` (Cloudflare tunnel); create it with `docker network create docker_default` or remove the network blocks. Healthcheck fetches `http://127.0.0.1:3009`.
- CI (`.github/workflows/ci.yml`) runs lint, `npx tsc --noEmit`, build, and the full test suite on PRs and pushes to `main`.

## Architecture / pitfalls
- App routes/SEO files in `src/app/` (`robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `.well-known/security.txt`), state in `src/lib/clock-store.ts`, weather client/scheduler in `src/lib/weather.ts` and `refresh-scheduler.ts`, timezone data/flags in `src/data/` and `src/lib/timezone-*.ts`.
- `NEXT_PUBLIC_SITE_URL` is inlined at build time (metadata, canonical/OG URLs, `robots.txt`, `sitemap.xml`, security.txt); set it when building, not at container start. `GITHUB_PAGES=true` switches `next.config.ts` to static export with `basePath: /world-clock` — don't pass `static_site_generator: next` in the Pages workflow.
- Security headers/CSP are set in `next.config.ts` for non-Pages builds; if you add a network origin, update CSP `connect-src` deliberately. `src/lib/site.ts` is the single source of truth for site URLs.
- No secrets or required env vars beyond `NEXT_PUBLIC_SITE_URL`, `PORT`, `GITHUB_PAGES`. `.env*` is gitignored; never print or commit `.env` contents.

## Generated / do not edit
- `.next/`, `out/`, `next-env.d.ts`, `playwright-report/`, `test-results/`, `screenshots/` (captured by the audit test).

