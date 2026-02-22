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
  import ColorPicker from "$lib/components/ColorPicker.svelte";
  import { computeStrokePath, strokeHitsPoint } from "./strokeUtils";
  import type { Stroke, DrawMode } from "./types";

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

  // Recompute missing path data when restoring persisted strokes.
  $effect(() => {
    if (!strokes.some((stroke) => !stroke.pathData)) {
      return;
    }

    strokes = strokes.map((stroke) => ({
      ...stroke,
      pathData: stroke.pathData ?? computeStrokePath(stroke),
    }));
  });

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
        <ColorPicker
          bind:value={penColor}
          onchange={() => (userPickedColor = true)}
        />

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
      <defs>
        <pattern
          id="handwriting-grid"
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <path d="M 24 0 L 0 0 0 24" class="grid-line" />
        </pattern>
      </defs>

      <!-- Background (static) -->
      <rect class="fill-background" x="0" y="0" width="100%" height="100%" />

      <g transform="translate({pan.x}, {pan.y}) scale({scale})">
        <!-- Grid matches the transformed space -->
        <rect
          class="canvas-grid"
          x={-pan.x / scale}
          y={-pan.y / scale}
          width={containerWidth / scale}
          height={containerHeight / scale}
          fill="url(#handwriting-grid)"
        />

        <!-- Render committed strokes -->
        {#each strokes as stroke (stroke.id)}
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

<style>
  .canvas-grid {
    pointer-events: none;
  }

  .grid-line {
    fill: none;
    stroke: var(--muted-foreground);
    opacity: 0.1;
    stroke-width: 1;
  }
</style>
