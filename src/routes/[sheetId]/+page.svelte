<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable/index.js";
  import ProblemList from "$lib/components/ProblemList.svelte";
  import ProblemDetail from "$lib/components/ProblemDetail.svelte";
</script>

<div class="h-screen overflow-hidden">
  <Resizable.PaneGroup direction="horizontal">
    <Resizable.Pane defaultSize={20} minSize={20}>
      <ProblemList />
    </Resizable.Pane>

    <Resizable.Handle />

    <Resizable.Pane>
      <ProblemDetail />
    </Resizable.Pane>
  </Resizable.PaneGroup>
</div>
