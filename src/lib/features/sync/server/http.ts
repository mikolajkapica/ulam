import { error, json } from "@sveltejs/kit";
import * as v from "valibot";
import { REPLICACHE_SCHEMA_VERSION } from "$lib/mutators";

type VersionType = "pull" | "push" | "schema";

type JsonParseResult =
  | {
      success: true;
      body: unknown;
    }
  | {
      success: false;
      response: Response;
    };

type ValidationResult<T> =
  | {
      success: true;
      output: T;
    }
  | {
      success: false;
      response: Response;
    };

export function getReplicacheUserIdOrThrow(locals: App.Locals) {
  const userId = locals.user?.id;
  if (!userId) {
    throw error(401, "Authentication required");
  }

  return userId;
}

export async function parseJsonBody(request: Request): Promise<JsonParseResult> {
  try {
    return {
      success: true,
      body: await request.json(),
    };
  } catch {
    return {
      success: false,
      response: json({ error: "Invalid JSON body" }, { status: 400 }),
    };
  }
}

export function parsePayload<T>(
  schema: v.BaseSchema<unknown, T, v.BaseIssue<unknown>>,
  body: unknown,
  payloadName: string,
): ValidationResult<T> {
  const parsed = v.safeParse(schema, body);
  if (!parsed.success) {
    return {
      success: false,
      response: json({ error: `Invalid ${payloadName} payload` }, { status: 400 }),
    };
  }

  return {
    success: true,
    output: parsed.output,
  };
}

export function validateRequestVersions(input: {
  requestVersion: number;
  expectedRequestVersion: number;
  requestVersionType: Exclude<VersionType, "schema">;
  schemaVersion: string;
}): Response | null {
  if (input.requestVersion !== input.expectedRequestVersion) {
    return versionNotSupportedResponse(input.requestVersionType);
  }

  if (input.schemaVersion !== REPLICACHE_SCHEMA_VERSION) {
    return versionNotSupportedResponse("schema");
  }

  return null;
}

function versionNotSupportedResponse(versionType: VersionType): Response {
  return json({
    error: "VersionNotSupported",
    versionType,
  });
}
