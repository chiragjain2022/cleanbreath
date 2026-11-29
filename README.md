# CleanBreath — Family & Community Smog Action Assistant

**Built for families & communities.** CleanBreath turns real-time air quality data into personalised, practical daily plans, low-cost indoor air hacks, sustainable emission-cutting swaps, and community readiness briefs — in both **English** and **Hindi (हिन्दी)**.

---

## Problem Statement Alignment

CleanBreath is designed around six core requirements for helping households and neighbourhoods navigate severe winter smog and urban air pollution:

| # | Requirement | How CleanBreath Addresses It |
| --- | --- | --- |
| 1 | **Real-time hyperlocal air quality awareness** | Live AQI, PM2.5, PM10, NO₂, O₃, and 24-hour forecasts from Open-Meteo, with city search, GPS support, graceful permission-denied fallback, and manual AQI entry (`src/services/airQuality/`, `src/components/features/plan/AqiGauge.tsx`, `src/components/features/plan/ManualAqiModal.tsx`). |
| 2 | **Personalised household guidance** | 6-step onboarding wizard captures location, household members (infants, children, teens, adults, seniors, asthma/respiratory sensitivities), home setup (purifiers, cooking fuel, heating, home type), and commute (`src/components/features/onboarding/OnboardingWizard.tsx`, `src/utils/profileValidation.ts`). |
| 3 | **Actionable, transparent recommendations** | Every AI-generated card explicitly surfaces **what to do**, **"Why this works"**, and **"Your impact"** across Daily Routine, Indoor Hacks, Sustainable Swaps, and Member-Specific Advice (`src/components/features/plan/ActionCard.tsx`, `src/components/features/plan/PlanDashboard.tsx`). |
| 4 | **Severe pollution safety & emergency response** | Automatic emergency alert banner at `AQI > 300` or when respiratory warning signs are mentioned in chat, grounded Q&A with medical safety boundaries and prompt-injection protection (`src/components/features/plan/EmergencyBanner.tsx`, `src/components/features/chat/AskCleanBreath.tsx`). |
| 5 | **Measurable habit tracking & community impact** | Daily action tracker with streak/score persistence (`localStorage`), exposure-source breakdown, with-vs-without plan comparison, "If 100 families did this" CO₂ & PM2.5 collective counter, and shareable neighbourhood / school / RWA community briefs (`src/components/features/impact/`, `src/components/features/community/`). |
| 6 | **Inclusive, resilient, bilingual experience** | Full English / Hindi switching with automatic `<html lang>` sync, Dark / Light themes, WCAG 2.2 AA accessibility (High-Contrast Mode, Large Text toggle, screen-reader data tables for every gauge & chart, `aria-describedby` + `role="alert"` form errors, keyboard focus traps), offline/retry resilience, and WHO / India CPCB methodology transparency (`src/components/features/about/`). |

---

## Features

- **Cinematic Welcome & Guided Onboarding**: Animated atmosphere reacting to live AQI, 6-step household setup with validation, back/next persistence, and profile editing at any time.
- **Live Air Quality Dashboard**: Animated semi-circular AQI gauge, mini pollutant stat tiles, 24-hour forecast strip highlighting the **Best outdoor window**, and data-source/timestamp provenance.
- **Structured AI Action Plan**: Bento-grid cards grouped by Daily Routine, Indoor Hacks, Sustainable Swaps, and Member Advice — each with explicit `"Why this works"` and `"Your impact"` labels, completion toggle, and one-click copy/export.
- **Grounded Follow-up Chat ("Ask CleanBreath")**: Context-aware Q&A tied to the household profile and current AQI, with safety guardrails and non-diagnostic health disclaimers.
- **Impact Analytics & Daily Tracker**: Recharts visualizations (exposure sources donut, with/without plan comparison bar chart, weekly score trend line), transparent calculation methodology, and a 100-family community scaling estimate.
- **Community Mode**: Ready-to-share neighbourhood, school, and workplace air-action briefs for local organisers.
- **Accessibility & Inclusion**: English/Hindi UI & AI responses, High-Contrast Mode, Normal/Large text scaling, reduced-motion support, skip-to-content link, and screen-reader data tables for every visual chart.

