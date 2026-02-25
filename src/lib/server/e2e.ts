// Test-only E2E auth and fixture constants.
export const E2E_AUTH_SECRET_HEADER = "x-e2e-auth-secret";

export const E2E_USER = Object.freeze({
  id: "e2e-user",
  email: "e2e@ulam.test",
  name: "E2E User",
  image: null,
});

export const E2E_SESSION = Object.freeze({
  id: "e2e-session",
  userId: E2E_USER.id,
  token: "e2e-session-token",
});

export const E2E_FIXTURES = Object.freeze({
  createdAt: 1_704_067_200_000, // 2024-01-01T00:00:00.000Z
  collection: {
    id: "e2e-collection",
    name: "E2E Fixtures",
    path: "e2e-fixtures",
    colorHue: 210,
  },
  sheet: {
    id: "e2e-sheet",
    name: "E2E Smoke Sheet",
    slug: "e2e-smoke-sheet",
    state: "ready",
  },
  problem: {
    id: "e2e-problem",
    statement: "Solve: 2 + 2 = ?",
    state: "solved",
  },
});

type RuntimeEnv = App.Platform["env"] | undefined;

function getConfiguredBypassSecret(runtimeEnv: RuntimeEnv) {
  const candidate =
    runtimeEnv?.E2E_AUTH_BYPASS_SECRET ?? process.env.E2E_AUTH_BYPASS_SECRET;
  return typeof candidate === "string" && candidate.length > 0
    ? candidate
    : null;
}

export function isE2EAuthBypassRequest(
  headers: Headers,
  runtimeEnv: RuntimeEnv,
) {
  const configuredSecret = getConfiguredBypassSecret(runtimeEnv);
  if (!configuredSecret) {
    return false;
  }

  const providedSecret = headers.get(E2E_AUTH_SECRET_HEADER);
  if (!providedSecret) {
    return false;
  }

  return providedSecret === configuredSecret;
}
