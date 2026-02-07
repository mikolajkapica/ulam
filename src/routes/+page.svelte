<script lang="ts">
  import DropZone from "$lib/components/DropZone.svelte";
  import SheetPreview from "$lib/components/SheetPreview.svelte";
  import { api } from "$lib/api";
  import { Button } from "$lib/components/ui/button";
  import { invalidateAll } from "$app/navigation";
  import type { SheetWithCount } from "$lib/db";

  const { data } = $props<{ data: { sheets: SheetWithCount[] } }>();

  let previewOpen = $state(false);
  let previewProblems = $state<Array<{ id: string; statement: string }>>([]);
  let sheetName = $state("");
  let fileInput = $state<HTMLInputElement>();
  let uploading = $state(false);
  let isDuplicate = $state(false);

  async function upload(files: File[]) {
    uploading = true;

    try {
      // Extract problems from the uploaded files
      const extractions = await Promise.all(
        files.map((file) => api.extractProblems(file)),
      );
      const problems = extractions.flatMap((e) => e.problems);

      // Set up preview data
      previewProblems = problems;
      const proposedName = files[0].name.replace(/\.[^/.]+$/, "");
      sheetName = proposedName;

      // Check if this sheet name already exists (duplicate detection)
      isDuplicate = data.sheets.some(
        (sheet: SheetWithCount) =>
          sheet.name.toLowerCase() === proposedName.toLowerCase(),
      );

      previewOpen = true;
    } catch (error) {
      console.error("Error extracting problems:", error);
      alert("Failed to extract problems from file");
    } finally {
      uploading = false;
    }
  }

  async function createSheet() {
    const sheetId = crypto.randomUUID();

    await api.createSheet({
      id: sheetId,
      name: sheetName,
      createdAt: Date.now(),
    });

    await api.createProblems(
      previewProblems.map((p) => ({
        id: p.id,
        sheetId: sheetId,
        statement: p.statement,
        state: "processing",
        userSolution: null,
        agentSolution: null,
        hintSteps: null,
        createdAt: Date.now(),
      })),
    );

    // Close preview dialog
    previewOpen = false;

    // Solve problems in the background
    Promise.all(
      previewProblems.map(async (p) => {
        const solution = await api.solveProblem({ statement: p.statement });
        await api.updateProblemAgentSolutionAndHints(
          p.id,
          solution.solution,
          JSON.stringify(solution.hintSteps),
        );
      }),
    );

    // Invalidate all data to refresh the sheet list
    await invalidateAll();
  }

  function cancelPreview() {
    previewOpen = false;
    previewProblems = [];
    sheetName = "";
  }

  async function onFileChange(e: Event) {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      await upload(Array.from(target.files));
    }
  }
</script>

<DropZone onUpload={upload} class="h-screen">
  <div class="max-w-xl mx-auto flex flex-col gap-4 mt-16">
    {#each data.sheets as sheet (sheet.id)}
      <a
        href="/{sheet.id}"
        class="group flex items-baseline justify-between gap-2"
      >
        <div class="flex items-baseline gap-2 flex-1 min-w-0">
          <span class="group-hover:underline truncate">{sheet.name}</span>
          <span class="text-xs text-muted-foreground shrink-0">
            {sheet.problemCount}
            {sheet.problemCount === 1 ? "problem" : "problems"}
          </span>
        </div>
        <span class="text-xs text-gray-400 shrink-0">
          {new Date(sheet.createdAt).toLocaleDateString()}
        </span>
      </a>
    {/each}

    <div>
      <Button
        onclick={() => fileInput?.click()}
        disabled={uploading}
        class="w-full"
      >
        {uploading ? "Uploading..." : "Upload new"}
      </Button>
      <input
        bind:this={fileInput}
        type="file"
        class="hidden"
        onchange={onFileChange}
        accept=".pdf,image/*"
      />
    </div>
  </div>
</DropZone>

<SheetPreview
  bind:open={previewOpen}
  bind:sheetName
  problems={previewProblems}
  {isDuplicate}
  onConfirm={createSheet}
  onCancel={cancelPreview}
/>
