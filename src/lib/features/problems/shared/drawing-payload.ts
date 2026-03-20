import type { JSONValue } from "replicache";

const MAX_DRAWING_STROKES = 120;
const MAX_POINTS_PER_STROKE = 400;
const MAX_ID_LENGTH = 128;
const MAX_COLOR_LENGTH = 32;
const MIN_STROKE_SIZE = 0.5;
const MAX_STROKE_SIZE = 64;

type PersistedPoint = {
  x: number;
  y: number;
  pressure: number;
};

type PersistedStroke = {
  id: string;
  points: PersistedPoint[];
  color: string;
  size: number;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function sanitizePoint(raw: unknown): PersistedPoint | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const candidate = raw as { x?: unknown; y?: unknown; pressure?: unknown };
  if (
    !isFiniteNumber(candidate.x) ||
    !isFiniteNumber(candidate.y) ||
    !isFiniteNumber(candidate.pressure)
  ) {
    return null;
  }

  return {
    x: candidate.x,
    y: candidate.y,
    pressure: clamp(candidate.pressure, 0, 1),
  };
}

function sanitizeStroke(raw: unknown): PersistedStroke | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const candidate = raw as {
    id?: unknown;
    points?: unknown;
    color?: unknown;
    size?: unknown;
  };
  if (
    typeof candidate.id !== "string" ||
    !Array.isArray(candidate.points) ||
    typeof candidate.color !== "string" ||
    !isFiniteNumber(candidate.size)
  ) {
    return null;
  }

  const points: PersistedPoint[] = [];
  for (const rawPoint of candidate.points) {
    if (points.length >= MAX_POINTS_PER_STROKE) {
      break;
    }
    const point = sanitizePoint(rawPoint);
    if (point) {
      points.push(point);
    }
  }

  if (points.length === 0) {
    return null;
  }

  return {
    id: candidate.id.slice(0, MAX_ID_LENGTH),
    points,
    color: candidate.color.slice(0, MAX_COLOR_LENGTH),
    size: clamp(candidate.size, MIN_STROKE_SIZE, MAX_STROKE_SIZE),
  };
}

export function sanitizePersistedDrawing(raw: unknown): JSONValue[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const sanitized: PersistedStroke[] = [];
  for (const rawStroke of raw) {
    if (sanitized.length >= MAX_DRAWING_STROKES) {
      break;
    }
    const stroke = sanitizeStroke(rawStroke);
    if (stroke) {
      sanitized.push(stroke);
    }
  }

  return sanitized as JSONValue[];
}
