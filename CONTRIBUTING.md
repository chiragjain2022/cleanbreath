# Contributing to CleanBreath

Thank you for helping improve CleanBreath for families and communities navigating winter smog and urban air pollution.

## Getting Started

1. Fork the repository and create a topic branch from `main`.
2. Copy `.env.example` to `.env` and add your server-side `GEMINI_API_KEY`.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the local full-stack development server (Express + Vite on port 3000):
   ```bash
   npm run dev
   ```

## Architecture & Code Standards

- **Feature-Based Structure**:
  - Reusable UI primitives go in `src/components/ui/`.
  - App shell chrome goes in `src/components/layout/`.
  - Domain views live under `src/components/features/{onboarding,plan,impact,chat,community,about}/`.
  - Pure logic lives in `src/utils/`, network clients in `src/services/{airQuality,gemini}/`, side-effect hooks in `src/hooks/`, shared context in `src/context/`, constants in `src/constants/`, and types in `src/types/`.
- **Barrel Exports & Path Aliases**: Export public folder APIs from `index.ts` and import frontend modules using `@/` path aliases (e.g., `@/components/ui`, `@/hooks`, `@/services`). Server-reachable modules keep explicit relative `.ts` extensions so `node server.ts` runs natively.
- **Strict TypeScript**: `strict: true`, `noUnusedLocals`, `noUnusedParameters`, and `noImplicitReturns` are enabled. Avoid `any` and non-null `!` assertions. Provide explicit return types on exported functions and JSDoc on exported symbols.
- **Error Handling & Logging**: Use typed custom errors (`ApiError`, `ValidationError`, `NetworkError`, `RequestAbortError`) and log via `logger` from `@/utils/logger` (never raw `console.*`). Never swallow errors silently.
- **Internationalization (i18n)**: Put all user-facing strings in both `src/i18n/en.json` and `src/i18n/hi.json`.
- **Accessibility (WCAG 2.2 AA)**: Maintain semantic landmarks, one `<h1>` per view, keyboard focus visibility, `44px` minimum touch targets, `aria-describedby` + `role="alert"` for form errors, `<html lang>` sync, and screen-reader data tables for every chart and gauge.
- **Safety First**: Never advise burning any material (including incense/dhoop/wood/leaves) and never recommend face masks for infants under 2 years old. Always label exposure/CO₂ numbers as estimates and never make medical diagnoses.

## Pre-Commit Hooks & Pre-PR Verification

A lightweight `.husky/pre-commit` hook runs `lint-staged` (ESLint `--fix` + Prettier) on staged files. Before opening a pull request, run the single validation command:

```bash
npm run validate
```

`npm run validate` executes:

```bash
npm run lint          # ESLint with --max-warnings=0 and import-sort enforcement
npm run typecheck     # Strict TypeScript compilation check
npm run test:coverage # Vitest + RTL + jest-axe (>= 90% statements, branches, functions, lines)
npm run build         # Production Vite bundle verification
```

All tests must pass, ESLint must report zero warnings, and coverage must meet or exceed the 90% thresholds in `vitest.config.ts`.
