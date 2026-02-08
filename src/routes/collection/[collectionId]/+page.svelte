<script lang="ts">
  import DropZone from "$lib/components/DropZone.svelte";
  import SheetPreview from "$lib/components/SheetPreview.svelte";
  import {
    api,
    type SheetWithCount,
    type Collection,
    type CollectionWithCounts,
  } from "$lib/api";
  import { getTextbookColorById } from "$lib/utils";
  import { invalidateAll } from "$app/navigation";
  import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import * as Select from "$lib/components/ui/select/index.js";
  import { ChevronLeft } from "@lucide/svelte";

  const { data } = $props<{
    data: {
      collection: Collection;
      sheets: SheetWithCount[];
      otherCollections: CollectionWithCounts[];
    };
  }>();

  let previewOpen = $state(false);
  let previewProblems = $state<Array<{ id: string; statement: string }>>([]);
  let sheetName = $state("");
  let fileInput = $state<HTMLInputElement>();
  let uploading = $state(false);
  let isDuplicate = $state(false);

  // Sheet management state
  let renameDialogOpen = $state(false);
  let deleteDialogOpen = $state(false);
  let selectedSheet = $state<SheetWithCount | null>(null);
  let newSheetName = $state("");

  // Move to collection state
  let moveToCollectionDialogOpen = $state(false);
  let selectedCollectionIdForMove = $state<string | undefined>(undefined);

  // Helper to get collection name by id
  function getCollectionName(id: string | undefined): string {
    if (!id) return "Select a collection";
    const collection = data.otherCollections.find(
      (c: CollectionWithCounts) => c.id === id,
    );
    return collection?.name ?? "Select a collection";
  }

  async function upload(files: File[]) {
    uploading = true;

    try {
      const extractions = await Promise.all(
        files.map((file) => api.extractProblems(file)),
      );
      const problems = extractions.flatMap((e) => e.problems);

      previewProblems = problems;
      const proposedName = files[0].name.replace(/\.[^/.]+$/, "");
      sheetName = proposedName;

      isDuplicate = data.sheets.some(
        (sheet: SheetWithCount) =>
          sheet.name.toLowerCase() === proposedName.toLowerCase(),
      );

      previewOpen = true;
    } catch (error) {
      console.error("Error extracting problems:", error);
      alert("Failed to extract problems from file");
    } finally {
      uploading = false;
    }
  }

  async function createSheet() {
    const sheetId = crypto.randomUUID();

    await api.createSheet({
      id: sheetId,
      name: sheetName,
      collectionId: data.collection.id,
      createdAt: Date.now(),
    });

    await api.createProblems(
      previewProblems.map((p) => ({
        id: p.id,
        sheetId: sheetId,
        statement: p.statement,
        state: "processing",
        userSolution: null,
        agentSolution: null,
        hintSteps: null,
        createdAt: Date.now(),
      })),
    );

    previewOpen = false;

    if (fileInput) {
      fileInput.value = "";
    }

    // Solve problems in the background
    Promise.all(
      previewProblems.map(async (p) => {
        const solution = await api.solveProblem({ statement: p.statement });
        await api.updateProblemAgentSolutionAndHints(
          p.id,
          solution.solution,
          JSON.stringify(solution.hintSteps),
        );
      }),
    );

    await invalidateAll();
  }

  function cancelPreview() {
    previewOpen = false;
    previewProblems = [];
    sheetName = "";
    if (fileInput) {
      fileInput.value = "";
    }
  }

  async function onFileChange(e: Event) {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      await upload(Array.from(target.files));
    }
  }

  function openRenameDialog(sheet: SheetWithCount) {
    selectedSheet = sheet;
    newSheetName = sheet.name;
    renameDialogOpen = true;
  }

  function openDeleteDialog(sheet: SheetWithCount) {
    selectedSheet = sheet;
    deleteDialogOpen = true;
  }

  async function renameSheet() {
    if (!selectedSheet) return;

    try {
      await api.updateSheet({
        id: selectedSheet.id,
        name: newSheetName,
      });
      renameDialogOpen = false;
      await invalidateAll();
    } catch (error) {
      console.error("Error renaming sheet:", error);
      alert("Failed to rename sheet");
    }
  }

  async function deleteSheet() {
    if (!selectedSheet) return;

    try {
      await api.deleteSheet({
        id: selectedSheet.id,
      });
      deleteDialogOpen = false;
      await invalidateAll();
    } catch (error) {
      console.error("Error deleting sheet:", error);
      alert("Failed to delete sheet");
    }
  }

  async function removeFromCollection() {
    if (!selectedSheet) return;

    try {
      await api.updateSheet({
        id: selectedSheet.id,
        collectionId: null,
      });
      deleteDialogOpen = false;
      await invalidateAll();
    } catch (error) {
      console.error("Error removing sheet from collection:", error);
      alert("Failed to remove sheet from collection");
    }
  }

  function openMoveToCollectionDialog(sheet: SheetWithCount) {
    selectedSheet = sheet;
    selectedCollectionIdForMove = undefined;
    moveToCollectionDialogOpen = true;
  }

  async function moveSheetToCollection() {
    if (!selectedSheet || !selectedCollectionIdForMove) return;

    try {
      await api.updateSheet({
        id: selectedSheet.id,
        collectionId: selectedCollectionIdForMove,
      });
      moveToCollectionDialogOpen = false;
      await invalidateAll();
    } catch (error) {
      console.error("Error moving sheet to collection:", error);
      alert("Failed to move sheet to collection");
    }
  }

  function navigateToSheet(sheetId: string) {
    window.location.href = `/${sheetId}`;
  }
