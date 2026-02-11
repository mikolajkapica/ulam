<script lang="ts">
  import CollectionCard from "$lib/components/CollectionCard.svelte";
  import CollectionDialogs from "$lib/components/dialogs/CollectionDialogs.svelte";
  import { createCollectionsHandlers } from "$lib/logic/collections";
  import { Button } from "$lib/components/ui/button/index.js";
  import { api, type CollectionWithCounts } from "$lib/api";
  import { invalidateAll } from "$app/navigation";
  import { Plus, BookOpen } from "@lucide/svelte";

  const { collections } = $props<{
    collections: CollectionWithCounts[];
  }>();

  let createCollectionDialogOpen = $state(false);
  let renameCollectionDialogOpen = $state(false);
  let deleteCollectionDialogOpen = $state(false);
  let changeColorDialogOpen = $state(false);
  let selectedCollection = $state<CollectionWithCounts | null>(null);
  let newCollectionName = $state("");
  let customHue = $state<number>(210);

  const handlers = createCollectionsHandlers({
    api,
    getSelectedCollection: () => selectedCollection,
    getNewCollectionName: () => newCollectionName,
    getCustomHue: () => customHue,
    setCreateDialogOpen: (value) => (createCollectionDialogOpen = value),
    setRenameDialogOpen: (value) => (renameCollectionDialogOpen = value),
    setDeleteDialogOpen: (value) => (deleteCollectionDialogOpen = value),
    setChangeColorDialogOpen: (value) => (changeColorDialogOpen = value),
    setSelectedCollection: (value) => (selectedCollection = value),
    setNewCollectionName: (value) => (newCollectionName = value),
    setCustomHue: (value) => (customHue = value),
    invalidate: () => invalidateAll(),
  });
</script>

<div class="mb-12">
  <div class="flex items-center justify-between mb-6">
    <div class="flex items-center gap-3">
      <BookOpen class="w-5 h-5 text-muted-foreground" />
      <h2 class="text-lg font-semibold tracking-tight">Collections</h2>
    </div>
    <Button
      variant="ghost"
      size="sm"
      onclick={handlers.openCreateDialog}
      class="gap-2"
    >
      <Plus class="w-4 h-4" />
      New collection
    </Button>
  </div>

  <div
    class="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
  >
    {#each collections as collection (collection.id)}
      <CollectionCard
        {collection}
        onNavigate={handlers.navigateToCollection}
        onRename={handlers.openRenameCollectionDialog}
        onChangeColor={handlers.openChangeColorDialog}
        onDelete={handlers.openDeleteCollectionDialog}
      />
    {/each}
  </div>
</div>

<CollectionDialogs
  bind:createDialogOpen={createCollectionDialogOpen}
  bind:renameDialogOpen={renameCollectionDialogOpen}
  bind:deleteDialogOpen={deleteCollectionDialogOpen}
  bind:changeColorDialogOpen
  bind:newCollectionName
  bind:customHue
  {selectedCollection}
  onCreate={handlers.createCollection}
  onRename={handlers.renameCollection}
  onDelete={handlers.deleteCollection}
  onChangeColor={handlers.changeCollectionColor}
  hueToHex={handlers.hueToHex}
/>
