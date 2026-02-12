<script lang="ts">
  import ProblemView from "$lib/problems/ProblemView.svelte";
  import { page } from "$app/state";

  const collectionSlug = undefined;
  const sheetSlug = $derived(page.params.sheetSlug!);
  const problemId = $derived(page.params.problemId);
</script>

<ProblemView {collectionSlug} {sheetSlug} {problemId} />
