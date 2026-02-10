<script lang="ts">
  import DropZone from "$lib/components/DropZone.svelte";
  import SheetPreview from "$lib/components/SheetPreview.svelte";
  import {
    api,
    type SheetWithCount,
    type CollectionWithCounts,
  } from "$lib/api";
  import { getTextbookColorById, getTextbookColorByIndex } from "$lib/utils";
  import { invalidateAll } from "$app/navigation";
  import * as ContextMenu from "$lib/components/ui/context-menu/index.js";
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import { Plus, BookOpen, FileText, FolderInput } from "@lucide/svelte";
  import * as Select from "$lib/components/ui/select/index.js";

  const { data } = $props<{
    data: { collections: CollectionWithCounts[]; sheets: SheetWithCount[] };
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

  // Collection management state
  let createCollectionDialogOpen = $state(false);
  let renameCollectionDialogOpen = $state(false);
  let deleteCollectionDialogOpen = $state(false);
  let changeColorDialogOpen = $state(false);
  let selectedCollection = $state<CollectionWithCounts | null>(null);
  let newCollectionName = $state("");
  let customHue = $state<number>(210); // Default to a nice blue hue

  // Move to collection state
  let moveToCollectionDialogOpen = $state(false);
  let selectedCollectionIdForMove = $state<string | undefined>(undefined);

  // Helper to get collection name by id
  function getCollectionName(id: string | undefined): string {
    if (!id) return "Select a collection";
    const collection = data.collections.find(
      (c: CollectionWithCounts) => c.id === id,
    );
    return collection?.name ?? "Select a collection";
  }

  // Convert hue to hex color for preview
  function hueToHex(hue: number): string {
    const h = hue / 60;
    const c = 1;
    const x = 1 - Math.abs((h % 2) - 1);

    let r = 0,
      g = 0,
      b = 0;
    if (h >= 0 && h < 1) [r, g, b] = [c, x, 0];
    else if (h >= 1 && h < 2) [r, g, b] = [x, c, 0];
    else if (h >= 2 && h < 3) [r, g, b] = [0, c, x];
    else if (h >= 3 && h < 4) [r, g, b] = [0, x, c];
    else if (h >= 4 && h < 5) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];

    const toHex = (n: number) =>
      Math.round(n * 255)
        .toString(16)
        .padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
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

  // Sheet actions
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

  // Collection actions
  async function createCollection() {
    if (!newCollectionName.trim()) return;

    try {
      // Pick a random color from available colors
      const randomColor =
        TEXTBOOK_COLORS[Math.floor(Math.random() * TEXTBOOK_COLORS.length)];

      await api.createCollection({
        id: crypto.randomUUID(),
        name: newCollectionName.trim(),
        color: randomColor.id,
        createdAt: Date.now(),
      });
      createCollectionDialogOpen = false;
      newCollectionName = "";
      await invalidateAll();
    } catch (error) {
      console.error("Error creating collection:", error);
      alert("Failed to create collection");
    }
  }

  function openRenameCollectionDialog(collection: CollectionWithCounts) {
    selectedCollection = collection;
    newCollectionName = collection.name;
    renameCollectionDialogOpen = true;
  }

  function openDeleteCollectionDialog(collection: CollectionWithCounts) {
    selectedCollection = collection;
    deleteCollectionDialogOpen = true;
  }

  async function renameCollection() {
    if (!selectedCollection) return;

    try {
      await api.updateCollection({
        id: selectedCollection.id,
        name: newCollectionName,
      });
      renameCollectionDialogOpen = false;
      await invalidateAll();
    } catch (error) {
      console.error("Error renaming collection:", error);
      alert("Failed to rename collection");
    }
  }

  async function deleteCollection() {
    if (!selectedCollection) return;

    try {
      await api.deleteCollection({
        id: selectedCollection.id,
      });
      deleteCollectionDialogOpen = false;
      await invalidateAll();
    } catch (error) {
      console.error("Error deleting collection:", error);
      alert("Failed to delete collection");
    }
  }

  function openChangeColorDialog(collection: CollectionWithCounts) {
    selectedCollection = collection;

    // If the collection has a custom color, load the hue value
    if (collection.color.startsWith("custom:")) {
      customHue = parseInt(collection.color.substring(7)); // Extract hue value
    } else {
      // For old preset colors, start with a default hue
      customHue = 210; // Default blue
    }

    changeColorDialogOpen = true;
  }

  async function changeCollectionColor() {
    if (!selectedCollection) return;

    // Always store as custom hue
    const colorToUse = `custom:${customHue}`;

    try {
      await api.updateCollection({
        id: selectedCollection.id,
        color: colorToUse,
      });
      changeColorDialogOpen = false;
      await invalidateAll();
    } catch (error) {
      console.error("Error changing collection color:", error);
      alert("Failed to change collection color");
    }
  }

  function navigateToSheet(sheetId: string) {
    window.location.href = `/${sheetId}`;
  }

  function navigateToCollection(collectionId: string) {
    window.location.href = `/collection/${collectionId}`;
  }
</script>

<DropZone onUpload={upload} class="min-h-screen">
  <div class="mx-auto px-4 pt-12 pb-16 max-w-7xl">
    <!-- Collections Section -->
    {#if data.collections.length > 0 || true}
      <div class="mb-12">
        <div class="flex items-center justify-between mb-6">
          <div class="flex items-center gap-3">
            <BookOpen class="w-5 h-5 text-muted-foreground" />
            <h2 class="text-lg font-semibold tracking-tight">Collections</h2>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onclick={() => {
              newCollectionName = "";
              createCollectionDialogOpen = true;
            }}
            class="gap-2"
          >
            <Plus class="w-4 h-4" />
            New collection
          </Button>
        </div>

        <div
          class="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
        >
          {#each data.collections as collection (collection.id)}
            {@const colors = getTextbookColorById(collection.color)}
            {@const isCustomColor = colors.isCustom || false}
            <ContextMenu.Root>
              <ContextMenu.Trigger
                class="textbook group cursor-pointer"
                onclick={() => navigateToCollection(collection.id)}
              >
                <!-- Textbook spine -->
                <div
                  class="textbook-spine {isCustomColor ? '' : colors.spine}"
                  style={isCustomColor
                    ? `background-color: ${colors.spine}`
                    : ""}
                >
                  <span class="textbook-spine-text">{collection.name}</span>
                </div>

                <!-- Textbook cover -->
                <div
                  class="textbook-cover {isCustomColor
                    ? ''
                    : `bg-gradient-to-br ${colors.bg}`}"
                  style={isCustomColor
                    ? `background: linear-gradient(to bottom right, ${colors.bg.split(",")[0]}, ${colors.bg.split(",")[1]})`
                    : ""}
                >
                  <!-- Embossed border -->
                  <div class="textbook-border"></div>

                  <!-- Title area -->
                  <div class="textbook-content">
                    <h3
                      class="textbook-title {isCustomColor
                        ? ''
                        : colors.accent}"
                      style={isCustomColor ? `color: ${colors.accent}` : ""}
                    >
                      {collection.name}
                    </h3>
                    <div
                      class="textbook-meta {isCustomColor ? '' : colors.accent}"
                      style={isCustomColor ? `color: ${colors.accent}` : ""}
                    >
                      {collection.sheetCount} sheet{collection.sheetCount !== 1
                        ? "s"
                        : ""}
                    </div>
                  </div>

                  <!-- Decorative bottom stripe -->
                  <div
                    class="textbook-stripe {isCustomColor ? '' : colors.spine}"
                    style={isCustomColor
                      ? `background-color: ${colors.spine}`
                      : ""}
                  ></div>
                </div>

                <!-- Page edges -->
                <div class="textbook-pages"></div>
              </ContextMenu.Trigger>
              <ContextMenu.Content class="w-48">
                <ContextMenu.Item
                  onclick={() => openRenameCollectionDialog(collection)}
                  onkeydown={(e) => {
                    if (e.key === "Enter")
                      openRenameCollectionDialog(collection);
                  }}
                >
                  Rename
                </ContextMenu.Item>
                <ContextMenu.Item
                  onclick={() => openChangeColorDialog(collection)}
                  onkeydown={(e) => {
                    if (e.key === "Enter") openChangeColorDialog(collection);
                  }}
                >
                  Change color
                </ContextMenu.Item>
                <ContextMenu.Item
                  onclick={() => openDeleteCollectionDialog(collection)}
                  onkeydown={(e) => {
                    if (e.key === "Enter")
                      openDeleteCollectionDialog(collection);
                  }}
                >
                  Delete
                </ContextMenu.Item>
              </ContextMenu.Content>
            </ContextMenu.Root>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Sheets Section -->
    <div>
      <div class="flex items-center gap-3 mb-6">
        <FileText class="w-5 h-5 text-muted-foreground" />
        <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
      </div>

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
              {#if data.collections.length > 0}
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
            <span class="text-xs mt-2">Upload new</span>
          {/if}
        </button>
      </div>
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

<!-- Create Collection Dialog -->
<Dialog.Root bind:open={createCollectionDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>New Collection</Dialog.Title>
      <Dialog.Description>
        Create a new collection to organize your sheets.
      </Dialog.Description>
    </Dialog.Header>
    <div class="space-y-4">
      <Input
        placeholder="Collection name"
        bind:value={newCollectionName}
        onkeydown={(e) => {
          if (e.key === "Enter") createCollection();
        }}
      />
    </div>
    <Dialog.Footer>
      <Button
        variant="outline"
        onclick={() => (createCollectionDialogOpen = false)}
      >
        Cancel
      </Button>
      <Button onclick={createCollection}>Create</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<!-- Rename Collection Dialog -->
<Dialog.Root bind:open={renameCollectionDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Rename Collection</Dialog.Title>
    </Dialog.Header>
    <div class="space-y-4">
      <Input
        placeholder="Collection name"
        bind:value={newCollectionName}
        onkeydown={(e) => {
          if (e.key === "Enter") renameCollection();
        }}
      />
    </div>
    <Dialog.Footer>
      <Button
        variant="outline"
        onclick={() => (renameCollectionDialogOpen = false)}
      >
        Cancel
      </Button>
      <Button onclick={renameCollection}>Rename</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<!-- Delete Collection Dialog -->
<Dialog.Root bind:open={deleteCollectionDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Delete Collection</Dialog.Title>
      <Dialog.Description>
        Are you sure you want to delete "{selectedCollection?.name}"? This will
        also delete all sheets inside. This action cannot be undone.
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button
        variant="outline"
        onclick={() => (deleteCollectionDialogOpen = false)}
      >
        Cancel
      </Button>
      <Button variant="destructive" onclick={deleteCollection}>Delete</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<!-- Change Collection Color Dialog -->
<Dialog.Root bind:open={changeColorDialogOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Change Collection Color</Dialog.Title>
      <Dialog.Description>
        Select a new color for "{selectedCollection?.name}".
      </Dialog.Description>
    </Dialog.Header>
    <div class="space-y-4">
      <!-- Hue Slider -->
      <div class="space-y-3">
        <label for="customHue" class="text-sm font-medium">
          Choose Collection Color
        </label>

        <div class="space-y-3">
          <div class="relative">
            <input
              id="customHue"
              type="range"
              min="0"
              max="360"
              bind:value={customHue}
              class="hue-slider w-full h-10 rounded-lg appearance-none cursor-pointer"
              style="background: linear-gradient(to right, 
                #ff0000 0%, 
                #ffff00 16.67%, 
                #00ff00 33.33%, 
                #00ffff 50%, 
                #0000ff 66.67%, 
                #ff00ff 83.33%, 
                #ff0000 100%); --thumb-color: {hueToHex(customHue)}"
            />
          </div>

          <!-- Color Information -->
          <div class="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <div
              class="w-12 h-12 rounded-lg border-2 border-border shadow-sm"
              style="background-color: {hueToHex(customHue)}"
            ></div>
            <div class="flex-1">
              <p class="text-sm font-medium">Hue: {customHue}°</p>
              <p class="text-xs text-muted-foreground">
                This color will be applied to "{selectedCollection?.name}"
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={() => (changeColorDialogOpen = false)}>
        Cancel
      </Button>
      <Button onclick={changeCollectionColor}>Change Color</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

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
          {#each data.collections as collection (collection.id)}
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

  /* Textbook 3D styling */
  :global(.textbook) {
    position: relative;
    perspective: 1000px;
    width: 100%;
    height: 280px;
    transform-style: preserve-3d;
  }

  .textbook-spine {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 24px;
    border-radius: 4px 0 0 4px;
    transform: rotateY(-30deg) translateX(-12px);
    transform-origin: right center;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: inset -2px 0 4px rgba(0, 0, 0, 0.3);
    transition: transform 0.3s ease;
  }

  .textbook-spine-text {
    writing-mode: vertical-rl;
    text-orientation: mixed;
    transform: rotate(180deg);
    font-size: 0.65rem;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.9);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    max-height: 90%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .textbook-cover {
    position: absolute;
    inset: 0;
    left: 12px;
    border-radius: 2px 8px 8px 2px;
    box-shadow:
      0 4px 6px -1px rgba(0, 0, 0, 0.1),
      0 2px 4px -2px rgba(0, 0, 0, 0.1),
      inset 0 1px 0 rgba(255, 255, 255, 0.1);
    overflow: hidden;
    transition:
      transform 0.3s ease,
      box-shadow 0.3s ease;
  }

  :global(.textbook:hover) .textbook-cover {
    transform: rotateY(-5deg) translateX(4px);
    box-shadow:
      0 10px 15px -3px rgba(0, 0, 0, 0.2),
      0 4px 6px -4px rgba(0, 0, 0, 0.1),
      inset 0 1px 0 rgba(255, 255, 255, 0.1);
  }

  :global(.textbook:hover) .textbook-spine {
    transform: rotateY(-25deg) translateX(-10px);
  }

  .textbook-border {
    position: absolute;
    inset: 8px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 4px;
    pointer-events: none;
  }

  .textbook-content {
    position: absolute;
    inset: 24px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    text-align: center;
  }

  .textbook-title {
    font-size: 0.875rem;
    font-weight: 700;
    line-height: 1.3;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    max-width: 100%;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 4;
    -webkit-box-orient: vertical;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  }

  .textbook-meta {
    margin-top: 12px;
    font-size: 0.7rem;
    font-weight: 500;
    opacity: 0.8;
    letter-spacing: 0.05em;
  }

  .textbook-stripe {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 24px;
    opacity: 0.6;
  }

  .textbook-pages {
    position: absolute;
    right: 0;
    top: 4px;
    bottom: 4px;
    width: 8px;
    background: repeating-linear-gradient(
      to bottom,
      #f5f5f4 0px,
      #f5f5f4 1px,
      #e7e5e4 1px,
      #e7e5e4 2px
    );
    border-radius: 0 4px 4px 0;
    transform: translateX(4px);
    opacity: 0.8;
  }

  :global(.dark) .textbook-pages {
    background: repeating-linear-gradient(
      to bottom,
      #44403c 0px,
      #44403c 1px,
      #292524 1px,
      #292524 2px
    );
  }

  /* Custom hue slider styling */
  .hue-slider::-webkit-slider-thumb {
    appearance: none;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--thumb-color, #3b82f6);
    border: 3px solid white;
    cursor: pointer;
    box-shadow:
      0 2px 8px rgba(0, 0, 0, 0.4),
      0 0 0 1px rgba(0, 0, 0, 0.1);
    transition: transform 0.1s ease;
  }

  .hue-slider::-webkit-slider-thumb:hover {
    transform: scale(1.15);
  }

  .hue-slider::-moz-range-thumb {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--thumb-color, #3b82f6);
    border: 3px solid white;
    cursor: pointer;
    box-shadow:
      0 2px 8px rgba(0, 0, 0, 0.4),
      0 0 0 1px rgba(0, 0, 0, 0.1);
    transition: transform 0.1s ease;
  }

  .hue-slider::-moz-range-thumb:hover {
    transform: scale(1.15);
  }

  .hue-slider::-webkit-slider-runnable-track {
    height: 40px;
    border-radius: 8px;
    border: 2px solid rgba(0, 0, 0, 0.1);
  }

  .hue-slider::-moz-range-track {
    height: 40px;
    border-radius: 8px;
    border: 2px solid rgba(0, 0, 0, 0.1);
  }

  .hue-slider::-webkit-slider-thumb {
    appearance: none;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--thumb-color);
    border: 3px solid white;
    cursor: pointer;
    box-shadow:
      0 2px 8px rgba(0, 0, 0, 0.4),
      0 0 0 1px rgba(0, 0, 0, 0.1);
    transition: transform 0.1s ease;
  }

  .hue-slider::-webkit-slider-thumb:hover {
    transform: scale(1.15);
  }

  .hue-slider::-moz-range-thumb {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--thumb-color);
    border: 3px solid white;
    cursor: pointer;
    box-shadow:
      0 2px 8px rgba(0, 0, 0, 0.4),
      0 0 0 1px rgba(0, 0, 0, 0.1);
    transition: transform 0.1s ease;
  }

  .hue-slider::-moz-range-thumb:hover {
    transform: scale(1.15);
  }

  .hue-slider::-webkit-slider-runnable-track {
    height: 40px;
    border-radius: 8px;
    border: 2px solid rgba(0, 0, 0, 0.1);
  }

  .hue-slider::-moz-range-track {
    height: 40px;
    border-radius: 8px;
    border: 2px solid rgba(0, 0, 0, 0.1);
  }
</style>
