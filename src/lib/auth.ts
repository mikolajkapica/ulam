import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { sveltekitCookies } from "better-auth/svelte-kit";
import { passkey } from "@better-auth/passkey";
import { getRequestEvent } from "$app/server";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import * as schema from "$lib/server/db/schema";

const runtimeEnv = env as {
  DB: D1Database;
  BETTER_AUTH_URL?: string;
  BETTER_AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
};
const db = drizzle(runtimeEnv.DB);

export const auth = betterAuth({
  appName: "Ulam",
  baseURL: runtimeEnv.BETTER_AUTH_URL ?? process.env.BETTER_AUTH_URL,
  secret:
    runtimeEnv.BETTER_AUTH_SECRET ??
    process.env.BETTER_AUTH_SECRET ??
    process.env.AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: {
      ...schema,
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
      rpID: "localhost",
      rpName: "Ulam",
      origin:
        runtimeEnv.BETTER_AUTH_URL ??
        process.env.BETTER_AUTH_URL ??
        "http://localhost:5173",
    }),
    sveltekitCookies(getRequestEvent),
  ],
});
