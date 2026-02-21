<script lang="ts">
  import { Undo2, Redo2, Trash2, Pencil, Eraser } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import { cn } from "$lib/utils";
  import { computeStrokePath, strokeHitsPoint } from "./strokeUtils";
  import type { Stroke, DrawMode } from "./types";

  // Component State
  let strokes: Stroke[] = $state([]);
  let currentStroke: Stroke | null = $state(null);
  let drawMode: DrawMode = $state("pen");
  let undoStack: Stroke[][] = $state([]);
  let redoStack: Stroke[][] = $state([]);
  let penColor = $state("#000000");
  let penSize = $state(3);
  let userPickedColor = $state(false);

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
  }

  // Pointer event handlers
  function handlePointerDown(e: PointerEvent) {
    if (!svgElement) return;

    // Capture the pointer
    svgElement.setPointerCapture(e.pointerId);

    // Get local coordinates
    const rect = svgElement.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pressure = e.pressure !== 0 ? e.pressure : 0.5;

    if (drawMode === "pen") {
      currentStroke = {
        id: crypto.randomUUID(),
        points: [{ x, y, pressure }],
        color: userPickedColor ? penColor : "currentColor",
        size: penSize,
      };
    } else if (drawMode === "eraser") {
      eraseAtPoint({ x, y });
    }
  }

  function handlePointerMove(e: PointerEvent) {
    if (!svgElement) return;

    // Get local coordinates
    const rect = svgElement.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pressure = e.pressure !== 0 ? e.pressure : 0.5;

    if (drawMode === "pen" && currentStroke) {
      currentStroke.points.push({ x, y, pressure });
      // In Svelte 5, updating properties of a deep reactive object triggers updates automatically,
      // but reassignment ensures reactivity is picked up correctly if properties are used in $derived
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

      // Compute the final SVG path once
      currentStroke.pathData = computeStrokePath(currentStroke);

      strokes = [...strokes, currentStroke];
      currentStroke = null;
    }
  }

  function handlePointerCancel(e: PointerEvent) {
    if (!svgElement) return;
    svgElement.releasePointerCapture(e.pointerId);
    currentStroke = null;
  }

  function eraseAtPoint(p: { x: number; y: number }) {
    const eraseRadius = 12;
    const strokesToRemove = strokes.filter((s) =>
      strokeHitsPoint(s, p, eraseRadius),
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
    class="flex items-center justify-between gap-4 px-4 py-1 bg-muted/50 border-b border-border flex-wrap"
  >
    <div class="flex items-center">
      <div
        class="inline-flex items-center rounded-md border border-border bg-background p-1 shadow-sm"
      >
        <button
          class={cn(
            "inline-flex items-center justify-center rounded-sm px-2.5 py-1 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
            drawMode === "pen"
              ? "bg-accent text-accent-foreground shadow-sm"
              : "hover:bg-muted hover:text-muted-foreground text-muted-foreground",
          )}
          onclick={() => (drawMode = "pen")}
        >
          <Pencil class="mr-1.5 h-3.5 w-3.5" />
          Pen
        </button>
        <button
          class={cn(
            "inline-flex items-center justify-center rounded-sm px-2.5 py-1 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
            drawMode === "eraser"
              ? "bg-accent text-accent-foreground shadow-sm"
              : "hover:bg-muted hover:text-muted-foreground text-muted-foreground",
          )}
          onclick={() => (drawMode = "eraser")}
        >
          <Eraser class="mr-1.5 h-3.5 w-3.5" />
          Eraser
        </button>
      </div>

      <div class="flex items-center gap-4 ml-2">
        <label
          class="flex items-center text-xs font-medium text-muted-foreground cursor-pointer"
        >
          <span>Ink</span>
          <input
            type="color"
            bind:value={penColor}
            class="h-6 w-6 ml-2 rounded border border-border bg-background p-0.5 cursor-pointer"
            onchange={() => (userPickedColor = true)}
          />
        </label>
        <label
          class="flex items-center text-xs font-medium text-muted-foreground"
        >
          <span>Size</span>
          <input
            type="range"
            min="1"
            max="20"
            bind:value={penSize}
            class="w-24 h-4 ml-2 accent-primary"
          />
        </label>
      </div>
    </div>

    <div class="flex items-center gap-1">
      <Button
        variant="ghost"
        size="sm"
        onclick={handleUndo}
        disabled={undoStack.length === 0}
        class="h-8 w-8 p-0"
        title="Undo"
      >
        <Undo2 class="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onclick={handleRedo}
        disabled={redoStack.length === 0}
        class="h-8 w-8 p-0"
        title="Redo"
      >
        <Redo2 class="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onclick={handleClear}
        class="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
        title="Clear All"
      >
        <Trash2 class="h-4 w-4" />
      </Button>
    </div>
  </div>

  <div class="relative flex-1 w-full h-full">
    <svg
      {@attach attachSvg}
      class="block w-full h-full touch-none cursor-crosshair bg-background text-foreground"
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
      <rect class="fill-background" x="0" y="0" width="100%" height="100%" />
      <rect
        class="canvas-grid"
        x="0"
        y="0"
        width="100%"
        height="100%"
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