---

## Architecture

### Data Flow

```text
+----------------------------------------------------------------------+
|                      Browser (React 19 + Vite SPA)                   |
|  CleanBreathProvider (Context: language, <html lang>, theme, a11y)   |
|  Hooks: useAirQualityAndPlan, useTrackerState, useLocalStorage,      |
|         useAsync, useDebounce, useOnlineStatus, useAccessibilityPrefs|
|  Lazy Feature Pages wrapped in per-tab <ErrorBoundary> + <Suspense>  |
+--------------------------+-----------------------+-------------------+
                           |                       |
              HTTPS JSON   |                       | HTTPS GET
             (/api/plan,   |                       | (AQI, Geocoding,
              /api/chat,   |                       |  Reverse Lookup)
              /api/community)                      v
                           v          +--------------------------------+
+----------------------------------+  | Open-Meteo & Nominatim APIs    |
|   Express Server (server.ts)     |  | - air-quality-api (Zod-checked)|
| - validateServerEnv() at startup |  | - geocoding-api (item-checked) |
| - Security headers + CSP + HSTS  |  | - nominatim reverse lookup     |
| - Request size & input guards    |  +--------------------------------+
| - Prompt-injection sanitization  |
| - Zod + sanitizer normalization  |
| - GEMINI_API_KEY (server-only)   |
+----------------+-----------------+
                 |
                 | @google/genai SDK (server-side only via geminiClient.ts)
                 v
+----------------------------------+
|        Google Gemini API         |
| - Structured JSON plan output    |
| - Grounded bilingual Q&A         |
| - Community brief generation     |
+----------------------------------+
```

### Folder Map

