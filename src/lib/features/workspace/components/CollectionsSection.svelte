<script lang="ts">
  import CollectionsGrid from "$lib/features/collections/Grid.svelte";
  import { BookOpen, Plus } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";

  let { collectionPath, onCreate } = $props<{
    collectionPath: string;
    onCreate: () => void;
  }>();
</script>

<div>
  <div class="flex items-center justify-between mb-4">
    <div class="flex items-center gap-3">
      <BookOpen class="w-5 h-5 text-muted-foreground" />
      <h2 class="text-lg font-semibold tracking-tight">Collections</h2>
    </div>
    <Button variant="ghost" size="sm" onclick={onCreate} class="gap-2">
      <Plus class="w-4 h-4" />
      New collection
    </Button>
  </div>
  <CollectionsGrid {collectionPath} />
</div>

