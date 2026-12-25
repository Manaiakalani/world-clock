<div align="center">
  <img src="docs/assets/logo.svg" alt="World Clock logo" width="96" />
  <h1>World Clock</h1>
  <p>
    <a href="https://github.com/Manaiakalani/world-clock/releases"><img src="https://img.shields.io/github/v/release/Manaiakalani/world-clock" alt="Version" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/Manaiakalani/world-clock" alt="License: MIT" /></a>
    <a href="https://github.com/Manaiakalani/world-clock/actions/workflows/ci.yml"><img src="https://github.com/Manaiakalani/world-clock/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22+" /></a>
    <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-black?logo=next.js" alt="Next.js 16" /></a>
    <a href="Dockerfile"><img src="https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white" alt="Docker" /></a>
  </p>
</div>

<p align="center">
  <a href="https://manaiakalani.github.io/world-clock/"><strong>Live demo</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#getting-started">Getting started</a>
  &nbsp;&middot;&nbsp;
  <a href="#docker">Docker</a>
</p>

Knowing what time it is for your teammates shouldn't take mental arithmetic.

**World Clock** puts every region on one screen, each card lit by its own local
sky, so you can tell at a glance who's mid-morning and who's long asleep. Spin
the 3D globe to find a city, check the live weather before you suggest a
walk-and-talk, scrub the time slider to look ahead, and let the meeting planner
surface the hours that actually work for everyone.

No account. No tracking. No cookies. Self-hostable in one command.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desktop.png" />
  <img src="docs/screenshots/desktop-light.png" alt="World Clock: a dotted globe and sky-colored region cards" width="900" />
</picture>

---

## Getting Started

### Prerequisites

- **Node.js 22+** and **npm**
- Or **Docker** (no Node.js required)

### Quick Start (local)

```bash
git clone https://github.com/Manaiakalani/world-clock.git
cd world-clock
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Quick Start (Docker)

```bash
git clone https://github.com/Manaiakalani/world-clock.git
cd world-clock
docker compose up -d
```

Available at [http://localhost:3009](http://localhost:3009).

### Production Build

```bash
npm run build
npm run start
```

---

## Highlights

### Core Features

| Feature | Details |
| --- | --- |
| 🌍 **3D Globe** | Interactive COBE globe with sky-colored markers and arc connections |
| 🕐 **Analog Clock** | SVG clock with country flag avatars positioned at each timezone's hour |
| 🌅 **Sky Gradients** | Region cards use dynamic gradients matching time of day (dawn → day → dusk → night) |
| 🌓 **Day / Night Dial** | Active cards reveal a 24h SVG dial with a sun/moon pip on the sunrise→sunset arc |
| 🌤️ **Live Weather** | Temperature, conditions, and emoji from Open-Meteo (free, no API key) |
| 📅 **Meeting Planner** | Visual grid showing overlapping working hours across all timezones |
| 🔍 **Quick Search** | Command palette to instantly add/remove timezones with keyboard navigation |
| ⏳ **Time Travel** | Scrub a time slider to see every region at a future or past moment |
| 🔗 **Shareable URLs** | Share your timezone selection via URL parameters |
| 🏷️ **Timezone Presets** | One-click Americas, Europe, APAC, Africa preset groups |

### Motion & Interaction

Motion here is tuned to be calm rather than busy: this is an app people leave
open all day.

- **Deadbeat second hand**: the second hand ticks once per second like a quartz
  movement instead of sweeping at 60fps. Calmer to sit beside, and dramatically
  cheaper to render.
- **Time-based globe rotation**: one revolution every 90 seconds, driven by
  elapsed time rather than frame count, so the speed is identical on a 60Hz
  laptop and a 144Hz monitor.
- **Momentum on drag**: flick the globe and it glides on, decaying naturally;
  drag it slowly and it stops where you let go. Velocity is smoothed over the
  last few pointer samples, so a flick-then-pause correctly means "stop".
  Grabbing a spinning globe stops it dead.
- **Reduced motion respected**: `prefers-reduced-motion` drops the animated
  backgrounds and transitions throughout.

### UX & Design

- 🌓 **Dark / Light mode**: smooth CSS transition, respects OS preference
- 🎨 **Aurora background**: WebGL atmospheric scattering shader (pauses when tab hidden)
- 🏳️ **Country flags**: emoji flags on cards, clock, and globe
- 📱 **Responsive**: mobile, tablet (with globe), and desktop layouts
- ⌨️ **Keyboard shortcuts**: platform-aware, showing ⌘ on macOS and Ctrl elsewhere
- ♿ **Accessible**: visible focus rings on every control, skip-to-content, aria-live clock, screen reader labels
- 📲 **Installable**: web app manifest with icons, theme colour and standalone display (no offline service worker)
- 🔒 **Privacy-first**: all data in localStorage, no cookies, no tracking, no accounts

---

## Tech Stack

<details>
<summary><strong>Show the stack</strong></summary>

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 App Router + React 19 |
| Language | TypeScript (strict) |
| UI | shadcn/ui + Tailwind CSS v4 |
| Globe | COBE v2 (WebGL) |
| Background | Custom WebGL atmospheric scattering shader |
| Weather | Open-Meteo (free, no API key required) |
| Theme | next-themes (dark/light/system) |
| Testing | Playwright (e2e) + `node --test` unit tests |
| Container | Docker (multi-stage, Node 22 Alpine) |

</details>


---

## Configuration

<details>
<summary><strong>Show variables and build notes</strong></summary>

The app needs no configuration to run. One optional variable controls the
public origin advertised to crawlers and social previews:

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3009` | Origin used for `metadataBase`, the canonical link, Open Graph URLs, `robots.txt`, `sitemap.xml`, and `.well-known/security.txt` |
| `PORT` | `3009` | Host port published by `docker-compose.yml` |
| `GITHUB_PAGES` | unset | Set to `true` at build time to emit a static export with `basePath` `/world-clock` for GitHub Pages. Leave unset for Docker and `next start`. |

