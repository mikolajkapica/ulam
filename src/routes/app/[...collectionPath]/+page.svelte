<script lang="ts">
  import { page } from "$app/state";
  import { ChevronLeft } from "@lucide/svelte";
  import CollectionsSection from "$lib/components/sections/CollectionsSection.svelte";
  import SheetsSection from "$lib/components/sections/SheetsSection.svelte";
  import UserMenu from "$lib/components/UserMenu.svelte";
  import { textBookColors } from "$lib/collections/utils";
  import DropZone from "$lib/components/DropZone.svelte";
  import { getAppViewer } from "$lib/app/api.remote";
  import { handleUpload } from "$lib/sheets/upload";
  import { getSheetsByCollectionId } from "$lib/sheets/api.remote";
  import {
    createCollection,
    getCollectionByPath,
    getDirectDescendantsOfCollection,
  } from "$lib/collections/api.remote";
  import CreateCollectionDialog from "$lib/collections/dialogs/CreateCollectionDialog.svelte";
  import { runRemoteAction } from "$lib/utils";
  import ClientOnly from "$lib/components/ClientOnly.svelte";

  type AppUser = {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const collection = $derived(await getCollectionByPath({ collectionPath }));
  const collectionId = $derived(collection.id);
  const sheets = $derived(await getSheetsByCollectionId(collectionId));
  const viewer = $derived(await getAppViewer());
  const user = $derived((viewer as AppUser | null) ?? null);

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
  onUpload={(files) => handleUpload({ files, collectionId })}
  class="relative min-h-screen"
>
  <!-- Color Bar -->
  <div class="h-1 w-screen mb-8" style="background-color: {colors.line}"></div>

  <div class="mx-auto px-4 max-w-7xl space-y-8">
    <!-- Navigation -->
    <div class="flex items-center justify-between gap-4">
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
      <UserMenu {user} />
    </div>

    <CollectionsSection
      {collectionPath}
      onCreate={() => (isCreateDialogOpen = true)}
    />

    <SheetsSection {collectionPath} {collectionId} />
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
