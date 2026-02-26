<script lang="ts">
  import ClientOnly from "$lib/components/client-only.svelte";
  import HandwritingInput from "./handwriting/handwriting-input.svelte";
  import type { Stroke } from "./handwriting/types";
  import TextareaWithLineNumbers from "./textarea-with-line-numbers.svelte";
  import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from "$lib/components/ui/tabs";
  import type { SubmissionMode } from "$lib/features/problems/types";

  let {
    inputMode = $bindable<SubmissionMode>("text"),
    userSolution = $bindable(""),
    drawingStrokes = $bindable<Stroke[]>([]),
  }: {
    inputMode?: SubmissionMode;
    userSolution?: string;
    drawingStrokes?: Stroke[];
  } = $props();
</script>

<Tabs bind:value={inputMode}>
  <TabsList>
    <TabsTrigger value="text">Text</TabsTrigger>
    <TabsTrigger value="draw">Canvas</TabsTrigger>
  </TabsList>
  <p class="text-xs text-muted-foreground mt-1">
    Text = keyboard input. Canvas = freehand writing and sketches.
  </p>

  <TabsContent value="text">
    <TextareaWithLineNumbers
      bind:value={userSolution}
      placeholder="Write your solution..."
      class="min-h-72 resize-y font-mono"
      spellcheck="false"
    />
  </TabsContent>

  <TabsContent value="draw">
    <div class="h-112 overflow-hidden rounded-md border border-border">
      <ClientOnly>
        <HandwritingInput bind:strokes={drawingStrokes} />
      </ClientOnly>
    </div>
  </TabsContent>
</Tabs>



