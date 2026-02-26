import type { Stroke } from "$lib/components/HandwritingInput/types";

type PersistedPoint = {
  x: number;
  y: number;
  pressure: number;
};

export type PersistedStroke = {
  id: string;
  points: PersistedPoint[];
  color: string;
  size: number;
};

export function parseStoredStrokes(raw: unknown): Stroke[] {
  if (!raw) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed
    .filter((stroke): stroke is Stroke => {
      if (!stroke || typeof stroke !== "object") {
        return false;
      }

      const candidate = stroke as Partial<Stroke>;
      return (
        typeof candidate.id === "string" &&
        typeof candidate.color === "string" &&
        typeof candidate.size === "number" &&
        Array.isArray(candidate.points) &&
        candidate.points.every((point) => {
          if (!point || typeof point !== "object") {
            return false;
          }
          const candidatePoint = point as {
            x?: unknown;
            y?: unknown;
            pressure?: unknown;
          };
          return (
            typeof candidatePoint.x === "number" &&
            typeof candidatePoint.y === "number" &&
            typeof candidatePoint.pressure === "number"
          );
        })
      );
    })
    .map((stroke) => ({
      id: stroke.id,
      points: stroke.points.map((point) => ({
        x: point.x,
        y: point.y,
        pressure: point.pressure,
      })),
      color: stroke.color,
      size: stroke.size,
      pathData: typeof stroke.pathData === "string" ? stroke.pathData : undefined,
      maxY: typeof stroke.maxY === "number" ? stroke.maxY : undefined,
    }));
}

export function toPersistedStrokes(strokes: Stroke[]): PersistedStroke[] {
  return strokes.map((stroke) => ({
    id: stroke.id,
    points: stroke.points.map((point) => ({
      x: point.x,
      y: point.y,
      pressure: point.pressure,
    })),
    color: stroke.color,
    size: stroke.size,
  }));
}

export function drawingFingerprint(strokes: Stroke[]): string {
  return JSON.stringify(toPersistedStrokes(strokes));
}

function sampleStrokePoints(stroke: Stroke): Stroke["points"] {
  const step = Math.max(1, Math.ceil(stroke.points.length / 80));
  return stroke.points.filter(
    (_point, index) => index % step === 0 || index === stroke.points.length - 1,
  );
}

export function getDrawingImageBase64(strokes: Stroke[]): string | undefined {
  if (typeof document === "undefined" || strokes.length === 0) {
    return undefined;
  }

  const sampledStrokes = strokes
    .map((stroke) => ({ ...stroke, points: sampleStrokePoints(stroke) }))
    .filter((stroke) => stroke.points.length > 0);

  if (sampledStrokes.length === 0) {
    return undefined;
  }

  const allPoints = sampledStrokes.flatMap((stroke) => stroke.points);
  const minX = Math.min(...allPoints.map((point) => point.x));
  const minY = Math.min(...allPoints.map((point) => point.y));
  const maxX = Math.max(...allPoints.map((point) => point.x));
  const maxY = Math.max(...allPoints.map((point) => point.y));
  const padding = 12;
  const width = Math.max(1, Math.ceil(maxX - minX + padding * 2));
  const height = Math.max(1, Math.ceil(maxY - minY + padding * 2));

  const canvas = document.createElement("canvas");
  canvas.width = width * 2;
  canvas.height = height * 2;

  const context = canvas.getContext("2d");
  if (!context) {
    return undefined;
  }

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(2, 2);
  context.translate(-minX + padding, -minY + padding);

  for (const stroke of sampledStrokes) {
    const [firstPoint, ...restPoints] = stroke.points;
    if (!firstPoint) {
      continue;
    }

    context.beginPath();
    context.strokeStyle = stroke.color;
    context.lineWidth = stroke.size;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.moveTo(firstPoint.x, firstPoint.y);
    for (const point of restPoints) {
      context.lineTo(point.x, point.y);
    }
    context.stroke();
  }

  const data = canvas.toDataURL("image/png").split(",")[1];
  return data || undefined;
}