</script>

<DropZone onUpload={upload} class="h-screen">
  {@const colors = getTextbookColorById(data.collection.color)}
  <!-- Colored header line -->
  <div class="h-1 w-full" style="background-color: {colors.line}"></div>

  <div class="mx-auto px-4 pt-8 pb-16 max-w-7xl">
    <!-- Header with back button -->
    <div class="flex items-center gap-3 mb-8">
      <a
        href="/"
        class="flex items-center justify-center w-10 h-10 rounded-lg bg-card border hover:bg-accent/50 transition-colors"
      >
        <ChevronLeft class="w-5 h-5" />
      </a>
      <div>
        <h1 class="text-2xl font-bold tracking-tight">
          {data.collection.name}
        </h1>
        <p class="text-sm text-muted-foreground">
          {data.sheets.length} sheet{data.sheets.length !== 1 ? "s" : ""}
        </p>
      </div>
    </div>

    <!-- Sheets grid -->
    <div
      class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
    >
      {#each data.sheets as sheet (sheet.id)}
        <ContextMenu.Root>
          <ContextMenu.Trigger
            class="group relative flex flex-col rounded-lg border bg-card text-card-foreground overflow-hidden transition-colors hover:bg-accent/50 cursor-pointer"
            onclick={() => navigateToSheet(sheet.id)}
          >
            <!-- Notebook spine -->
            <div
              class="absolute inset-y-0 left-0 w-1.5 bg-muted-foreground/20 group-hover:bg-muted-foreground/30 transition-colors pointer-events-none"
            ></div>

            <!-- Ruled lines + content -->
            <div
              class="ruled-lines min-h-[360px] pl-5 pr-3.5 pt-4 pb-4 flex flex-col justify-between"
            >
              <span class="text-sm font-semibold leading-snug line-clamp-3">
                {sheet.name}
              </span>
              <span class="text-xs text-muted-foreground mt-auto pt-2">
                {new Date(sheet.createdAt).toLocaleDateString()}
              </span>
            </div>
          </ContextMenu.Trigger>
          <ContextMenu.Content class="w-48">
            <ContextMenu.Item
              onclick={() => openRenameDialog(sheet)}
              onkeydown={(e) => {
                if (e.key === "Enter") openRenameDialog(sheet);
              }}
            >
              Rename
            </ContextMenu.Item>
            {#if data.otherCollections.length > 0}
              <ContextMenu.Item
                onclick={() => openMoveToCollectionDialog(sheet)}
                onkeydown={(e) => {
                  if (e.key === "Enter") openMoveToCollectionDialog(sheet);
                }}
              >
                Move to collection
              </ContextMenu.Item>
            {/if}
            <ContextMenu.Item
              onclick={() => {
                selectedSheet = sheet;
                removeFromCollection();
              }}
              onkeydown={(e) => {
                if (e.key === "Enter") {
                  selectedSheet = sheet;
                  removeFromCollection();
                }
              }}
            >
              Remove from collection
            </ContextMenu.Item>
            <ContextMenu.Item
              onclick={() => openDeleteDialog(sheet)}
              onkeydown={(e) => {
                if (e.key === "Enter") openDeleteDialog(sheet);
              }}
            >
              Delete
            </ContextMenu.Item>
          </ContextMenu.Content>
        </ContextMenu.Root>
      {/each}

      <!-- Upload card -->
      <button
        onclick={() => fileInput?.click()}
        disabled={uploading}
        class="group flex flex-col items-center justify-center rounded-lg border border-dashed bg-card text-muted-foreground min-h-[360px] transition-colors hover:bg-accent/50 hover:text-foreground hover:border-solid disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
      >
        {#if uploading}
          <svg
            class="size-5 animate-spin"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              class="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              stroke-width="4"
            ></circle>
            <path
              class="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            ></path>
          </svg>
          <span class="text-xs mt-2">Uploading...</span>
        {:else}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="size-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 4.5v15m7.5-7.5h-15"
            />
          </svg>
          <span class="text-xs mt-2">Add sheet</span>
        {/if}
      </button>
    </div>

    <input
      bind:this={fileInput}
      type="file"
      class="hidden"
      onchange={onFileChange}
      accept=".pdf,image/*"
    />
  </div>
</DropZone>

<!-- Rename Sheet Dialog -->
<Dialog.Root bind:open={renameDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Rename Sheet</Dialog.Title>
    </Dialog.Header>
    <div class="space-y-4">
      <Input
        placeholder="Sheet name"
        bind:value={newSheetName}
        onkeydown={(e) => {
          if (e.key === "Enter") renameSheet();
        }}
      />
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (renameDialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={renameSheet}>Rename</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<!-- Delete Sheet Dialog -->
<Dialog.Root bind:open={deleteDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Delete Sheet</Dialog.Title>
      <Dialog.Description>
        Are you sure you want to delete "{selectedSheet?.name}"? This action
        cannot be undone.
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (deleteDialogOpen = false)}>
        Cancel
      </Button>
      <Button variant="destructive" onclick={deleteSheet}>Delete</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<!-- Move to Collection Dialog -->
<Dialog.Root bind:open={moveToCollectionDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Move to Collection</Dialog.Title>
      <Dialog.Description>
        Choose a collection to move "{selectedSheet?.name}" into.
      </Dialog.Description>
    </Dialog.Header>
    <div class="space-y-4">
      <Select.Root type="single" bind:value={selectedCollectionIdForMove}>
        <Select.Trigger class="w-full">
          {getCollectionName(selectedCollectionIdForMove)}
        </Select.Trigger>
        <Select.Content>
          {#each data.otherCollections as collection (collection.id)}
            <Select.Item value={collection.id} label={collection.name}>
              {collection.name}
            </Select.Item>
          {/each}
        </Select.Content>
      </Select.Root>
    </div>
    <Dialog.Footer>
      <Button
        variant="outline"
        onclick={() => (moveToCollectionDialogOpen = false)}
      >
        Cancel
      </Button>
      <Button
        onclick={moveSheetToCollection}
        disabled={!selectedCollectionIdForMove}
      >
        Move
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<SheetPreview
  bind:open={previewOpen}
  bind:sheetName
  problems={previewProblems}
  {isDuplicate}
  onConfirm={createSheet}
  onCancel={cancelPreview}
/>

<style>
  .ruled-lines {
    background-image: repeating-linear-gradient(
      transparent,
      transparent 23px,
      var(--border) 23px,
      var(--border) 24px
    );
    background-position: 0 11px;
  }
</style>
