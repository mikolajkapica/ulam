/// <reference types="@cloudflare/workers-types" />

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  type AppAuthSession = Record<string, unknown> & {
    id?: string;
    userId?: string;
  };

  type AppAuthUser = Record<string, unknown> & {
    id?: string;
    email?: string;
    name?: string;
    image?: string | null;
  };

  namespace App {
    // interface Error {}
    interface Locals {
      db: D1Database;
      session?: AppAuthSession | null;
      user?: AppAuthUser | null;
    }
    // interface PageData {}
    // interface PageState {}
    interface Platform {
      env?: {
        DB?: D1Database;
        UPLOADS?: R2Bucket;
        BETTER_AUTH_URL?: string;
        STRIPE_SECRET_KEY?: string;
        STRIPE_WEBHOOK_SECRET?: string;
        STRIPE_SUBSCRIPTION_PRICE_ID?: string;
        STRIPE_BILLING_PORTAL_CONFIGURATION_ID?: string;
        E2E_AUTH_BYPASS_SECRET?: string;
      };
      context?: {
        waitUntil?: (promise: Promise<unknown>) => void;
      };
    }
  }
}

export {};
