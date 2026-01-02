<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable/index.js";
  import ProblemList from "$lib/components/ProblemList.svelte";
  import ProblemDetail from "$lib/components/ProblemDetail.svelte";
  import { page } from "$app/state";
  import { localDb } from "@/local-db";

  const sheetId = $derived(page.params.sheetId!);
  const problemId = $derived(page.params.problemId);

  const problems = $derived(await localDb.getProblemsBySheetId(sheetId));
  const problem = $derived(problems.find((p) => p.id === problemId));
</script>

<div class="h-screen overflow-hidden">
  <Resizable.PaneGroup direction="horizontal">
    <Resizable.Pane defaultSize={20} minSize={20}>
      <ProblemList {sheetId} {problemId} {problems} />
    </Resizable.Pane>

    <Resizable.Handle />

    <Resizable.Pane>
      {#if problem}
        {#key problem.id}
          <ProblemDetail {problem} />
        {/key}
      {:else}
        <div
          class="flex items-center justify-center h-full text-muted-foreground"
        >
          Select a problem to view details
        </div>
      {/if}
    </Resizable.Pane>
  </Resizable.PaneGroup>
</div>
