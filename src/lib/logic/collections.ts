import type { CollectionWithCounts } from "$lib/api";
import type { api } from "$lib/api";
import { TEXTBOOK_COLORS } from "$lib/utils";

type CollectionsHandlersConfig = {
  api: typeof api;
  getSelectedCollection: () => CollectionWithCounts | null;
  getNewCollectionName: () => string;
  getCustomHue: () => number;
  setCreateDialogOpen: (value: boolean) => void;
  setRenameDialogOpen: (value: boolean) => void;
  setDeleteDialogOpen: (value: boolean) => void;
  setChangeColorDialogOpen: (value: boolean) => void;
  setSelectedCollection: (value: CollectionWithCounts | null) => void;
  setNewCollectionName: (value: string) => void;
  setCustomHue: (value: number) => void;
  invalidate: () => Promise<void>;
};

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

export function createCollectionsHandlers(config: CollectionsHandlersConfig) {
  async function createCollection() {
    const name = config.getNewCollectionName().trim();
    if (!name) return;

    try {
      const randomColor =
        TEXTBOOK_COLORS[Math.floor(Math.random() * TEXTBOOK_COLORS.length)];

      await config.api.createCollection({
        id: crypto.randomUUID(),
        name,
        color: randomColor.id,
        createdAt: Date.now(),
      });
      config.setCreateDialogOpen(false);
      config.setNewCollectionName("");
      await config.invalidate();
    } catch (error) {
      console.error("Error creating collection:", error);
      alert("Failed to create collection");
    }
  }

  function openCreateDialog() {
    config.setNewCollectionName("");
    config.setCreateDialogOpen(true);
  }

  function openRenameCollectionDialog(collection: CollectionWithCounts) {
    config.setSelectedCollection(collection);
    config.setNewCollectionName(collection.name);
    config.setRenameDialogOpen(true);
  }

  function openDeleteCollectionDialog(collection: CollectionWithCounts) {
    config.setSelectedCollection(collection);
    config.setDeleteDialogOpen(true);
  }

  async function renameCollection() {
    const selectedCollection = config.getSelectedCollection();
    if (!selectedCollection) return;

    try {
      await config.api.updateCollection({
        id: selectedCollection.id,
        name: config.getNewCollectionName(),
      });
      config.setRenameDialogOpen(false);
      await config.invalidate();
    } catch (error) {
      console.error("Error renaming collection:", error);
      alert("Failed to rename collection");
    }
  }

  async function deleteCollection() {
    const selectedCollection = config.getSelectedCollection();
    if (!selectedCollection) return;

    try {
      await config.api.deleteCollection({
        id: selectedCollection.id,
      });
      config.setDeleteDialogOpen(false);
      await config.invalidate();
    } catch (error) {
      console.error("Error deleting collection:", error);
      alert("Failed to delete collection");
    }
  }

  function openChangeColorDialog(collection: CollectionWithCounts) {
    config.setSelectedCollection(collection);

    if (collection.color.startsWith("custom:")) {
      config.setCustomHue(parseInt(collection.color.substring(7)));
    } else {
      config.setCustomHue(210);
    }

    config.setChangeColorDialogOpen(true);
  }

  async function changeCollectionColor() {
    const selectedCollection = config.getSelectedCollection();
    if (!selectedCollection) return;

    const colorToUse = `custom:${config.getCustomHue()}`;

    try {
      await config.api.updateCollection({
        id: selectedCollection.id,
        color: colorToUse,
      });
      config.setChangeColorDialogOpen(false);
      await config.invalidate();
    } catch (error) {
      console.error("Error changing collection color:", error);
      alert("Failed to change collection color");
    }
  }

  function navigateToCollection(collectionId: string) {
    window.location.href = `/collection/${collectionId}`;
  }

  return {
    changeCollectionColor,
    createCollection,
    deleteCollection,
    hueToHex,
    navigateToCollection,
    openChangeColorDialog,
    openCreateDialog,
    openDeleteCollectionDialog,
    openRenameCollectionDialog,
    renameCollection,
  };
}
