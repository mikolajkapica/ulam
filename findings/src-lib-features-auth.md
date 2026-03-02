1. In [`server/initializer.ts:8`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts:8), rename `createAuthInitializer` to `createAuth` and rename the file to `server/create-auth.ts` (or `server/auth.ts`) so the API reflects what it actually does (builds an auth instance, not an initializer object).

2. In [`server/initializer.ts:4`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts:4), remove `getRequestEvent` from this module and pass `event` into `createAuth(event)`; use `event.url.origin` and `sveltekitCookies(() => event)` to make request dependency explicit and easier to test.

3. In [`server/initializer.ts:10`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts:10), replace direct `env.*` access and `!` assertions with a local `getAuthEnv()`/`validateAuthEnv()` helper in `features/auth/server` that throws clear startup errors for missing `BETTER_AUTH_SECRET`, `GOOGLE_*`, and `GITHUB_*`.

4. In [`server/initializer.ts:15`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts:15) and [`server/initializer.ts:28`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts:28), remove provider duplication by deriving `trustedProviders` from the `socialProviders` keys (single source of truth for provider names).

5. In [`server/initializer.ts`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/server/initializer.ts), split static auth config from request-time config: move static pieces (`socialProviders`, account-linking policy, db provider constant) into `server/config.ts`, and keep only request-bound values (`baseURL`, cookies plugin) in the factory.

6. In [`client.ts:3`](C:/Users/mkapica/Desktop/ulam/src/lib/features/auth/client.ts:3), decide on one pattern: either keep this wrapper and centralize all client-side auth options here, or remove it and import `createAuthClient()` directly at call sites to eliminate a pass-through file.
