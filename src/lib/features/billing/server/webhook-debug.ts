export function redactSecret(secret: string) {
  if (secret.length <= 10) {
    return `len=${secret.length}`;
  }

  return `${secret.slice(0, 6)}...${secret.slice(-4)} (len=${secret.length})`;
}

export function getSignatureDebugInfo(signature: string | null) {
  if (!signature) {
    return {
      present: false,
      length: 0,
      timestamp: null as string | null,
      v1Count: 0,
      preview: null as string | null,
    };
  }

  const parts = signature.split(",");
  const timestampPart = parts.find((part) => part.startsWith("t="));
  const v1Count = parts.filter((part) => part.startsWith("v1=")).length;

  return {
    present: true,
    length: signature.length,
    timestamp: timestampPart?.slice(2) ?? null,
    v1Count,
    preview: signature.slice(0, 20),
  };
}

export function getPayloadDebugInfo(payload: string) {
  try {
    const parsed = JSON.parse(payload) as {
      id?: string;
      type?: string;
      livemode?: boolean;
      created?: number;
    };

    return {
      bytes: payload.length,
      parseOk: true,
      eventId: typeof parsed.id === "string" ? parsed.id : null,
      eventType: typeof parsed.type === "string" ? parsed.type : null,
      livemode: typeof parsed.livemode === "boolean" ? parsed.livemode : null,
      created: typeof parsed.created === "number" ? parsed.created : null,
    };
  } catch {
    return {
      bytes: payload.length,
      parseOk: false,
      eventId: null,
      eventType: null,
      livemode: null,
      created: null,
    };
  }
}