`NEXT_PUBLIC_*` values are inlined into the client bundle at build time, so
`NEXT_PUBLIC_SITE_URL` must be set **when you build**, not when the container
starts. With Compose, put it in a `.env` file beside `docker-compose.yml`:

```bash
echo "NEXT_PUBLIC_SITE_URL=https://clock.example.com" > .env
docker compose up -d --build
```

Leaving it unset is harmless for private or LAN deployments: you simply get
localhost URLs in metadata that nothing is crawling anyway.

</details>


---

## Docker

### Build & Run

```bash
docker build -t world-clock .
docker run -d -p 3009:3009 --name world-clock world-clock
```

The image listens on port 3009 (`ENV PORT=3009`). `docker-compose.yml` publishes
`${PORT:-3009}:3009`, so set `PORT` in the environment to publish a different
host port.

### Docker Compose

```bash
docker compose up -d            # start
docker compose logs -f          # view logs
docker compose down             # stop
```

### Known limitation

The checked-in `docker-compose.yml` attaches the container to an external
`docker_default` network (for a Cloudflare tunnel setup). If that network does
not exist on your host, `docker compose up` fails with a network error — remove
the `networks` blocks, or create the network first:

```bash
docker network create docker_default
```

---

## Keyboard Shortcuts

Shown as ⌘ on macOS; use `Ctrl` on Windows and Linux. Both modifiers work
everywhere, and the About dialog labels them for your platform automatically.

| Key | Action |
| --- | --- |
| `⌘K` / `Ctrl K` | Quick search: add/remove timezones |
| `⌘,` / `Ctrl ,` | Manage timezones |
| `⌘M` / `Ctrl M` | Meeting planner |
| `⌘T` / `Ctrl T` | Time travel: toggle the time slider |
| `Esc` | Close panel |

---

## Project Structure

<details>
<summary><strong>Show the folder layout</strong></summary>

