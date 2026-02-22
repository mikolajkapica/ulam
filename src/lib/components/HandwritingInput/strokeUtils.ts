import { getStroke } from "perfect-freehand";
import type { Point, Stroke } from "./types";

// Convert an array of outline points [x,y][] into an SVG path string
export function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return "";

  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ["M", ...stroke[0], "Q"],
  );

  d.push("Z");
  return d.join(" ");
}

// Compute the full SVG path string for a stroke with perfect-freehand
export function computeStrokePath(stroke: Stroke): string {
  const points = stroke.points.map((p) => [p.x, p.y, p.pressure]);
  const outlinePoints = getStroke(points, {
    size: stroke.size,
    thinning: 0.5,
    smoothing: 0.5,
    streamline: 0.5,
  });
  return getSvgPathFromStroke(outlinePoints);
}

// Check distance squared from point p to line segment v-w
function distToSegmentSquared(p: { x: number; y: number }, v: Point, w: Point) {
  const l2 = (v.x - w.x) ** 2 + (v.y - w.y) ** 2;
  if (l2 === 0) return (p.x - v.x) ** 2 + (p.y - v.y) ** 2;
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return (
    (p.x - (v.x + t * (w.x - v.x))) ** 2 + (p.y - (v.y + t * (w.y - v.y))) ** 2
  );
}

// Determine if a point hits any segment of a stroke within a given radius
export function strokeHitsPoint(
  stroke: Stroke,
  p: { x: number; y: number },
  radius: number,
): boolean {
  const r2 = radius * radius;

  if (stroke.points.length === 0) return false;
  if (stroke.points.length === 1) {
    const pt = stroke.points[0];
    return (p.x - pt.x) ** 2 + (p.y - pt.y) ** 2 <= r2;
  }

  for (let i = 0; i < stroke.points.length - 1; i++) {
    const v = stroke.points[i];
    const w = stroke.points[i + 1];
    if (distToSegmentSquared(p, v, w) <= r2) {
      return true;
    }
  }
  return false;
}
