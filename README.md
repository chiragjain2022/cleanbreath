# CleanBreath — Family & Community Smog Action Assistant

**Built for families & communities.** CleanBreath turns real-time air quality data into personalised, practical daily plans, low-cost indoor air hacks, sustainable emission-cutting swaps, and community readiness briefs — in both **English** and **Hindi (हिन्दी)**.

---

## Problem Statement Alignment

CleanBreath is designed around six core requirements for helping households and neighbourhoods navigate severe winter smog and urban air pollution:

| # | Requirement | How CleanBreath Addresses It |
| --- | --- | --- |
| 1 | **Real-time hyperlocal air quality awareness** | Live AQI, PM2.5, PM10, temperature, humidity, wind, and 24-hour forecasts from Open-Meteo, with city search, GPS support, graceful permission-denied fallback, and manual AQI entry (`src/services/api.ts`, `src/components/AqiGauge.tsx`, `src/components/ManualAqiModal.tsx`). |
| 2 | **Personalised household guidance** | 6-step onboarding wizard captures location, household members (children, seniors, adults, asthma/respiratory sensitivities), home setup (purifiers, AC, cooking fuel, ventilation), commute, and habits (`src/components/OnboardingWizard.tsx`, `src/utils/profileValidation.ts`). |
| 3 | **Actionable, transparent recommendations** | Every AI-generated card explicitly surfaces **what to do**, **"Why this works"**, and **"Your impact"** across Daily Routine, Indoor Hacks, Sustainable Swaps, and Member-Specific Advice (`src/components/ActionCard.tsx`, `src/components/PlanDashboard.tsx`). |
| 4 | **Severe pollution safety & emergency response** | Automatic emergency alert banner at `AQI > 300` or when respiratory warning signs are mentioned in chat, grounded Q&A with medical safety boundaries and prompt-injection protection (`src/components/EmergencyBanner.tsx`, `src/components/AskCleanBreath.tsx`). |
| 5 | **Measurable habit tracking & community impact** | Daily action tracker with streak/score persistence (`localStorage`), exposure-source breakdown, with-vs-without plan comparison, "If 100 families did this" CO₂ & PM2.5 collective counter, and shareable neighbourhood / school / RWA community briefs (`src/components/ImpactTracker.tsx`, `src/components/ImpactPage.tsx`, `src/components/CommunityMode.tsx`). |
| 6 | **Inclusive, resilient, bilingual experience** | Full English / Hindi switching, Dark / Light themes, WCAG 2.2 AA accessibility (High-Contrast Mode, Large Text toggle, screen-reader data tables for gauges & charts, keyboard focus traps), offline/retry resilience, and WHO / India CPCB methodology transparency (`src/components/AboutMethodology.tsx`). |

---

## Features

- **Cinematic Welcome & Guided Onboarding**: Animated atmosphere reacting to live AQI, 6-step household setup with validation, back/next persistence, and profile editing at any time.
- **Live Air Quality Dashboard**: Animated semi-circular AQI gauge, mini pollutant/weather stat tiles with sparklines, 24-hour forecast strip highlighting the **Best outdoor window**, and data-source/timestamp provenance.
- **Structured AI Action Plan**: Bento-grid cards grouped by Daily Routine, Indoor Hacks, Sustainable Swaps, and Member Advice — each with explicit `"Why this works"` and `"Your impact"` labels, completion toggle, and one-click copy/export.
- **Grounded Follow-up Chat ("Ask CleanBreath")**: Context-aware Q&A tied to the household profile and current AQI, with safety guardrails and non-diagnostic health disclaimers.
- **Impact Analytics & Daily Tracker**: Recharts visualizations (exposure sources donut, with/without plan comparison bar chart, weekly score trend line), transparent calculation methodology, and a 100-family community scaling estimate.
- **Community Mode**: Ready-to-share neighbourhood, school, and workplace air-action briefs for local organisers.
- **Accessibility & Inclusion**: English/Hindi UI & AI responses, High-Contrast Mode, Normal/Large text scaling, reduced-motion support, skip-to-content link, and screen-reader data tables for every visual chart.

---

## Architecture