```
world-clock/
├── src/
│   ├── app/
│   │   ├── layout.tsx              # Root layout, fonts, metadata, JSON-LD, viewport
│   │   ├── page.tsx                # Main orchestrator: all hooks + UI
│   │   ├── globals.css             # Tailwind + animations + themes
│   │   ├── icon.tsx                # Generated favicon
│   │   ├── apple-icon.tsx          # Generated Apple touch icon
│   │   ├── opengraph-image.tsx     # Generated 1200×630 social card
│   │   ├── robots.ts               # Generated robots.txt
│   │   ├── sitemap.ts              # Generated sitemap.xml
│   │   └── .well-known/
│   │       └── security.txt/       # Generated RFC 9116 security.txt
│   ├── components/
│   │   ├── globe-viewer.tsx        # COBE 3D globe, drag + momentum
│   │   ├── analog-clock.tsx        # SVG clock with flag avatars
│   │   ├── aurora-background.tsx   # WebGL atmospheric scattering
│   │   ├── region-card.tsx         # Sky-gradient timezone card
│   │   ├── region-card-dial.tsx    # 24h day/night dial (shown when card expands)
│   │   ├── region-list.tsx         # Sorted card list
│   │   ├── meeting-planner.tsx     # Working hours overlap grid
│   │   ├── quick-search.tsx        # ⌘K search palette
│   │   ├── timezone-manager.tsx    # Full timezone manager with presets
│   │   ├── time-slider.tsx         # Time-travel scrubber
│   │   ├── header.tsx              # Animated globe icon + date
│   │   ├── about-dialog.tsx        # About, privacy, shortcuts
│   │   ├── error-boundary.tsx      # Client-side render error fallback
│   │   ├── providers.tsx           # Theme + app-level providers
│   │   └── ui/                     # shadcn/ui primitives
│   ├── hooks/                      # Clock, weather, storage, modal + motion hooks
│   ├── lib/                        # Time math, sky gradients, flags, weather, site config
│   └── data/                       # Timezone database, aliases, regions (multi-city-per-tz)
├── tests/                          # Playwright specs (responsive, audit, weather, perf, headers)
├── tests-unit/                     # `node --test` unit tests (weather, refresh scheduler)
├── public/                         # Web app manifest and static assets
├── .github/
│   ├── workflows/ci.yml            # Lint, typecheck, build, Playwright
│   ├── workflows/pages.yml         # Static export to GitHub Pages
│   ├── dependabot.yml              # npm, Actions and Docker updates
│   └── CODEOWNERS                  # Review routing
├── Dockerfile                      # Multi-stage production build
├── docker-compose.yml              # One-command deployment
├── SECURITY.md                     # Vulnerability disclosure policy
└── playwright.config.ts            # Test configuration
```

</details>


---

## Testing

<details>
<summary><strong>Show the test commands</strong></summary>

```bash
npx playwright install chromium   # first run only
npm run test                      # unit tests (node --test) + full Playwright suite
npm run test:unit                 # unit tests only
npm run test:a11y                 # axe accessibility checks (zero serious/critical)
npm run test -- --ui              # interactive Playwright runner
npm run build && npm run lighthouse  # Lighthouse CI budgets (local production build)
```

The Playwright suite covers responsive layouts across mobile, tablet, and
desktop viewports, weather behaviour, globe performance, security headers, an
axe accessibility pass (WCAG A/AA, zero serious/critical violations), and an
audit pass that captures screenshots into `screenshots/`. Unit tests cover
the weather client and refresh scheduler. CI runs lint, `tsc --noEmit`, the
production build, and the full suite on every pull request and push to `main`,
and uploads the Playwright report as an artifact.

Lighthouse CI (`.lighthouserc.json`) runs against the local production build
with Open-Meteo blocked, GPU/WebGL disabled and reduced motion forced so the
audit is deterministic on headless CI. It enforces performance/accessibility/
SEO/best-practices score budgets plus resource-size, request-count, LCP and
CLS budgets, and writes reports to `.lighthouseci/`. Set `CHROME_PATH` if
Chrome is not on the default path (CI uses Playwright's Chromium).

</details>


---

## Security

Security headers (CSP, HSTS, `X-Frame-Options`, `X-Content-Type-Options`,
`Referrer-Policy`, `Permissions-Policy`) are set in `next.config.ts`. CI actions
are pinned to full commit SHAs, dependencies are pinned to exact versions and
hash-locked via `package-lock.json`, and Dependabot keeps both current.

To report a vulnerability, see [SECURITY.md](./SECURITY.md). Please do not open
a public issue for security problems.

---

## Contributing

Issues and pull requests are welcome. Before opening a PR:

```bash
npm run lint
npx tsc --noEmit
npm run build
npm run test
```

CI runs the same checks, so a green local run should mean a green PR.

---

## Privacy

World Clock runs entirely in your browser. **No tracking, no telemetry, no cookies, no analytics, no accounts.** Timezone preferences and weather cache are stored in localStorage. Weather data is fetched from [Open-Meteo](https://open-meteo.com) (free, open-source API: no API key required).

## License

Released under the [MIT License](./LICENSE).

---

<p align="center">
  Built with Next.js, COBE, shadcn/ui, and Open-Meteo
</p>