```text
├── .github/workflows/ci.yml           # CI: install, lint, typecheck, test:coverage, audit, build
├── .husky/pre-commit                  # Pre-commit hook invoking lint-staged
├── server.ts                          # Express API proxy, startup env validation, security headers
├── index.html                         # Strict CSP + Referrer-Policy meta tags & font loading
├── src/
│   ├── constants/                     # UPPER_SNAKE_CASE thresholds, timeouts, URLs, storage keys
│   ├── types/                         # Strict TS interfaces + discriminated union AsyncState<T>
│   ├── i18n/                          # English (en.json), Hindi (hi.json), getCopy() & translate()
│   ├── context/                       # CleanBreathContext provider & safe useCleanBreath() hook
│   ├── hooks/                         # Side-effect & data hooks (AQI/plan, tracker, async, debounce, storage)
│   ├── services/
│   │   ├── httpClient.ts              # Timeout + AbortSignal fetch wrapper & safe JSON parser
│   │   ├── airQuality/                # Open-Meteo AQI/geocoding & Nominatim reverse lookup
│   │   └── gemini/                    # Browser proxy service (geminiApiService) & server SDK client
│   ├── utils/                         # Pure logic: AQI, impact, grounding, schemas (Zod), errors, logger, cn, cache
│   ├── components/
│   │   ├── ui/                        # Reusable primitives: Card, Pill, SectionHeader, IconBadge, Skeleton, EmptyState, ErrorState, ErrorBoundary, Toast
│   │   ├── layout/                    # AppSidebar, AppHeader, AppFooter, MobileBottomNav, AtmosphereBackground
│   │   └── features/                  # Feature modules: onboarding/, plan/, impact/, chat/, community/, about/
│   └── tests/                         # Vitest + RTL + jest-axe suites mirroring utils/, hooks/, services/, context/, components/, integration/
├── SECURITY.md                        # Security policy, threat model & responsible disclosure
├── CONTRIBUTING.md                    # Development workflow, conventions & quality gates
├── CHANGELOG.md                       # Release & refactoring history
└── LICENSE                            # MIT License
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript 6 (`strict: true`), Vite 8, Tailwind CSS 4 |
| Validation & Safety | Zod 4 runtime schemas, custom error hierarchy (`AppError`, `ApiError`, `ValidationError`, `NetworkError`, `RequestAbortError`) |
| Charts & Motion | Recharts 3, Motion (`motion/react`), Lucide React |
| Backend Proxy | Node.js 22, Express 4, `@google/genai` SDK |
| Air Quality Data | Open-Meteo Air Quality & Geocoding HTTPS APIs, OpenStreetMap Nominatim |
| Testing & A11y | Vitest 5, React Testing Library, jsdom, `@vitest/coverage-v8`, `jest-axe` |
| Code Quality | ESLint 10 (`typescript-eslint`, `react`, `react-hooks`, `jsx-a11y`, `simple-import-sort`), Prettier 3, Husky + `lint-staged` |

---

## Coding Conventions

- **Imports & Path Aliases**: Frontend modules import via `@/` aliases (`@/components/ui`, `@/hooks`, `@/services`, `@/utils`, `@/types`, `@/constants`, `@/context`, `@/i18n`), automatically ordered by `eslint-plugin-simple-import-sort`. Server-reachable modules retain explicit relative `.ts` extensions so `node server.ts` runs natively under Node 22 strip-types.
- **Naming**: Components in `PascalCase`, hooks as `useXxx`, constants in `UPPER_SNAKE_CASE`, booleans as `isXxx`/`hasXxx`, descriptive identifiers (no single-letter or vague names).
- **Separation of Concerns**: Feature UI components stay focused on rendering; network I/O, caching, abort lifecycles, and validation live in `src/services/`, `src/hooks/`, and `src/utils/`.
- **Error Handling & Logging**: All failures flow through typed custom errors and `formatFriendlyApiError`, logged via the secret-redacting `logger` utility (`no-console` is enforced everywhere else). Every major tab is wrapped in `<ErrorBoundary>`.
- **Type Safety**: `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, zero `any`, zero non-null `!` assertions (`@typescript-eslint/no-non-null-assertion: error`), and `react/no-array-index-key: error`.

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
| `APP_URL` | Optional | Public HTTPS/HTTP origin where the app is hosted. |
| `PORT` | Optional | Server port (`1..65535`, defaults to `3000`). Validated at startup by `validateServerEnv()`. |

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
| `npm run lint:fix` | Auto-fixes ESLint issues (including import sorting) |
| `npm run format` / `npm run format:check` | Formats or verifies formatting with Prettier |
| `npm run test` | Runs the full Vitest unit, component, a11y, and integration suite |
| `npm run test:watch` | Runs Vitest in interactive watch mode |
| `npm run test:coverage` | Runs all tests with V8 coverage enforcing >= **90%** thresholds |
| `npm run validate` | Runs the full quality gate: `lint && typecheck && test:coverage && build` |

---

## Testing Approach & Coverage

CleanBreath follows a testing pyramid enforced at **90%** across all four V8 metrics (`vitest.config.ts`):

1. **Unit Tests (`src/tests/utils/`)**: Pure domain logic (AQI band boundaries `0`, `50/51`, `500+`, `NaN`; exposure/CO₂ math; profile validation; Zod schemas; error hierarchy; secret-redacting logger; startup env validation; i18n lookup + English fallback; TTL cache + quota failures).
2. **Hook & Context Tests (`src/tests/hooks/`, `src/tests/context/`)**: `useAirQualityAndPlan` (cache hits, offline stale fallback, superseding `AbortController` cancellation, manual AQI), `useTrackerState`, `useAsync`, `useDebounce`, `useLocalStorage`, `useOnlineStatus`, `useAccessibilityPrefs`, and `CleanBreathContext` (`<html lang>` sync & outside-provider error guard).
3. **Service Tests (`src/tests/services/`)**: Mocked `fetch` and mocked `@google/genai` SDK testing success, HTTP `429`/`500`, Zod validation failures, deadline timeouts, and mid-flight `AbortSignal` cancellations.
4. **Component & Accessibility Tests (`src/tests/components/`)**: Onboarding wizard navigation/validation, `AqiGauge`, `ActionCard`, `ImpactTracker`, `ManualAqiModal` (focus trap, `aria-describedby` + `role="alert"`), `EmergencyBanner`, `ErrorBoundary` (EN/HI recovery), reusable UI primitives (`Card`, `Pill`, `SectionHeader`, `Skeleton`, `EmptyState`, `ErrorState`), and `jest-axe` automated accessibility checks across loading, error, empty, and modal-open states.
5. **Integration Tests (`src/tests/integration/`)**: End-to-end landing -> onboarding -> mocked AQI/Gemini API -> severe AQI banner -> bilingual switch -> error retry flow.