```text
+-------------------------------------------------------------------+
|                     Browser (React 19 + Vite SPA)                 |
|  - OnboardingWizard, PlanDashboard, AqiGauge, ActionCard          |
|  - ImpactTracker, ImpactPage (Recharts), CommunityMode, Chat      |
|  - i18n (EN/HI), AccessibilityPrefs (High Contrast / Text Size)   |
|  - localStorage cache & profile persistence                       |
+--------------------------+-----------------------+----------------+
                           |                       |
              HTTPS JSON   |                       | HTTPS GET
            (/api/plan,    |                       | (AQI, Weather,
             /api/chat,    |                       |  Geocoding)
             /api/community)|                      v
                           v          +-----------------------------+
+----------------------------------+  |     Open-Meteo Public APIs  |
|   Express Server (server.ts)     |  |  - air-quality-api          |
|  - Security headers & CSP        |  |  - api.open-meteo.com       |
|  - Request size & input guards   |  |  - geocoding-api            |
|  - Prompt-injection sanitization |  +-----------------------------+
|  - Schema validation & fallbacks |
|  - GEMINI_API_KEY (server-only)  |
+----------------+-----------------+
                 |
                 | @google/genai SDK (server-side only)
                 v
+----------------------------------+
|        Google Gemini API         |
|  - Structured JSON plan output   |
|  - Grounded bilingual Q&A        |
|  - Community brief generation    |
+----------------------------------+
```

### Project Structure

```text
├── .github/workflows/ci.yml   # Automated CI: install, lint, typecheck, test, build
├── server.ts                  # Express server, security headers/CSP, /api/* Gemini proxy
├── src/
│   ├── constants/             # AQI thresholds, palettes, limits, API URLs
│   ├── types/                 # Shared strict TypeScript interfaces (zero `any`)
│   ├── i18n/                  # English (en.json) & Hindi (hi.json) message catalogs
│   ├── utils/                 # Pure, unit-tested logic (AQI, impact, grounding, validation, cache, sanitizer)
│   ├── services/              # Open-Meteo & backend API client + Gemini service
│   ├── hooks/                 # Custom hooks (localStorage, online status, accessibility prefs)
│   ├── components/            # Modular UI components, ErrorBoundary & __tests__/
│   └── test/                  # Vitest + RTL + jest-axe test setup
├── SECURITY.md                # Security policy, threat model & responsible disclosure
├── CONTRIBUTING.md            # Development workflow & quality gates
└── LICENSE                    # MIT License
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript 6 (strict), Vite 8, Tailwind CSS 4 |
| Charts & Motion | Recharts 3, Motion (`motion/react`), Lucide React |
| Backend Proxy | Node.js 22, Express 4, `@google/genai` SDK |
| Air Quality Data | Open-Meteo Air Quality, Weather & Geocoding HTTPS APIs |
| Testing & A11y | Vitest 5, React Testing Library, jsdom, `@vitest/coverage-v8`, `jest-axe` |
| Code Quality | ESLint 10 (`typescript-eslint`, `react-hooks`, `jsx-a11y`), Prettier 3 |

---

## Getting Started

### Prerequisites

- Node.js 22+ (with npm or bun)
- A Google Gemini API key (configured via environment variable on the server)

### Environment Variables

Copy `.env.example` to `.env` and fill in your key:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes (for AI routes) | Server-side Gemini API key. Never exposed to the browser bundle. |
| `APP_URL` | Optional | Public URL where the app is hosted. |
| `PORT` | Optional | Server port (defaults to `3000`). |

> If `GEMINI_API_KEY` is missing or rate-limited (`429`), the server returns a clear, friendly error state with retry support and never leaks secrets or crashes the UI.

### Install & Run

```bash
npm install
npm run dev
```

The app and API proxy run together on `http://localhost:3000`.

### Production Build & Start

```bash
npm run build
npm run start
```

