<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable/index.js";
  import { problemStore } from "$lib/problems.svelte";
  import EmptyState from "$lib/components/EmptyState.svelte";
  import ProblemList from "$lib/components/ProblemList.svelte";
  import ProblemDetail from "$lib/components/ProblemDetail.svelte";

  $effect(() => {
    problemStore.init();
  });
</script>

{#if problemStore.ready}
  <div class="h-screen flex flex-col overflow-hidden bg-background">
    {#if !problemStore.problems.length}
      <EmptyState
        loading={problemStore.loading}
        error={problemStore.error}
        onUpload={(files) => problemStore.handleUpload(files)}
      />
    {:else}
      <Resizable.PaneGroup direction="horizontal">
        <Resizable.Pane defaultSize={20} minSize={20}>
          <ProblemList />
        </Resizable.Pane>

        <Resizable.Handle />

        <Resizable.Pane>
          <ProblemDetail />
        </Resizable.Pane>
      </Resizable.PaneGroup>
    {/if}
  </div>
{/if}
