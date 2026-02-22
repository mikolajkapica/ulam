export type Point = { x: number; y: number; pressure: number };

export type Stroke = {
  id: string;
  points: Point[];
  color: string;
  size: number;
  pathData?: string;
  maxY?: number;
};

export type InputMode = "text" | "draw";
export type DrawMode = "pen" | "eraser" | "hand";
