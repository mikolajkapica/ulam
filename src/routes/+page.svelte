<script lang="ts">
  import DropZone from "$lib/components/DropZone.svelte";
  import { api } from "@/api";
  import { Button } from "@/components/ui/button";
  import { localDb } from "@/local-db";

  $effect(() => {
    localDb.init();
  });

  async function listSheets() {
    return await localDb.getSheets();
  }

  async function handleUpload(files: File[]) {
    const extractions = await Promise.all(files.map(api.extractProblems));
    const problems = extractions.flatMap((e) => e.problems);

    const sheetId = crypto.randomUUID();

    await localDb.insertSheet({
      id: sheetId,
      name: files[0].name.replace(/\.[^/.]+$/, ""),
      createdAt: Date.now(),
    });

    await localDb.insertProblems(
      problems.map((p) => ({
        ...p,
        sheetId: sheetId,
        state: "processing",
        createdAt: Date.now(),
      })),
    );

    await Promise.all(
      problems.map(async (p) => {
        const solution = await api.solveProblem({ statement: p.statement });
        await localDb.updateProblemAgentSolutionAndHints(
          p.id,
          solution.solution,
          JSON.stringify(solution.hintSteps),
        );
      }),
    );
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

  const sheets = $derived(await listSheets());
</script>

<DropZone onUpload={upload} class="h-screen">
  <div class="max-w-xl mx-auto flex flex-col gap-4 mt-16">
    {#each sheets as sheet (sheet.id)}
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

    {#if localDb.state === "ready"}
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
    {/if}
  </div>
</DropZone>
