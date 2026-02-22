<script lang="ts">
  import { ChevronLeft } from "@lucide/svelte";
  import CollectionsSection from "$lib/components/sections/CollectionsSection.svelte";
  import SheetsSection from "$lib/components/sections/SheetsSection.svelte";
  import { textBookColors } from "@/collections/utils";
  import DropZone from "@/components/DropZone.svelte";
  import { handleUpload } from "@/sheets/upload";
  import {
    createCollection,
    getDirectDescendantsOfCollection,
  } from "@/collections/api.remote";
  import CreateCollectionDialog from "@/collections/dialogs/CreateCollectionDialog.svelte";
  import { runRemoteAction } from "@/utils";
  import type { PageData } from "./$types";
  import ClientOnly from "@/components/ClientOnly.svelte";

  let { data }: { data: PageData } = $props();

  const collection = $derived(data.collection);
  const sheets = $derived(data.sheets);
  const collectionPath = $derived(data.collectionPath);

  const colors = $derived(textBookColors(collection?.colorHue ?? 0));

  let isCreateDialogOpen = $state(false);

  async function handleCreateCollection(name: string) {
    await runRemoteAction({
      errorMessage: "Error creating collection",
      action: () =>
        createCollection({
          name,
          parentPath: collectionPath,
          colorHue: Math.floor(Math.random() * 360),
          createdAt: Date.now(),
        }).updates(getDirectDescendantsOfCollection({ collectionPath })),
    });
  }
</script>

<DropZone
  onUpload={(files) => handleUpload({ files, collectionId: collection.id })}
  class="relative min-h-screen"
>
  <!-- Color Bar -->
  <div class="h-1 w-screen mb-8" style="background-color: {colors.line}"></div>

  <div class="mx-auto px-4 max-w-7xl space-y-8">
    <!-- Navigation -->
    <div class="flex items-center gap-3">
      <a
        href="/app/{collectionPath.split('/').slice(0, -1).join('/')}"
        class="flex items-center justify-center w-10 h-10 rounded-lg bg-card border hover:bg-accent/50 transition-colors"
      >
        <ChevronLeft class="w-5 h-5" />
      </a>
      <div>
        <h1 class="text-2xl font-bold tracking-tight">
          {collection.name}
        </h1>
        <p class="text-sm text-muted-foreground">
          {sheets?.length ?? 0} sheet{sheets?.length !== 1 ? "s" : ""}
        </p>
      </div>
    </div>

    <CollectionsSection
      {collectionPath}
      onCreate={() => (isCreateDialogOpen = true)}
    />

    <SheetsSection {collectionPath} collectionId={collection.id} />
  </div></DropZone
>

<ClientOnly>
  <CreateCollectionDialog
    isOpen={isCreateDialogOpen}
    onOpenChange={(v) => (isCreateDialogOpen = v)}
    onConfirm={handleCreateCollection}
    onCancel={() => {}}
  />
</ClientOnly>
