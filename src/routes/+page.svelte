<script lang="ts">
  import CollectionsSection from "$lib/components/sections/CollectionsSection.svelte";
  import DropZone from "$lib/components/DropZone.svelte";
  import SheetsGrid from "$lib/components/sections/SheetsGrid.svelte";
  import {
    api,
    type SheetWithCount,
    type CollectionWithCounts,
  } from "$lib/api";
  import { FileText } from "@lucide/svelte";
  import { invalidateAll } from "$app/navigation";

  const { data } = $props<{
    data: { collections: CollectionWithCounts[]; sheets: SheetWithCount[] };
  }>();

  let processingSheets = $state<Array<{ id: string; name: string }>>([]);

  async function handleUpload(files: File[]) {
    if (files.length === 0) return;

    const file = files[0];
    const sheetId = crypto.randomUUID();
    const sheetName = file.name.replace(/\.[^/.]+$/, "");

    // Add to processing state for optimistic UI
    processingSheets = [...processingSheets, { id: sheetId, name: sheetName }];

    try {
      // Extract problems
      const extraction = await api.extractProblems(file);
      const problems = extraction.problems;

      // Create sheet immediately
      await api.createSheet({
        id: sheetId,
        name: sheetName,
        createdAt: Date.now(),
      });

      // Create problems with processing state
      await api.createProblems(
        problems.map((p) => ({
          id: p.id,
          sheetId,
          statement: p.statement,
          state: "processing",
          userSolution: null,
          agentSolution: null,
          hintSteps: null,
          createdAt: Date.now(),
        })),
      );

      // Refresh to show the new sheet
      await invalidateAll();

      // Process in background
      void Promise.all(
        problems.map(async (p) => {
          const solution = await api.solveProblem({
            statement: p.statement,
          });
          await api.updateProblemAgentSolutionAndHints(
            p.id,
            solution.solution,
            JSON.stringify(solution.hintSteps),
          );
        }),
      ).then(async () => {
        // Refresh again when processing is complete
        await invalidateAll();
      });
    } catch (error) {
      console.error("Error uploading file:", error);
      alert("Failed to upload file");
    } finally {
      // Remove from processing state
      processingSheets = processingSheets.filter((s) => s.id !== sheetId);
    }
  }
</script>

<DropZone onUpload={handleUpload} class="relative min-h-screen">
  <div class="mx-auto px-4 pt-12 pb-16 max-w-7xl">
    <CollectionsSection collections={data.collections} />
    <div class="flex items-center gap-3 mb-6">
      <FileText class="w-5 h-5 text-muted-foreground" />
      <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
    </div>
    <SheetsGrid
      sheets={data.sheets}
      collections={data.collections}
      {processingSheets}
      containerClass=""
    />
  </div>
</DropZone>
