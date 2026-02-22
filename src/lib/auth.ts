import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { sveltekitCookies } from "better-auth/svelte-kit";
import { passkey } from "@better-auth/passkey";
import { getRequestEvent } from "$app/server";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "$lib/server/db/schema";

type RuntimeEnv = {
  DB?: D1Database;
  BETTER_AUTH_URL?: string;
  BETTER_AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
};

const getRpId = (origin: string) => {
  try {
    return new URL(origin).hostname;
  } catch {
    return "localhost";
  }
};

export const createAuth = () => {
  const event = getRequestEvent();
  const runtimeEnv = (event.platform?.env as RuntimeEnv | undefined) ?? {};
  const dbSource = event.locals.db ?? runtimeEnv.DB;
  if (!dbSource) {
    throw new Error("D1 database not available for auth initialization.");
  }

  const origin =
    runtimeEnv.BETTER_AUTH_URL ??
    process.env.BETTER_AUTH_URL ??
    "http://localhost:5173";

  return betterAuth({
    appName: "Ulam",
    baseURL: origin,
    secret:
      runtimeEnv.BETTER_AUTH_SECRET ??
      process.env.BETTER_AUTH_SECRET ??
      process.env.AUTH_SECRET,
    database: drizzleAdapter(drizzle(dbSource), {
      provider: "sqlite",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
        passkey: schema.passkeys,
      },
    }),
    socialProviders: {
      google: {
        clientId:
          runtimeEnv.GOOGLE_CLIENT_ID ?? process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret:
          runtimeEnv.GOOGLE_CLIENT_SECRET ??
          process.env.GOOGLE_CLIENT_SECRET ??
          "",
      },
      github: {
        clientId:
          runtimeEnv.GITHUB_CLIENT_ID ?? process.env.GITHUB_CLIENT_ID ?? "",
        clientSecret:
          runtimeEnv.GITHUB_CLIENT_SECRET ??
          process.env.GITHUB_CLIENT_SECRET ??
          "",
      },
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google", "github"],
        allowDifferentEmails: false,
      },
    },
    plugins: [
      passkey({
        rpID: getRpId(origin),
        rpName: "Ulam",
        origin,
      }),
      sveltekitCookies(getRequestEvent),
    ],
  });
};
