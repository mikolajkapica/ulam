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
  import { hslToHex } from "$lib/utils/colors";
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "$lib/components/ui/popover";
  import {
    cloneStrokes,
    computeStrokePath,
    strokeHitsPoint,
    type Point,
    type Stroke,
  } from "./drawing-core";
  import { SvelteMap } from "svelte/reactivity";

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

  type DrawMode = "pen" | "eraser" | "hand";
  const ERASER_RADIUS_PX = 12;
  const MIN_SCALE = 0.1;
  const MAX_SCALE = 10;
  const MODE_BUTTON_BASE_CLASS =
    "inline-flex items-center justify-center px-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";
  const MODE_BUTTON_ACTIVE_CLASS =
    "bg-background text-foreground shadow-[inset_0_1px_2px_rgba(0,0,0,0.1)]";
  const MODE_BUTTON_INACTIVE_CLASS =
    "hover:bg-background/40 text-muted-foreground";
  const DRAW_MODE_OPTIONS = [
    { mode: "pen" as const, title: "Pencil", icon: Pencil },
    { mode: "eraser" as const, title: "Eraser", icon: Eraser },
    { mode: "hand" as const, title: "Hand Tool", icon: Hand },
  ];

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
  let activeEraserPointerId: number | null = $state(null);
  let eraserSessionHasHistory = $state(false);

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
  type ScreenPoint = { x: number; y: number };
  type PinchGesture = {
    startDistance: number;
    startScale: number;
    startPan: ScreenPoint;
    startCenter: ScreenPoint;
  };
  const activeTouchPoints = new SvelteMap<number, ScreenPoint>();
  let pinchGesture: PinchGesture | null = null;

  let svgElement: SVGSVGElement | null = $state(null);

  function attachSvg(element: SVGSVGElement) {
    svgElement = element;

    return () => {
      if (svgElement === element) {
        svgElement = null;
        activeTouchPoints.clear();
        pinchGesture = null;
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

  function modeButtonClass(mode: DrawMode): string {
    return cn(
      MODE_BUTTON_BASE_CLASS,
      drawMode === mode ? MODE_BUTTON_ACTIVE_CLASS : MODE_BUTTON_INACTIVE_CLASS,
    );
  }

  function setDrawMode(mode: DrawMode) {
    drawMode = mode;
    currentStroke = null;
    if (mode !== "hand") {
      handPanStart = null;
    }
    if (mode !== "eraser") {
      endEraserGesture();
    }
  }

  function snapshotStrokes(): Stroke[] {
    return cloneStrokes(strokes);
  }

  function pushState() {
    undoStack.push(snapshotStrokes());
    redoStack = [];
  }

  function handleUndo() {
    if (undoStack.length === 0) {
      return;
    }
    redoStack.push(snapshotStrokes());
    strokes = undoStack.pop()!;
  }

  function handleRedo() {
    if (redoStack.length === 0) {
      return;
    }
    undoStack.push(snapshotStrokes());
    strokes = redoStack.pop()!;
  }

  function handleClear() {
    strokes = [];
    undoStack = [];
    redoStack = [];
    endEraserGesture();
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
    const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale * factor));
    const actualFactor = newScale / scale;

    pan.x = cx - (cx - pan.x) * actualFactor;
    pan.y = cy - (cy - pan.y) * actualFactor;
    scale = newScale;
  }

  function getLocalPointerCoordinates(
    e: PointerEvent | MouseEvent | { clientX: number; clientY: number },
  ) {
    if (!svgElement) {
      return { x: 0, y: 0 };
    }
    const rect = svgElement.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function getDrawingCoordinates(
    e: PointerEvent | MouseEvent | { clientX: number; clientY: number },
  ) {
    const { x: rawX, y: rawY } = getLocalPointerCoordinates(e);
    return {
      x: (rawX - pan.x) / scale,
      y: (rawY - pan.y) / scale,
    };
  }

  function getPointerPressure(e: PointerEvent): number {
    return e.pressure !== 0 ? e.pressure : 0.5;
  }

  function startPenStroke(point: Point) {
    currentStroke = {
      id: crypto.randomUUID(),
      points: [point],
      color: userPickedColor ? penColor : "currentColor",
      size: penSize,
    };
  }

  function startHandPan(e: PointerEvent) {
    handPanStart = {
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  }

  function continueHandPan(e: PointerEvent): boolean {
    if (
      drawMode !== "hand" ||
      !handPanStart ||
      e.pointerId !== handPanStart.pointerId
    ) {
      return false;
    }

    pan.x = handPanStart.panX + (e.clientX - handPanStart.clientX);
    pan.y = handPanStart.panY + (e.clientY - handPanStart.clientY);
    return true;
  }

  function updateTouchPoint(e: PointerEvent) {
    if (e.pointerType !== "touch") {
      return;
    }
    activeTouchPoints.set(e.pointerId, getLocalPointerCoordinates(e));
  }

  function clearTouchPoint(pointerId: number) {
    if (!activeTouchPoints.has(pointerId)) {
      return;
    }
    activeTouchPoints.delete(pointerId);
    if (activeTouchPoints.size < 2) {
      pinchGesture = null;
    }
  }

  function getActivePinchPoints(): [ScreenPoint, ScreenPoint] | null {
    if (activeTouchPoints.size < 2) {
      return null;
    }
    const iterator = activeTouchPoints.values();
    const first = iterator.next().value;
    const second = iterator.next().value;
    if (!first || !second) {
      return null;
    }
    return [first, second];
  }

  function distanceBetweenPoints(a: ScreenPoint, b: ScreenPoint): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function midpointBetweenPoints(a: ScreenPoint, b: ScreenPoint): ScreenPoint {
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    };
  }

  function startPinchGesture() {
    const points = getActivePinchPoints();
    if (!points) {
      return;
    }
    const [first, second] = points;
    const startDistance = distanceBetweenPoints(first, second);
    if (startDistance === 0) {
      return;
    }
    pinchGesture = {
      startDistance,
      startScale: scale,
      startPan: { ...pan },
      startCenter: midpointBetweenPoints(first, second),
    };
    currentStroke = null;
    handPanStart = null;
    endEraserGesture();
  }

  function continuePinchGesture(): boolean {
    if (!pinchGesture) {
      return false;
    }
    const points = getActivePinchPoints();
    if (!points) {
      return false;
    }
    const [first, second] = points;
    const distance = distanceBetweenPoints(first, second);
    if (distance === 0) {
      return true;
    }

    const center = midpointBetweenPoints(first, second);
    const nextScale = Math.max(
      MIN_SCALE,
      Math.min(
        MAX_SCALE,
        (pinchGesture.startScale * distance) / pinchGesture.startDistance,
      ),
    );
    const scaleFactor = nextScale / pinchGesture.startScale;

    pan.x =
      center.x - (pinchGesture.startCenter.x - pinchGesture.startPan.x) * scaleFactor;
    pan.y =
      center.y - (pinchGesture.startCenter.y - pinchGesture.startPan.y) * scaleFactor;
    scale = nextScale;
    return true;
  }

  function releaseCapturedPointer(pointerId: number) {
    if (!svgElement?.hasPointerCapture(pointerId)) {
      return;
    }
    svgElement.releasePointerCapture(pointerId);
  }

  function startEraserGesture(pointerId: number) {
    activeEraserPointerId = pointerId;
    eraserSessionHasHistory = false;
  }

  function endEraserGesture(pointerId?: number) {
    if (
      pointerId !== undefined &&
      activeEraserPointerId !== null &&
      pointerId !== activeEraserPointerId
    ) {
      return;
    }
    activeEraserPointerId = null;
    eraserSessionHasHistory = false;
  }

  function eraseAtPoint(p: { x: number; y: number }) {
    const effectiveRadius = ERASER_RADIUS_PX / scale;
    const nextStrokes = strokes.filter(
      (stroke) => !strokeHitsPoint(stroke, p, effectiveRadius),
    );

    if (nextStrokes.length === strokes.length) {
      return;
    }

    if (!eraserSessionHasHistory) {
      pushState();
      eraserSessionHasHistory = true;
    }

    strokes = nextStrokes;
  }

  function handlePointerDown(e: PointerEvent) {
    if (!svgElement) {
      return;
    }

    if (e.pointerType === "touch") {
      updateTouchPoint(e);
      if (activeTouchPoints.size >= 2) {
        startPinchGesture();
        return;
      }
    }

    svgElement.setPointerCapture(e.pointerId);
    const { x, y } = getDrawingCoordinates(e);
    const point = { x, y, pressure: getPointerPressure(e) };

    if (drawMode === "pen") {
      startPenStroke(point);
    } else if (drawMode === "eraser") {
      startEraserGesture(e.pointerId);
      eraseAtPoint({ x, y });
    } else if (drawMode === "hand") {
      startHandPan(e);
    }
  }

  function handlePointerMove(e: PointerEvent) {
    if (!svgElement) {
      return;
    }

    if (e.pointerType === "touch" && activeTouchPoints.has(e.pointerId)) {
      updateTouchPoint(e);
      if (continuePinchGesture()) {
        return;
      }
    }

    if (continueHandPan(e)) {
      return;
    }

    const { x, y } = getDrawingCoordinates(e);

    if (drawMode === "pen" && currentStroke) {
      currentStroke.points.push({ x, y, pressure: getPointerPressure(e) });
      currentStroke.points = [...currentStroke.points];
    } else if (
      drawMode === "eraser" &&
      e.buttons > 0 &&
      activeEraserPointerId === e.pointerId
    ) {
      eraseAtPoint({ x, y });
    }
  }

  function handlePointerUp(e: PointerEvent) {
    if (!svgElement) {
      return;
    }

    clearTouchPoint(e.pointerId);
    releaseCapturedPointer(e.pointerId);

    if (drawMode === "pen" && currentStroke) {
      pushState();
      currentStroke.pathData = computeStrokePath(currentStroke);

      strokes = [...strokes, currentStroke];
      currentStroke = null;
    }

    if (drawMode === "hand") {
      handPanStart = null;
    }

    if (drawMode === "eraser") {
      endEraserGesture(e.pointerId);
    }
  }

  function handlePointerCancel(e: PointerEvent) {
    if (!svgElement) {
      return;
    }

    clearTouchPoint(e.pointerId);
    releaseCapturedPointer(e.pointerId);
    currentStroke = null;
    handPanStart = null;
    endEraserGesture(e.pointerId);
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
        {#each DRAW_MODE_OPTIONS as option, index (option.mode)}
          <button
            class={modeButtonClass(option.mode)}
            onclick={() => setDrawMode(option.mode)}
            title={option.title}
            type="button"
          >
            <option.icon class="size-[1.05rem]" />
          </button>
          {#if index < DRAW_MODE_OPTIONS.length - 1}
            <div class="w-px h-full bg-border"></div>
          {/if}
        {/each}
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
