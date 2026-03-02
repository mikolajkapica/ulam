**Pattern scan (billing folder)**
- `hooks`: none found in `src/lib/features/billing`.
- `api.post`: none found in `src/lib/features/billing`.
- `db.update`: present in [`subscription-repository.ts:115`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/subscription-repository.ts:115).
- Manual versioning: no explicit version counter; only `createdAt`/`updatedAt` timestamps (for example [`subscription-repository.ts:108`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/subscription-repository.ts:108)).

**1. Data models currently being synced**
- Persistent synced model: `subscription` table (`id`, `userId`, `stripeCustomerId`, `stripeSubscriptionId`, `stripePriceId`, `status`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `createdAt`, `updatedAt`) in [`auth.ts:15`](C:/Users/mkapica/Desktop/ulam/src/lib/server/db/schema/auth.ts:15).
- Upstream source feeding that model: Stripe `Checkout.Session` / `Subscription` events mapped in [`webhook.ts:48`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts:48) and handled in [`webhook.ts:71`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts:71).
- UI-facing derived read model: `BillingSummary` (`status`, `currentPeriodEnd`, `isActiveSubscription`) from [`service.ts:69`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts:69) and used in [`user-menu.svelte:31`](C:/Users/mkapica/Desktop/ulam/src/routes/app/%5B...collectionPath%5D/components/user-menu.svelte:31).

**2. Every Mutation/Action**
- `createStripeCheckoutSession` command in [`api.remote.ts:31`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/api.remote.ts:31) -> calls service action [`service.ts:82`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts:82) -> writes `pending_checkout` via `upsertSubscription` at [`service.ts:129`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts:129).
- `createStripePortalSession` command in [`api.remote.ts:35`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/api.remote.ts:35) -> service action [`service.ts:142`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/service.ts:142) (no DB mutation here).
- `upsertSubscription` write primitive in [`subscription-repository.ts:85`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/subscription-repository.ts:85) performs insert/update.
- `processWebhookEvent` action in [`webhook.ts:71`](C:/Users/mkapica/Desktop/ulam/src/lib/features/billing/server/webhook.ts:71) handles:
  - `checkout.session.completed`
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  All funnel into `upsertSubscription`.

**3. How UI subscribes to changes**
- There is no real-time subscription hook for billing changes (no Replicache/live query/WebSocket pattern in billing files).
- UI fetches on demand when menu opens: `onOpenChange -> loadBillingSummary -> getBillingSummary()` in [`user-menu.svelte:154`](C:/Users/mkapica/Desktop/ulam/src/routes/app/%5B...collectionPath%5D/components/user-menu.svelte:154) and [`user-menu.svelte:189`](C:/Users/mkapica/Desktop/ulam/src/routes/app/%5B...collectionPath%5D/components/user-menu.svelte:189).
- UI keeps a single-flight promise (`billingSummaryPromise`) and localStorage fallback cache (`LAST_BILLING_SUMMARY_KEY`) in [`user-menu.svelte:63`](C:/Users/mkapica/Desktop/ulam/src/routes/app/%5B...collectionPath%5D/components/user-menu.svelte:63) and [`user-menu.svelte:32`](C:/Users/mkapica/Desktop/ulam/src/routes/app/%5B...collectionPath%5D/components/user-menu.svelte:32).

**4. Replicache Migration Target list (for this folder)**
- Target entity: `billing/subscription` (key by `userId`, payload mirrors `subscription` table + derived flags).
- Target write paths to migrate: `upsertSubscription` calls from checkout flow and Stripe webhook flow.
- Keep as RPC/side-effect actions: `createStripeCheckoutSession` and `createStripePortalSession` (they create external Stripe sessions/URLs), but follow with Replicache invalidation/poke.
- Replace UI pull-on-open + localStorage cache with Replicache subscription reads for billing status.
- Add explicit sync version field (monotonic `version`/`lastMutationId`-compatible metadata), since current implementation only has timestamps.
