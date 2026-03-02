import type { AuthEnv } from "$lib/features/auth/server/env";
import {
  AUTH_ACCOUNT_LINKING_DEFAULTS,
  AUTH_SOCIAL_PROVIDER_IDS,
  type AuthSocialProviderId,
} from "$lib/features/auth/shared/constants";

const SOCIAL_PROVIDER_ENV_KEYS: Record<
  AuthSocialProviderId,
  {
    clientId: keyof AuthEnv;
    clientSecret: keyof AuthEnv;
  }
> = {
  google: {
    clientId: "GOOGLE_CLIENT_ID",
    clientSecret: "GOOGLE_CLIENT_SECRET",
  },
  github: {
    clientId: "GITHUB_CLIENT_ID",
    clientSecret: "GITHUB_CLIENT_SECRET",
  },
};

export type AuthSocialProviders = Record<
  AuthSocialProviderId,
  {
    clientId: string;
    clientSecret: string;
  }
>;

export function buildSocialProviders(authEnv: AuthEnv) {
  const providers = {} as AuthSocialProviders;

  for (const providerId of AUTH_SOCIAL_PROVIDER_IDS) {
    const envKeys = SOCIAL_PROVIDER_ENV_KEYS[providerId];
    providers[providerId] = {
      clientId: authEnv[envKeys.clientId],
      clientSecret: authEnv[envKeys.clientSecret],
    };
  }

  return providers;
}

export function getTrustedProviders() {
  return [...AUTH_SOCIAL_PROVIDER_IDS];
}

export function buildAccountConfig(trustedProviders: readonly string[]) {
  return {
    accountLinking: {
      ...AUTH_ACCOUNT_LINKING_DEFAULTS,
      trustedProviders: [...trustedProviders],
    },
  };
}
