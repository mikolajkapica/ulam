<script lang="ts">
  import ProblemView from "$lib/problems/ProblemView.svelte";
  import { page } from "$app/state";

  const collectionSlug = page.params.collectionSlug!;
  const sheetSlug = page.params.sheetSlug!;
  const problemId = page.params.problemId;
</script>

<ProblemView {collectionSlug} {sheetSlug} {problemId} />
