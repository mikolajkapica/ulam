<script lang="ts">
  import CollectionCard from "$lib/components/CollectionCard.svelte";
  import CollectionDialogs from "$lib/components/dialogs/CollectionDialogs.svelte";
  import {
    CollectionActions,
    type CollectionState,
  } from "$lib/composables/collections.actions";
  import { Button } from "$lib/components/ui/button/index.js";
  import { getCollections } from "$lib/remote/collections.remote";
  import { Plus, BookOpen } from "@lucide/svelte";

  const state: CollectionState = $state({
    createDialogOpen: false,
    renameDialogOpen: false,
    deleteDialogOpen: false,
    changeColorDialogOpen: false,
    selectedCollection: null,
    newCollectionName: "",
    customHue: 210,
  });

  const actions = new CollectionActions(state);
</script>

{#await getCollections() then collections}
  <div class="mb-12">
    <div class="flex items-center justify-between mb-6">
      <div class="flex items-center gap-3">
        <BookOpen class="w-5 h-5 text-muted-foreground" />
        <h2 class="text-lg font-semibold tracking-tight">Collections</h2>
      </div>
      <Button
        variant="ghost"
        size="sm"
        onclick={() => actions.openCreateDialog()}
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
          onNavigate={() => actions.utils.navigateToCollection(collection.name)}
          onRename={(collection) => actions.openRenameDialog(collection)}
          onChangeColor={(collection) =>
            actions.openChangeColorDialog(collection)}
          onDelete={(collection) => actions.openDeleteDialog(collection)}
        />
      {/each}
    </div>
  </div>
{/await}

<CollectionDialogs
  bind:createDialogOpen={state.createDialogOpen}
  bind:renameDialogOpen={state.renameDialogOpen}
  bind:deleteDialogOpen={state.deleteDialogOpen}
  bind:changeColorDialogOpen={state.changeColorDialogOpen}
  bind:newCollectionName={state.newCollectionName}
  bind:customHue={state.customHue}
  selectedCollection={state.selectedCollection}
  onCreate={() => actions.createCollection()}
  onRename={() => actions.renameCollection()}
  onDelete={() => actions.deleteCollection()}
  onChangeColor={() => actions.changeCollectionColor()}
  hueToHex={actions.utils.hueToHex}
/>
