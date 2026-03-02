import { env } from "$env/dynamic/private";

export type AuthEnv = {
  BETTER_AUTH_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
};

function readRequiredAuthEnv(name: keyof AuthEnv): string {
  const value = env[name];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required auth environment variable: ${name}`);
  }

  return value;
}

export function getAuthEnv(): AuthEnv {
  return {
    BETTER_AUTH_SECRET: readRequiredAuthEnv("BETTER_AUTH_SECRET"),
    GOOGLE_CLIENT_ID: readRequiredAuthEnv("GOOGLE_CLIENT_ID"),
    GOOGLE_CLIENT_SECRET: readRequiredAuthEnv("GOOGLE_CLIENT_SECRET"),
    GITHUB_CLIENT_ID: readRequiredAuthEnv("GITHUB_CLIENT_ID"),
    GITHUB_CLIENT_SECRET: readRequiredAuthEnv("GITHUB_CLIENT_SECRET"),
  };
}
