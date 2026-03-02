import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { sveltekitCookies } from "better-auth/svelte-kit";
import type { RequestEvent } from "@sveltejs/kit";
import { getDb } from "$lib/server/db";
import {
  AUTH_ACCOUNT_LINKING,
  AUTH_DB_PROVIDER,
  buildSocialProviders,
  getTrustedProviders,
} from "$lib/features/auth/server/config";
import { getAuthEnv } from "$lib/features/auth/server/env";

export function createAuth(event: RequestEvent) {
  const authEnv = getAuthEnv();
  const socialProviders = buildSocialProviders(authEnv);

  return betterAuth({
    secret: authEnv.BETTER_AUTH_SECRET,
    baseURL: event.url.origin,
    database: drizzleAdapter(getDb(), {
      provider: AUTH_DB_PROVIDER,
    }),
    socialProviders,
    account: {
      accountLinking: {
        ...AUTH_ACCOUNT_LINKING,
        trustedProviders: getTrustedProviders(socialProviders),
      },
    },
    plugins: [sveltekitCookies(() => event)],
  });
}
