import { json } from "@sveltejs/kit";
import type { RequestHandler } from "@sveltejs/kit";
import type { PullResponseV1 } from "replicache";
import * as v from "valibot";
import { buildPullResponseForUser } from "$lib/features/sync/server/replicache";
import {
  getReplicacheUserIdOrThrow,
  parseJsonBody,
  parsePayload,
  validateRequestVersions,
} from "$lib/features/sync/server/http";

const pullRequestSchema = v.object({
  pullVersion: v.number(),
  schemaVersion: v.string(),
  profileID: v.string(),
  clientGroupID: v.string(),
  cookie: v.unknown(),
});

export const POST: RequestHandler = async ({ request, locals }) => {
  const userId = getReplicacheUserIdOrThrow(locals);

  const jsonBody = await parseJsonBody(request);
  if (!jsonBody.success) {
    return jsonBody.response;
  }

  const parsedPayload = parsePayload(pullRequestSchema, jsonBody.body, "pull");
  if (!parsedPayload.success) {
    return parsedPayload.response;
  }

  const pullRequest = parsedPayload.output;
  const versionError = validateRequestVersions({
    requestVersion: pullRequest.pullVersion,
    expectedRequestVersion: 1,
    requestVersionType: "pull",
    schemaVersion: pullRequest.schemaVersion,
  });
  if (versionError) {
    return versionError;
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
