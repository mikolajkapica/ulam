import { createAuthClient } from "better-auth/svelte";
import { AUTH_BASE_PATH } from "$lib/features/auth/shared/constants";

export const authClient = createAuthClient({
  basePath: AUTH_BASE_PATH,
});
