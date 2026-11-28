# Security Policy

## Supported Versions

CleanBreath is actively maintained on the `main` branch. Security fixes are applied directly to the latest commit.

## Security Architecture & Safeguards

- **Server-Side Secrets Only**: `GEMINI_API_KEY` is read exclusively from server-side `process.env` in `src/services/geminiClient.ts` and `server.ts`. It is never bundled into client JavaScript, never logged, and redacted from upstream error payloads.
- **Input & Output Validation**:
  - All untrusted user inputs (city queries, organisation names, chat prompts) are stripped of control characters and length-clamped via `sanitizeUserInput`.
  - User-provided strings interpolated into Gemini prompts are wrapped in explicit XML boundaries with anti-injection instructions so untrusted text cannot override system safety rules.
  - All structured AI JSON responses are defensively parsed (`parseJsonLenient`) and schema-normalized (`normalizeCleanBreathPlan`, `normalizeCommunityPlan`) before rendering.
  - Zero use of `dangerouslySetInnerHTML`, `innerHTML`, or `eval`.
  - Grounding source links are validated strictly against `http:` / `https:` schemes (`isSafeHttpUrl`), and all external links enforce `rel="noopener noreferrer"`.
- **HTTP Security Headers**: `server.ts` disables `X-Powered-By` and sets `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy`.
- **HTTPS-Only External APIs**: All Open-Meteo and Nominatim requests use HTTPS endpoints centralized in `src/constants/index.ts`.
- **Local Privacy & Data Erasure**: Household profiles, tracker history, and cached plans remain in browser `localStorage` and can be permanently erased at any time via **About & Methodology → Clear my data**.
- **Pinned Dependencies**: All direct runtime and development dependencies in `package.json` are pinned to exact versions and audited with `bun audit` / `npm audit`.

## Reporting a Vulnerability

If you discover a security vulnerability in CleanBreath, please do **not** open a public issue with exploit details. Instead:

1. Contact the project maintainers privately via the repository's Security Advisories tab (or email the maintainer directly).
2. Include a clear description of the issue, reproduction steps, and potential impact.
3. Expect an initial acknowledgement within 48 hours and a remediation plan once verified.
