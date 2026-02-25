import { request as createRequestContext, type FullConfig } from "playwright/test";
import * as v from "valibot";

const bootstrapResponseSchema = v.object({
  userId: v.string(),
  rootCollectionId: v.string(),
  collectionId: v.string(),
  collectionPath: v.string(),
  sheetId: v.string(),
  sheetSlug: v.string(),
  problemId: v.string(),
});

export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (typeof baseURL !== "string" || baseURL.length === 0) {
    throw new Error("Playwright baseURL is required for E2E bootstrap.");
  }

  const secret = process.env.E2E_AUTH_BYPASS_SECRET;
  if (!secret) {
    throw new Error(
      "E2E_AUTH_BYPASS_SECRET must be set before running Playwright tests.",
    );
  }

  const requestContext = await createRequestContext.newContext({
    baseURL,
    extraHTTPHeaders: {
      "x-e2e-auth-secret": secret,
    },
  });

  const response = await requestContext.post("/api/test/bootstrap", {
    data: {},
  });

  if (!response.ok()) {
    const responseBody = (await response.text()).slice(0, 500);
    throw new Error(
      `Fixture bootstrap failed with ${response.status()}: ${responseBody}`,
    );
  }

  const jsonBody = await response.json();
  const parsed = v.safeParse(bootstrapResponseSchema, jsonBody);
  if (!parsed.success) {
    throw new Error("Fixture bootstrap returned an invalid payload.");
  }

  await requestContext.dispose();
}
