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

## Code Standards

- **Strict TypeScript**: Avoid `any`. Keep shared interfaces in `src/types` and shared constants in `src/constants`.
- **Internationalization (i18n)**: Put all user-facing strings in both `src/i18n/en.json` and `src/i18n/hi.json`.
- **Accessibility (WCAG 2.2 AA)**: Maintain semantic landmarks, one `<h1>` per view, keyboard focus visibility, `44px` minimum touch targets, `aria-live` async updates, and text alternatives for visualisations.
- **Safety First**: Never advise burning any material (including incense/dhoop/wood/leaves) and never recommend face masks for infants under 2 years old. Always label exposure/CO₂ numbers as estimates and never make medical diagnoses.

## Pre-PR Verification Checklist

Run all checks locally before opening a pull request:

```bash
npm run lint
npm run typecheck
npm run test:coverage
npm run build
```

All tests must pass, ESLint must report zero warnings, and test coverage must stay above the configured thresholds in `vitest.config.ts`.