### Latest Verified Coverage Summary (`npm run test:coverage`)

| Metric | Measured | Enforced Threshold (`vitest.config.ts`) |
| --- | --- | --- |
| **Statements** | **97.53%** | >= 90% |
| **Branches** | **90.14%** | >= 90% |
| **Functions** | **100.00%** | >= 90% |
| **Lines** | **98.33%** | >= 90% |

- **Test Files**: 22 passed (22 total)
- **Tests**: 96 passed (96 total)
- **CI Pipeline**: `.github/workflows/ci.yml` automatically runs `install`, `lint`, `typecheck`, `test:coverage`, `npm audit --audit-level=high`, and `build` on every push and pull request.

---

## Accessibility (WCAG 2.2 AA)

- **High-Contrast Mode, Text Scaling & `<html lang>` Sync**: Dedicated header controls switch contrast and text scaling, and switching English/Hindi updates `<html lang="en|hi">` automatically.
- **Keyboard, Focus & Form Error Announcements**: Skip-to-main-content link, visible `:focus-visible` outlines, modal focus trapping + `Escape` dismissal, and `aria-invalid` + `aria-describedby` + `role="alert"` on form validation errors.
- **Non-Colour & Screen-Reader Data Tables**: Severity levels combine colour, icons, and text badges; the AQI gauge, 24-hour forecast strip, and all impact charts provide screen-reader `<table>` equivalents.
- **Automated Audits**: Component tests run `jest-axe` assertions across normal, loading, empty, error, and modal states.

---

## Security

See [SECURITY.md](./SECURITY.md) for the full security policy. Key safeguards include:

- **Server-Side Secret Isolation & Startup Env Validation**: `GEMINI_API_KEY` is read exclusively in `server.ts`, validated at startup via `validateServerEnv()`, never bundled into client code, and redacted by `logger`.
- **Strict CSP & Referrer Policy**: Both `index.html` meta tags and Express HTTP headers enforce a strict `Content-Security-Policy`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, and `Strict-Transport-Security` (production).
- **Runtime Schema & Prompt Guardrails**: Zod schemas validate external API payloads, `planSanitizer` normalizes Gemini output, prompt-injection patterns are neutralized server-side, and zero unsafe HTML sinks (`dangerouslySetInnerHTML`, `eval`) are used.
- **Dependency Auditing**: CI executes `npm audit --audit-level=high` on every pull request.

---

## Known Limitations & Disclaimers

- **Not Medical Advice**: CleanBreath provides informational air-quality guidance referencing **WHO 2021 Air Quality Guidelines** and **India CPCB National Air Quality Index (NAQI)** thresholds. It is not a medical diagnostic tool—consult a qualified healthcare professional for symptoms such as shortness of breath, wheezing, or chest pain.
- **Estimated Impact Metrics**: Exposure reductions, CO₂ savings, PM2.5 reductions, and the "If 100 families did this" counter are transparent model-based estimates, with assumptions documented directly inside the Impact page.
- **Local-Only Persistence**: Household profiles, tracker check-ins, and accessibility preferences are stored locally in the browser's `localStorage` and are not synced across devices.
- **Live Data Dependency**: Hyperlocal AQI and forecasts depend on Open-Meteo availability; if network access or geolocation is unavailable, users can enter local AQI manually at any time.

---

## Contributing, Changelog & License

- Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.
- See [CHANGELOG.md](./CHANGELOG.md) for release notes and architectural refactors.
- Licensed under the [MIT License](./LICENSE).
