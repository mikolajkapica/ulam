<script lang="ts">
  import DropZone from "$lib/components/DropZone.svelte";
  import { api } from "$lib/api";
  import { Button } from "$lib/components/ui/button";
  import { invalidateAll } from "$app/navigation";
  import type { Sheet } from "$lib/db/schema";

  const { data } = $props<{ data: { sheets: Sheet[] } }>();

  async function handleUpload(files: File[]) {
    const extractions = await Promise.all(
      files.map((file) => api.extractProblems(file)),
    );
    const problems = extractions.flatMap((e) => e.problems);

    const sheetId = crypto.randomUUID();

    await api.createSheet({
      id: sheetId,
      name: files[0].name.replace(/\.[^/.]+$/, ""),
      createdAt: Date.now(),
    });

    await api.createProblems(
      problems.map((p) => ({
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

    await Promise.all(
      problems.map(async (p) => {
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

  let fileInput = $state<HTMLInputElement>();
  let uploading = $state(false);

  async function onFileChange(e: Event) {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      await upload(Array.from(target.files));
    }
  }

  async function upload(files: File[]) {
    uploading = true;
    await handleUpload(files);
    uploading = false;
  }
</script>

<DropZone onUpload={upload} class="h-screen">
  <div class="max-w-xl mx-auto flex flex-col gap-4 mt-16">
    {#each data.sheets as sheet (sheet.id)}
      <a
        href="/{sheet.id}"
        class="group flex items-baseline justify-between gap-2"
      >
        <span class="group-hover:underline">{sheet.name}</span>
        <span class="text-xs text-gray-400">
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
