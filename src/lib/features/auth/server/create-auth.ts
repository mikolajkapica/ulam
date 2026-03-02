import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { sveltekitCookies } from "better-auth/svelte-kit";
import type { RequestEvent } from "@sveltejs/kit";
import { getDb } from "$lib/server/db";
import {
  buildAccountConfig,
  buildSocialProviders,
  getTrustedProviders,
} from "$lib/features/auth/server/config";
import { getAuthEnv } from "$lib/features/auth/server/env";
import { AUTH_DB_PROVIDER } from "$lib/features/auth/shared/constants";

const authEnv = getAuthEnv();
const socialProviders = buildSocialProviders(authEnv);
const trustedProviders = getTrustedProviders();
const accountConfig = buildAccountConfig(trustedProviders);

export function createAuth(event: RequestEvent) {
  return betterAuth({
    secret: authEnv.BETTER_AUTH_SECRET,
    baseURL: event.url.origin,
    database: drizzleAdapter(getDb(), {
      provider: AUTH_DB_PROVIDER,
    }),
    socialProviders,
    account: {
      ...accountConfig,
    },
    plugins: [sveltekitCookies(() => event)],
  });
}
