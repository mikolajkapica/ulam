# Ulam

## E2E auth + fixture testing

This repo includes a test-only E2E auth bypass and fixture bootstrap endpoint:

- Auth bypass header: `x-e2e-auth-secret`
- Secret env var: `E2E_AUTH_BYPASS_SECRET`
- Fixture bootstrap endpoint: `POST /api/test/bootstrap`

The bypass only activates when the header value matches `E2E_AUTH_BYPASS_SECRET`.
Without a match, normal Better Auth session handling is used.

### Local setup

1. Copy env files and set the same secret in both places:
   - `.env` -> `E2E_AUTH_BYPASS_SECRET=your-secret`
   - `.dev.vars` -> `E2E_AUTH_BYPASS_SECRET=your-secret`
2. Apply local DB migrations:
   - `bun drizzle-kit generate`
   - `bun wrangler d1 migrations apply ulam-db --local`
3. Run E2E tests:
   - Headless: `bun run e2e`
   - Headed: `bun run e2e:headed`

`bun run e2e` builds the app, starts preview, runs Playwright global setup (which calls `/api/test/bootstrap`), then executes tests.
