import type { AuthEnv } from "$lib/features/auth/server/env";

export const AUTH_DB_PROVIDER = "sqlite" as const;

export const AUTH_ACCOUNT_LINKING = {
  enabled: true,
  allowDifferentEmails: false,
} as const;

export function buildSocialProviders(authEnv: AuthEnv) {
  return {
    google: {
      clientId: authEnv.GOOGLE_CLIENT_ID,
      clientSecret: authEnv.GOOGLE_CLIENT_SECRET,
    },
    github: {
      clientId: authEnv.GITHUB_CLIENT_ID,
      clientSecret: authEnv.GITHUB_CLIENT_SECRET,
    },
  };
}

export function getTrustedProviders(
  socialProviders: ReturnType<typeof buildSocialProviders>,
) {
  return Object.keys(socialProviders) as Array<keyof typeof socialProviders>;
}
