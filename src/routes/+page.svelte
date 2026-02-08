<script lang="ts">
  import DropZone from "$lib/components/DropZone.svelte";
  import SheetPreview from "$lib/components/SheetPreview.svelte";
  import { api } from "$lib/api";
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
      // Reset the input value so the same file can be selected again
      target.value = "";
    }
  }
</script>

<DropZone onUpload={upload} class="h-screen">
  <div class="max-w-2xl mx-auto px-4 mt-16">
    <div class="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {#each data.sheets as sheet (sheet.id)}
        <a
          href="/{sheet.id}"
          class="group relative flex flex-col rounded-lg border bg-card text-card-foreground overflow-hidden transition-colors hover:bg-accent/50"
        >
          <!-- Notebook spine -->
          <div
            class="absolute inset-y-0 left-0 w-1.5 bg-muted-foreground/20 group-hover:bg-muted-foreground/30 transition-colors"
          ></div>

          <!-- Ruled lines + content -->
          <div
            class="ruled-lines min-h-[280px] pl-5 pr-3.5 pt-4 pb-4 flex flex-col justify-between"
          >
            <span class="text-sm font-semibold leading-snug line-clamp-3">
              {sheet.name}
            </span>
            <span class="text-xs text-muted-foreground mt-auto pt-2">
              {new Date(sheet.createdAt).toLocaleDateString()}
            </span>
          </div>
        </a>
      {/each}

      <!-- Upload card -->
      <button
        onclick={() => fileInput?.click()}
        disabled={uploading}
        class="group flex flex-col items-center justify-center rounded-lg border border-dashed bg-card text-muted-foreground min-h-[280px] transition-colors hover:bg-accent/50 hover:text-foreground hover:border-solid disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
      >
        {#if uploading}
          <svg
            class="size-5 animate-spin"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              class="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              stroke-width="4"
            ></circle>
            <path
              class="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            ></path>
          </svg>
          <span class="text-xs mt-2">Uploading...</span>
        {:else}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="size-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 4.5v15m7.5-7.5h-15"
            />
          </svg>
          <span class="text-xs mt-2">Upload new</span>
        {/if}
      </button>
    </div>

    <input
      bind:this={fileInput}
      type="file"
      class="hidden"
      onchange={onFileChange}
      accept=".pdf,image/*"
    />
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

<style>
  .ruled-lines {
    background-image: repeating-linear-gradient(
      transparent,
      transparent 23px,
      var(--border) 23px,
      var(--border) 24px
    );
    background-position: 0 11px;
  }
</style>
