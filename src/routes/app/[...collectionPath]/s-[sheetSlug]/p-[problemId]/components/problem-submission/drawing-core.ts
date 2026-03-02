import { getStroke } from "perfect-freehand";

export type Point = { x: number; y: number; pressure: number };

export type Stroke = {
  id: string;
  points: Point[];
  color: string;
  size: number;
  pathData?: string;
  maxY?: number;
};

export type PersistedPoint = {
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

const MAX_IMAGE_SAMPLE_POINTS = 80;
const IMAGE_PADDING = 12;
const IMAGE_SCALE = 2;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPointLike(value: unknown): value is Point {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<Point>;
  return (
    isFiniteNumber(candidate.x) &&
    isFiniteNumber(candidate.y) &&
    isFiniteNumber(candidate.pressure)
  );
}

function isStrokeLike(value: unknown): value is Stroke {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<Stroke>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.color === "string" &&
    isFiniteNumber(candidate.size) &&
    Array.isArray(candidate.points) &&
    candidate.points.every(isPointLike)
  );
}

export function cloneStrokes(strokes: Stroke[]): Stroke[] {
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(strokes);
    } catch {
      // Fall through to explicit cloning for non-cloneable proxy values.
    }
  }

  return strokes.map((stroke) => ({
    id: stroke.id,
    points: stroke.points.map((point) => ({
      x: point.x,
      y: point.y,
      pressure: point.pressure,
    })),
    color: stroke.color,
    size: stroke.size,
    pathData: stroke.pathData,
    maxY: stroke.maxY,
  }));
}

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

  return parsed.filter(isStrokeLike).map((stroke) => ({
    id: stroke.id,
    points: stroke.points.map((point) => ({
      x: point.x,
      y: point.y,
      pressure: point.pressure,
    })),
    color: stroke.color,
    size: stroke.size,
    pathData: typeof stroke.pathData === "string" ? stroke.pathData : undefined,
    maxY: isFiniteNumber(stroke.maxY) ? stroke.maxY : undefined,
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
  const step = Math.max(1, Math.ceil(stroke.points.length / MAX_IMAGE_SAMPLE_POINTS));
  return stroke.points.filter(
    (_point, index) =>
      index % step === 0 || index === stroke.points.length - 1,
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

  const width = Math.max(1, Math.ceil(maxX - minX + IMAGE_PADDING * 2));
  const height = Math.max(1, Math.ceil(maxY - minY + IMAGE_PADDING * 2));
  const canvas = document.createElement("canvas");
  canvas.width = width * IMAGE_SCALE;
  canvas.height = height * IMAGE_SCALE;

  const context = canvas.getContext("2d");
  if (!context) {
    return undefined;
  }

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(IMAGE_SCALE, IMAGE_SCALE);
  context.translate(-minX + IMAGE_PADDING, -minY + IMAGE_PADDING);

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

function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) {
    return "";
  }

  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ["M", ...stroke[0], "Q"] as (string | number)[],
  );

  d.push("Z");
  return d.join(" ");
}

export function computeStrokePath(stroke: Stroke): string {
  const points = stroke.points.map((point) => [point.x, point.y, point.pressure]);
  const outlinePoints = getStroke(points, {
    size: stroke.size,
    thinning: 0.5,
    smoothing: 0.5,
    streamline: 0.5,
  });
  return getSvgPathFromStroke(outlinePoints);
}

function distToSegmentSquared(
  p: { x: number; y: number },
  v: Point,
  w: Point,
): number {
  const l2 = (v.x - w.x) ** 2 + (v.y - w.y) ** 2;
  if (l2 === 0) {
    return (p.x - v.x) ** 2 + (p.y - v.y) ** 2;
  }

  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return (
    (p.x - (v.x + t * (w.x - v.x))) ** 2 +
    (p.y - (v.y + t * (w.y - v.y))) ** 2
  );
}

export function strokeHitsPoint(
  stroke: Stroke,
  p: { x: number; y: number },
  radius: number,
): boolean {
  const r2 = radius * radius;

  if (stroke.points.length === 0) {
    return false;
  }

  if (stroke.points.length === 1) {
    const onlyPoint = stroke.points[0];
    return (p.x - onlyPoint.x) ** 2 + (p.y - onlyPoint.y) ** 2 <= r2;
  }

  for (let i = 0; i < stroke.points.length - 1; i += 1) {
    const start = stroke.points[i];
    const end = stroke.points[i + 1];
    if (distToSegmentSquared(p, start, end) <= r2) {
      return true;
    }
  }

  return false;
}
