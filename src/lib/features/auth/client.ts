import { createAuthClient } from "better-auth/svelte";

const AUTH_BASE_PATH = "/api/auth";

export const authClient = createAuthClient({
  basePath: AUTH_BASE_PATH,
});
