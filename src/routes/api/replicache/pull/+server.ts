import { error, json } from "@sveltejs/kit";
import type { RequestHandler } from "@sveltejs/kit";
import type { PullResponseV1 } from "replicache";
import * as v from "valibot";
import { REPLICACHE_SCHEMA_VERSION } from "$lib/mutators";
import { buildPullResponseForUser } from "$lib/features/sync/server/replicache";

const pullRequestSchema = v.object({
  pullVersion: v.number(),
  schemaVersion: v.string(),
  profileID: v.string(),
  clientGroupID: v.string(),
  cookie: v.unknown(),
});

function getUserIdOrThrow(locals: App.Locals) {
  const userId = locals.user?.id;
  if (!userId) {
    throw error(401, "Authentication required");
  }

  return userId;
}

export const POST: RequestHandler = async ({ request, locals }) => {
  const userId = getUserIdOrThrow(locals);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = v.safeParse(pullRequestSchema, body);
  if (!parsed.success) {
    return json({ error: "Invalid pull payload" }, { status: 400 });
  }

  const pullRequest = parsed.output;

  if (pullRequest.pullVersion !== 1) {
    return json({
      error: "VersionNotSupported",
      versionType: "pull",
    });
  }

  if (pullRequest.schemaVersion !== REPLICACHE_SCHEMA_VERSION) {
    return json({
      error: "VersionNotSupported",
      versionType: "schema",
    });
  }

  const response: PullResponseV1 = await buildPullResponseForUser({
    userId,
    cookie: pullRequest.cookie,
  });
  return json(response, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
};
