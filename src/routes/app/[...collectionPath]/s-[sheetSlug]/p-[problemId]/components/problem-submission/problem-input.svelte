<script lang="ts">
  import { GripHorizontal } from "@lucide/svelte";
  import * as Select from "$lib/components/ui/select";
  import HandwritingInput from "../handwriting-input.svelte";
  import TextareaWithLineNumbers from "./textarea-with-line-numbers.svelte";
  import {
    SUBMISSION_MODE,
    type SubmissionMode,
  } from "$lib/features/problems/submission-mode";
  import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from "$lib/components/ui/tabs";

  type Point = { x: number; y: number; pressure: number };

  type Stroke = {
    id: string;
    points: Point[];
    color: string;
    size: number;
    pathData?: string;
    maxY?: number;
  };

  let {
    inputMode = $bindable<SubmissionMode>(SUBMISSION_MODE.TEXT),
    userSolution = $bindable(""),
    drawingStrokes = $bindable<Stroke[]>([]),
    inputHeight = $bindable(500),
  }: {
    inputMode?: SubmissionMode;
    userSolution?: string;
    drawingStrokes?: Stroke[];
    inputHeight?: number;
  } = $props();

  const MIN_INPUT_HEIGHT = 360;
  const MAX_INPUT_HEIGHT = 900;

  let language = $state("text");

  let resizeSession: { startY: number; startHeight: number } | null = null;
  const normalizedInputHeight = $derived(
    Number.isFinite(inputHeight)
      ? Math.min(
          MAX_INPUT_HEIGHT,
          Math.max(MIN_INPUT_HEIGHT, Math.round(inputHeight)),
        )
      : 500,
  );

  function startResize(event: PointerEvent) {
    event.preventDefault();
    resizeSession = {
      startY: event.clientY,
      startHeight: normalizedInputHeight,
    };
    window.addEventListener("pointermove", onResizeMove);
    window.addEventListener("pointerup", stopResize);
  }

  function onResizeMove(event: PointerEvent) {
    if (!resizeSession) {
      return;
    }

    const nextHeight =
      resizeSession.startHeight + (event.clientY - resizeSession.startY);
    inputHeight = Math.min(
      MAX_INPUT_HEIGHT,
      Math.max(MIN_INPUT_HEIGHT, nextHeight),
    );
  }

  function stopResize() {
    resizeSession = null;
    window.removeEventListener("pointermove", onResizeMove);
    window.removeEventListener("pointerup", stopResize);
  }

  $effect(() => {
    return () => {
      if (typeof window === "undefined") {
        return;
      }
      window.removeEventListener("pointermove", onResizeMove);
      window.removeEventListener("pointerup", stopResize);
    };
  });
</script>

<div
  class="border border-border rounded-lg overflow-hidden bg-background max-w-3xl mx-auto flex flex-col"
  style:height={`${normalizedInputHeight}px`}
>
  <Tabs bind:value={inputMode} class="gap-0 flex-1 flex flex-col h-full">
    <div class="w-full bg-muted shrink-0 flex items-center justify-between">
      <TabsList>
        <TabsTrigger value={SUBMISSION_MODE.TEXT}>Text</TabsTrigger>
        <TabsTrigger value={SUBMISSION_MODE.DRAW}>Canvas</TabsTrigger>
      </TabsList>
    </div>

    <TabsContent
      value={SUBMISSION_MODE.TEXT}
      class="m-0 p-0 flex-1 relative h-full"
    >
      <TextareaWithLineNumbers
        bind:value={userSolution}
        bind:language
        placeholder="Your solution..."
        class="h-full rounded-none border-0 focus-visible:ring-0 resize-none"
        spellcheck="false"
      />

      <div class="absolute bottom-2 right-2 z-10">
        <Select.Root type="single" bind:value={language}>
          <Select.Trigger class="text-[12px] h-7! px-2 bg-background/80">
            {language === "text"
              ? "Txt"
              : language === "latex"
                ? "TeX"
                : language === "python"
                  ? "Py"
                  : language}
          </Select.Trigger>
          <Select.Content>
            <Select.Item value="text" label="Txt">Txt</Select.Item>
            <Select.Item value="latex" label="TeX">TeX</Select.Item>
            <Select.Item value="python" label="Py">Py</Select.Item>
          </Select.Content>
        </Select.Root>
      </div>
    </TabsContent>

    <TabsContent
      value={SUBMISSION_MODE.DRAW}
      class="m-0 p-0 border-none shadow-none flex-1 relative h-full"
    >
      <div class="h-full w-full">
        <HandwritingInput bind:strokes={drawingStrokes} />
      </div>
    </TabsContent>
  </Tabs>

  <div
    role="button"
    tabindex="0"
    aria-label="Resize handle"
    class="h-4 w-full bg-muted border-t border-border flex items-center justify-center cursor-ns-resize hover:bg-muted/80 touch-none shrink-0"
    onpointerdown={startResize}
  >
    <GripHorizontal class="w-4 h-4 text-muted-foreground" />
  </div>
</div>
