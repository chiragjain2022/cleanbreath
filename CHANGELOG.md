# Changelog

All notable changes to **CleanBreath** are documented in this file.

## [2.0.0] — Code-Quality, Architecture, Security & Coverage Refactor

### Architecture & Modularity
- Reorganised `src/` into a feature-based architecture with `index.ts` barrel exports and `@/*` path aliases:
  - `src/components/ui/` (`Card`, `Pill`, `SectionHeader`, `IconBadge`, `Skeleton`, `PageLoadingSkeleton`, `EmptyState`, `ErrorState`, `ErrorBoundary`, `ToastSystem`, `EmptyStateIllustration`, `VisualPrimitives`)
  - `src/components/layout/` (`AppSidebar`, `AppHeader`, `AppFooter`, `MobileBottomNav`, `AtmosphereBackground`, `navItems`)
  - `src/components/features/{onboarding,plan,impact,chat,community,about}/`
  - `src/services/{httpClient.ts,airQuality/,gemini/}` (keeping server-only `@google/genai` SDK isolated in `src/services/gemini/geminiClient.ts`)
  - `src/context/CleanBreathContext.tsx` (with safe `useCleanBreath()` consumer hook that throws outside provider)
  - `src/hooks/` (`useAirQualityAndPlan`, `useTrackerState`, `useAsync`, `useDebounce`, `useLocalStorage`, `useOnlineStatus`, `useAccessibilityPrefs`)
  - `src/types/{profile,airQuality,plan,community,async,index}.ts` and `src/constants/{aqi,api,storage,index}.ts`
  - `src/tests/{utils,hooks,services,context,components,integration}/`
- Removed legacy dead/duplicate files (`src/types.ts`, `src/services/api.ts`, `src/services/geminiClient.ts`, `src/utils/i18n.ts`).

### Type Safety, Error Handling & Tooling
- Enabled `"strict": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`, and `"noImplicitReturns": true` in `tsconfig.json`.
- Added discriminated union `AsyncState<T>`, Zod runtime schemas (`src/utils/schemas.ts`), typed custom errors (`AppError`, `ApiError`, `ValidationError`, `NetworkError`, `RequestAbortError`), `cn()` class helper, and secret-redacting structured `logger` utility (`src/utils/logger.ts`).
- Upgraded ESLint with `eslint-plugin-react`, `eslint-plugin-simple-import-sort`, `react/no-array-index-key: error`, `@typescript-eslint/no-non-null-assertion: error`, and `no-console: error` — passing with zero warnings.
- Added `lint:fix` and `validate` npm scripts plus `.husky/pre-commit` with `lint-staged`.

### Security, Accessibility & Testing
- Added strict `Content-Security-Policy` and `Referrer-Policy: no-referrer` meta tags in `index.html`, `Referrer-Policy: no-referrer` HTTP header and `validateServerEnv()` startup validation in `server.ts`, and `npm audit --audit-level=high` in `.github/workflows/ci.yml`.
- Wired `aria-invalid` + `aria-describedby` + `role="alert"` on form validation errors (`ManualAqiModal`), automatic `<html lang>` updates on language switch (`CleanBreathContext`), and screen-reader `<table>` data tables on `ForecastChart` (matching `AqiGauge` and all impact charts).
- Raised Vitest V8 coverage thresholds to **90%** across statements, branches, functions, and lines — verified at **97.53% statements / 90.14% branches / 100% functions / 98.33% lines** across **22 test files (96 tests)**.

## [1.1.0] — Testing, Accessibility & Security Hardening
- Added Vitest + React Testing Library + `jest-axe` test suite, CI workflow, WCAG 2.2 AA High-Contrast & Large-Text modes, screen-reader data tables, and security hardening.

## [1.0.0] — Initial CleanBreath Release
- Launched bilingual (English / Hindi) live AQI dashboard, 6-step onboarding wizard, personalised Gemini action plans, Ask CleanBreath grounded chat, Impact Tracker, Community Mode, and About & Methodology page.