---

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Starts Express + Vite middleware dev server on port 3000 (`tsx server.ts`) |
| `npm run build` | Builds the production client bundle into `dist/` |
| `npm run start` | Serves the built app and `/api/*` routes in production (`node server.ts`) |
| `npm run typecheck` | Runs strict TypeScript checking (`tsc --noEmit`) |
| `npm run lint` | Runs ESLint across the codebase with `--max-warnings=0` |
| `npm run format` / `npm run format:check` | Formats or verifies formatting with Prettier |
| `npm run test` | Runs the full Vitest unit, component, a11y, and integration suite |
| `npm run test:watch` | Runs Vitest in interactive watch mode |
| `npm run test:coverage` | Runs all tests with V8 coverage and enforces configured thresholds |

---

## Testing & Coverage

CleanBreath includes **18 test files** and **68 automated tests** covering pure domain utilities (edge cases for AQI `0`, band boundaries `50/51`, `500+`, `null`/`NaN`, empty profiles, malformed JSON, storage errors), custom hooks, mocked Open-Meteo `fetch` and mocked `@google/genai` SDK paths (success, failure, timeout, HTTP `429`), UI components, `jest-axe` accessibility audits, and a full onboarding-to-plan integration flow.

### Latest Verified Coverage Summary (`npm run test:coverage`)

| Metric | Measured | Enforced Threshold (`vitest.config.ts`) |
| --- | --- | --- |
| **Statements** | **92.60%** | >= 85% |
| **Branches** | **81.48%** | >= 78% |
| **Functions** | **93.02%** | >= 85% |
| **Lines** | **94.80%** | >= 85% |

- **Test Files**: 18 passed (18 total)
- **Tests**: 68 passed (68 total)
- **CI Pipeline**: `.github/workflows/ci.yml` automatically runs `install`, `lint`, `typecheck`, `test:coverage`, and `build` on every push and pull request.

---

## Accessibility (WCAG 2.2 AA)

- **High-Contrast Mode & Text Scaling**: Dedicated header controls let users switch to high-contrast surfaces/borders and larger text sizes, persisted in `localStorage`.
- **Keyboard & Focus Management**: Skip-to-main-content link, visible `:focus-visible` outlines, modal focus trapping, and `Escape` dismissal (`ManualAqiModal`).
- **Non-Colour & Screen-Reader Support**: Severity levels combine colour, icons, and text badges; the AQI gauge and forecast/impact charts include accessible text summaries and screen-reader data tables.
- **Semantic Structure & Live Regions**: Single `<h1>` per view, ordered headings, semantic landmarks (`header`, `nav`, `main`, `footer`), `aria-live` announcements for async updates, and `prefers-reduced-motion` support.
- **Automated Audits**: Component tests run `jest-axe` assertions to prevent accessibility regressions.

---

## Security

See [SECURITY.md](./SECURITY.md) for the full security policy. Key safeguards include:

- **Server-Side Secret Isolation**: `GEMINI_API_KEY` is read exclusively in `server.ts` and never bundled into client code or logged.
- **HTTP Security Headers & CSP**: Express sets `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security` (in production).
- **Input & Output Validation**: Request payload size limits, strict field length bounds, prompt-injection pattern sanitization, structured JSON validation/sanitization before rendering, and zero use of `dangerouslySetInnerHTML`, `eval`, or unsafe HTML injection.
- **Safe External Links & Dependencies**: All external references use HTTPS and `rel="noopener noreferrer"`; dependencies are pinned in `package.json`.

---

## Known Limitations & Disclaimers

- **Not Medical Advice**: CleanBreath provides informational air-quality guidance referencing **WHO 2021 Air Quality Guidelines** and **India CPCB National Air Quality Index (NAQI)** thresholds. It is not a medical diagnostic tool—consult a qualified healthcare professional for symptoms such as shortness of breath, wheezing, or chest pain.
- **Estimated Impact Metrics**: Exposure reductions, CO₂ savings, PM2.5 reductions, and the "If 100 families did this" counter are transparent model-based estimates, with assumptions documented directly inside the Impact page.
- **Local-Only Persistence**: Household profiles, tracker check-ins, and accessibility preferences are stored locally in the browser's `localStorage` and are not synced across devices.
- **Live Data Dependency**: Hyperlocal AQI and forecasts depend on Open-Meteo availability; if network access or geolocation is unavailable, users can enter local AQI manually at any time.

---

## Contributing & License

- Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.
- Licensed under the [MIT License](./LICENSE).
