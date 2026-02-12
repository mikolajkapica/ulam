<script lang="ts">
  import ProblemView from "$lib/problems/ProblemView.svelte";
  import { page } from "$app/state";

  const collectionSlug = $derived(page.params.collectionSlug!);
  const sheetSlug = $derived(page.params.sheetSlug!);
  const problemId = $derived(page.params.problemId);
</script>

<ProblemView {collectionSlug} {sheetSlug} {problemId} />
