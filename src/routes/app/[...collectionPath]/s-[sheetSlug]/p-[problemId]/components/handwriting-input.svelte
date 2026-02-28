<script lang="ts">
  import {
    Undo2,
    Redo2,
    Trash2,
    Pencil,
    Eraser,
    Hand,
    ZoomIn,
    ZoomOut,
  } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import { cn } from "$lib/utils";
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "$lib/components/ui/popover";

  const grayscale = [
    "#ffffff",
    "#e5e7eb",
    "#d1d5db",
    "#9ca3af",
    "#6b7280",
    "#4b5563",
    "#374151",
    "#1f2937",
    "#111827",
    "#000000",
  ];

  const hues = [0, 25, 45, 60, 110, 160, 190, 220, 260, 300];
  const lightnesses = [90, 80, 70, 60, 50, 40, 30, 20, 10, 5];

  function hslToHex(h: number, s: number, l: number) {
    l /= 100;
    const a = (s * Math.min(l, 1 - l)) / 100;
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color)
        .toString(16)
        .padStart(2, "0");
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  }

  const colorGrid = $derived.by(() => {
    const grid = [];
    for (let i = 0; i < 10; i++) {
      const row = [grayscale[i]];
      for (const h of hues) {
        row.push(hslToHex(h, 95, lightnesses[i]));
      }
      grid.push(row);
    }
    return grid;
  });

  function updateValue(newHex: string) {
    if (/^#[0-9a-fA-F]{6}$/.test(newHex)) {
      penColor = newHex.toLowerCase();
      userPickedColor = true;
    }
  }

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

  function getSvgPathFromStroke(stroke: number[][]): string {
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

  function computeStrokePath(stroke: Stroke): string {
    const points = stroke.points.map((p) => [p.x, p.y, p.pressure]);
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
  ) {
    const l2 = (v.x - w.x) ** 2 + (v.y - w.y) ** 2;
    if (l2 === 0) return (p.x - v.x) ** 2 + (p.y - v.y) ** 2;
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return (
      (p.x - (v.x + t * (w.x - v.x))) ** 2 +
      (p.y - (v.y + t * (w.y - v.y))) ** 2
    );
  }

  function strokeHitsPoint(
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
        pathData:
          typeof stroke.pathData === "string" ? stroke.pathData : undefined,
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

  type DrawMode = "pen" | "eraser" | "hand";

  // Component Props
  let {
    _minHeight = 500,
    strokes = $bindable<Stroke[]>([]),
  }: { _minHeight?: number; strokes?: Stroke[] } = $props();

  // Component State
  let currentStroke: Stroke | null = $state(null);
  let drawMode: DrawMode = $state("pen");
  let undoStack: Stroke[][] = $state([]);
  let redoStack: Stroke[][] = $state([]);
  let penColor = $state("#000000");
  let penSize = $state(3);
  let userPickedColor = $state(false);

  // Zoom & Pan State
  let scale = $state(1);
  let pan = $state({ x: 0, y: 0 });
  let containerWidth = $state(0);
  let containerHeight = $state(0);
  let handPanStart: {
    pointerId: number;
    clientX: number;
    clientY: number;
    panX: number;
    panY: number;
  } | null = $state(null);

  let svgElement: SVGSVGElement | null = $state(null);

  function attachSvg(element: SVGSVGElement) {
    svgElement = element;

    return () => {
      if (svgElement === element) {
        svgElement = null;
      }
    };
  }

  // Derived state for live preview
  let currentStrokePath = $derived(
    currentStroke ? computeStrokePath(currentStroke) : "",
  );

  // Ensure server and client render the same stroke paths.
  let renderedStrokes = $derived(
    strokes.map((stroke) => ({
      ...stroke,
      pathData: stroke.pathData ?? computeStrokePath(stroke),
    })),
  );

  // Helper functions for state
  function pushState() {
    undoStack.push(JSON.parse(JSON.stringify(strokes)));
    redoStack = []; // clear redo on new action
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    redoStack.push(JSON.parse(JSON.stringify(strokes)));
    strokes = undoStack.pop()!;
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    undoStack.push(JSON.parse(JSON.stringify(strokes)));
    strokes = redoStack.pop()!;
  }

  function handleClear() {
    strokes = [];
    undoStack = [];
    redoStack = [];
    // Optional: Reset zoom/pan? No, usually separate.
  }

  function handleZoomIn() {
    zoomToCenter(1.2);
  }

  function handleZoomOut() {
    zoomToCenter(1 / 1.2);
  }

  function zoomToCenter(factor: number) {
    if (!svgElement) return;
    const cx = containerWidth / 2;
    const cy = containerHeight / 2;
    applyZoom(factor, cx, cy);
  }

  function applyZoom(factor: number, cx: number, cy: number) {
    const newScale = Math.max(0.1, Math.min(10, scale * factor));
    const actualFactor = newScale / scale;

    pan.x = cx - (cx - pan.x) * actualFactor;
    pan.y = cy - (cy - pan.y) * actualFactor;
    scale = newScale;
  }

  function getDrawingCoordinates(
    e: PointerEvent | MouseEvent | { clientX: number; clientY: number },
  ) {
    if (!svgElement) return { x: 0, y: 0 };
    const rect = svgElement.getBoundingClientRect();
    const rawX = e.clientX - rect.left;
    const rawY = e.clientY - rect.top;
    return {
      x: (rawX - pan.x) / scale,
      y: (rawY - pan.y) / scale,
    };
  }

  // Pointer event handlers
  function handlePointerDown(e: PointerEvent) {
    if (!svgElement) return;

    // Capture the pointer
    svgElement.setPointerCapture(e.pointerId);

    const { x, y } = getDrawingCoordinates(e);
    const pressure = e.pressure !== 0 ? e.pressure : 0.5;

    if (drawMode === "pen") {
      currentStroke = {
        id: crypto.randomUUID(),
        points: [{ x, y, pressure }],
        color: userPickedColor ? penColor : "currentColor",
        size: penSize, // Size is in drawing units, so it scales with zoom
      };
    } else if (drawMode === "eraser") {
      eraseAtPoint({ x, y });
    } else if (drawMode === "hand") {
      handPanStart = {
        pointerId: e.pointerId,
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    }
  }

  function handlePointerMove(e: PointerEvent) {
    if (!svgElement) return;

    if (
      drawMode === "hand" &&
      handPanStart &&
      e.pointerId === handPanStart.pointerId
    ) {
      pan.x = handPanStart.panX + (e.clientX - handPanStart.clientX);
      pan.y = handPanStart.panY + (e.clientY - handPanStart.clientY);
      return;
    }

    const { x, y } = getDrawingCoordinates(e);
    const pressure = e.pressure !== 0 ? e.pressure : 0.5;

    if (drawMode === "pen" && currentStroke) {
      currentStroke.points.push({ x, y, pressure });
      currentStroke.points = [...currentStroke.points];
    } else if (drawMode === "eraser" && e.buttons > 0) {
      eraseAtPoint({ x, y });
    }
  }

  function handlePointerUp(e: PointerEvent) {
    if (!svgElement) return;

    svgElement.releasePointerCapture(e.pointerId);

    if (drawMode === "pen" && currentStroke) {
      pushState();
      currentStroke.pathData = computeStrokePath(currentStroke);

      strokes = [...strokes, currentStroke];
      currentStroke = null;
    }

    if (drawMode === "hand") {
      handPanStart = null;
    }
  }

  function handlePointerCancel(e: PointerEvent) {
    if (!svgElement) return;
    svgElement.releasePointerCapture(e.pointerId);
    currentStroke = null;
    handPanStart = null;
  }

  function eraseAtPoint(p: { x: number; y: number }) {
    // Adjust radius based on scale so visual size is constant-ish or keep it logical?
    // Usually eraser size should scale with zoom if it's a "physical" eraser, or stay constant in screen pixels.
    // Let's keep it constant in drawing units for now (so it shrinks when zoomed out).
    // Actually, "12" was hardcoded.
    // If we want the eraser to be constant SCREEN size, we divide by scale.
    // If we want constant WORLD size, we leave it.
    // Let's go with constant SCREEN size for better usability?
    // "12" pixels on screen.
    const effectiveRadius = 12 / scale;

    const strokesToRemove = strokes.filter((s) =>
      strokeHitsPoint(s, p, effectiveRadius),
    );

    if (strokesToRemove.length > 0) {
      pushState();
      strokes = strokes.filter((s) => !strokesToRemove.includes(s));
    }
  }
</script>

<div
  class="flex flex-col w-full h-full overflow-hidden bg-transparent text-foreground"
>
  <div
    class="flex items-center justify-between gap-2 pr-2 h-9 bg-muted/40 border-b border-border flex-wrap"
  >
    <!-- Left Tools: Modes | Color | Size -->
    <div class="flex items-center gap-2.5 h-full">
      <!-- Drawing Modes -->
      <div class="flex items-stretch h-full border-r border-border bg-muted/20">
        <button
          class={cn(
            "inline-flex items-center justify-center px-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
            drawMode === "pen"
              ? "bg-background text-foreground shadow-[inset_0_1px_2px_rgba(0,0,0,0.1)]"
              : "hover:bg-background/40 text-muted-foreground",
          )}
          onclick={() => (drawMode = "pen")}
          title="Pencil"
        >
          <Pencil class="size-[1.05rem]" />
        </button>
        <div class="w-px h-full bg-border"></div>
        <button
          class={cn(
            "inline-flex items-center justify-center px-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
            drawMode === "eraser"
              ? "bg-background text-foreground shadow-[inset_0_1px_2px_rgba(0,0,0,0.1)]"
              : "hover:bg-background/40 text-muted-foreground",
          )}
          onclick={() => (drawMode = "eraser")}
          title="Eraser"
        >
          <Eraser class="size-[1.05rem]" />
        </button>
        <div class="w-px h-full bg-border"></div>
        <button
          class={cn(
            "inline-flex items-center justify-center px-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
            drawMode === "hand"
              ? "bg-background text-foreground shadow-[inset_0_1px_2px_rgba(0,0,0,0.1)]"
              : "hover:bg-background/40 text-muted-foreground",
          )}
          onclick={() => {
            drawMode = "hand";
            currentStroke = null;
          }}
          title="Hand Tool"
        >
          <Hand class="size-[1.05rem]" />
        </button>
      </div>

      <div class="flex items-center gap-3">
        <!-- Color Picker -->
        <Popover>
          <PopoverTrigger>
            <div
              class="h-5.5 w-5.5 border border-white/20 shadow-[0_0_0_1px_rgba(0,0,0,0.3)] ring-offset-background transition-transform hover:scale-110 active:scale-95 cursor-pointer"
              style="background-color: {penColor}"
            ></div>
          </PopoverTrigger>
          <PopoverContent
            class="w-70 p-4 bg-[#121212] border-white/10 shadow-2xl "
            align="start"
          >
            <div class="space-y-4">
              <!-- Color Grid -->
              <div class="grid grid-cols-11 overflow-hidden">
                {#each colorGrid as row, i (i)}
                  {#each row as color (color)}
                    <button
                      class="h-5.5 w-full transition-all hover:scale-125 hover:z-10 hover:shadow-xl active:scale-95"
                      style="background-color: {color}; {penColor === color
                        ? 'outline: 1.5px solid white; outline-offset: -1.5px; z-10; border-radius: 1px;'
                        : ''}"
                      onclick={() => updateValue(color)}
                      title={color}
                      type="button"
                    ></button>
                  {/each}
                {/each}
              </div>
            </div>
          </PopoverContent>
        </Popover>

        <!-- Size Slider -->
        <div
          class="flex items-center gap-2 group"
          title="Brush Size: {penSize}px"
        >
          <div
            class="text-xs font-semibold text-muted-foreground w-7 text-right tabular-nums"
          >
            {penSize}px
          </div>
          <input
            type="range"
            min="1"
            max="20"
            bind:value={penSize}
            class="w-28 h-4 accent-primary cursor-pointer scale-95 origin-left"
          />
        </div>
      </div>
    </div>

    <!-- Right Controls: Zoom | History | Actions -->
    <div class="flex items-center gap-1">
      <!-- Zoom -->
      <div class="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          class="h-7.5 w-7.5 p-0 text-muted-foreground hover:bg-background/80"
          onclick={handleZoomOut}
          title="Zoom Out"
        >
          <ZoomOut class="h-4 w-4" />
        </Button>
        <div
          class="min-w-9 text-center text-[0.65rem] tabular-nums text-muted-foreground select-none"
        >
          {Math.round(scale * 100)}%
        </div>
        <Button
          variant="ghost"
          size="sm"
          class="h-7.5 w-7.5 p-0 text-muted-foreground hover:bg-background/80"
          onclick={handleZoomIn}
          title="Zoom In"
        >
          <ZoomIn class="h-4 w-4" />
        </Button>
      </div>

      <!-- History -->
      <div class="flex items-center">
        <Button
          variant="ghost"
          size="sm"
          onclick={handleUndo}
          disabled={undoStack.length === 0}
          class="h-7.5 w-7.5 p-0 text-muted-foreground hover:bg-background/80"
          title="Undo"
        >
          <Undo2 class="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onclick={handleRedo}
          disabled={redoStack.length === 0}
          class="h-7.5 w-7.5 p-0 text-muted-foreground hover:bg-background/80"
          title="Redo"
        >
          <Redo2 class="h-4 w-4" />
        </Button>
      </div>

      <Button
        variant="ghost"
        size="sm"
        onclick={handleClear}
        class="h-7.5 w-7.5 p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
        title="Clear All"
      >
        <Trash2 class="h-4 w-4" />
      </Button>
    </div>
  </div>

  <div
    class="relative flex-1 w-full h-full"
    bind:clientWidth={containerWidth}
    bind:clientHeight={containerHeight}
  >
    <svg
      {@attach attachSvg}
      class={cn(
        "block w-full h-full touch-none bg-background text-foreground",
        drawMode === "hand"
          ? handPanStart
            ? "cursor-grabbing"
            : "cursor-grab"
          : "cursor-crosshair",
      )}
      role="presentation"
      aria-label="Handwriting canvas"
      onpointerdown={handlePointerDown}
      onpointermove={handlePointerMove}
      onpointerup={handlePointerUp}
      onpointercancel={handlePointerCancel}
    >
      <!-- Background (static) -->
      <rect class="fill-background" x="0" y="0" width="100%" height="100%" />

      <g transform="translate({pan.x}, {pan.y}) scale({scale})">
        <!-- Render committed strokes -->
        {#each renderedStrokes as stroke (stroke.id)}
          <path id={stroke.id} d={stroke.pathData} fill={stroke.color} />
        {/each}

        <!-- Render live stroke -->
        {#if currentStroke}
          <path d={currentStrokePath} fill={currentStroke.color} />
        {/if}
      </g>
    </svg>
  </div>
</div>
