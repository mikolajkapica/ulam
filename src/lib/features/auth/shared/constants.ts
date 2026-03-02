export const AUTH_BASE_PATH = "/api/auth";

export const AUTH_DB_PROVIDER = "sqlite" as const;

export const AUTH_ACCOUNT_LINKING_DEFAULTS = {
  enabled: true,
  allowDifferentEmails: false,
} as const;

export const AUTH_SOCIAL_PROVIDER_IDS = [
  "google",
  "github",
] as const;

export type AuthSocialProviderId = (typeof AUTH_SOCIAL_PROVIDER_IDS)[number];
