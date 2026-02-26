<script lang="ts">
  import { page } from "$app/state";
  import { ChevronLeft } from "@lucide/svelte";
  import CollectionsSection from "$lib/features/workspace/components/collections-section.svelte";
  import SheetsSection from "$lib/features/workspace/components/sheets-section.svelte";
  import DropZone from "$lib/components/drop-zone.svelte";
  import { getAppViewer } from "$lib/features/app/api.remote";
  import { handleUpload } from "$lib/features/sheets/upload";
  import { getSheetsByCollectionId } from "$lib/features/sheets/api.remote";
  import {
    createCollection,
    getCollectionByPath,
    getDirectDescendantsOfCollection,
  } from "$lib/features/collections/api.remote";
  import { textBookColors } from "$lib/features/collections/utils";
  import CreateCollectionDialog from "$lib/features/collections/dialogs/create-collection-dialog.svelte";
  import ClientOnly from "$lib/components/client-only.svelte";
  import { runRemoteAction } from "$lib/utils";
  import { useDialogState } from "../runes/use-dialog-state.svelte";
    import UserMenu from "$lib/features/account/components/user-menu.svelte";

  const collectionPath = $derived(page.params.collectionPath ?? "");
  const collection = $derived(await getCollectionByPath({ collectionPath }));
  const collectionId = $derived(collection.id);
  const sheets = $derived(await getSheetsByCollectionId(collectionId));
  const colors = $derived(textBookColors(collection?.colorHue ?? 0));
  const createCollectionDialog = useDialogState();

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

  const viewer = $derived(await getAppViewer());
  const user = $derived(viewer);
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
      <div class="min-w-0">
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
      </div>
      <UserMenu {user} />
    </div>

    <CollectionsSection
      {collectionPath}
      onCreate={createCollectionDialog.open}
    />

    <SheetsSection {collectionPath} {collectionId} />
  </div></DropZone
>

<ClientOnly>
  <CreateCollectionDialog
    isOpen={createCollectionDialog.state.isOpen}
    onOpenChange={createCollectionDialog.onOpenChange}
    onConfirm={handleCreateCollection}
    onCancel={() => {}}
  />
</ClientOnly>
