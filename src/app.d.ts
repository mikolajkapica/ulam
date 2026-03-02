/// <reference types="@cloudflare/workers-types" />
import type { Session, User } from "better-auth";

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  const __BUILD_GIT_HASH__: string;
  const __BUILD_GIT_COMMIT_NAME__: string;

  namespace App {
    interface Locals {
      session?: Session;
      user?: User;
    }
    interface Platform {
      env?: {
        DB?: D1Database;
        UPLOADS?: R2Bucket;
      };
      context?: {
        waitUntil?: (promise: Promise<unknown>) => void;
      };
    }
  }
}

export {};
