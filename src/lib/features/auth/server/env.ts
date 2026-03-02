import { env } from "$env/dynamic/private";

const REQUIRED_AUTH_ENV_KEYS = [
  "BETTER_AUTH_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
] as const;

type RequiredAuthEnvKey = (typeof REQUIRED_AUTH_ENV_KEYS)[number];

export type AuthEnv = Record<RequiredAuthEnvKey, string>;

function readRequiredAuthEnv(name: RequiredAuthEnvKey): string {
  const value = env[name];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required auth environment variable: ${name}`);
  }

  return value;
}

export function getAuthEnv(): AuthEnv {
  const entries = REQUIRED_AUTH_ENV_KEYS.map((key) => [
    key,
    readRequiredAuthEnv(key),
  ]);

  return Object.fromEntries(entries) as AuthEnv;
}
