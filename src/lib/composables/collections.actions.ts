import type { CollectionWithCounts } from "$lib/db";
import { CollectionService } from "$lib/services/collections.service";
import { hueToHex, navigateToCollection } from "$lib/utils/navigation";

export interface CollectionState {
  createDialogOpen: boolean;
  renameDialogOpen: boolean;
  deleteDialogOpen: boolean;
  changeColorDialogOpen: boolean;
  selectedCollection: CollectionWithCounts | null;
  newCollectionName: string;
  customHue: number;
}

export class CollectionActions {
  constructor(private state: CollectionState) {}

  async createCollection(): Promise<void> {
    const name = this.state.newCollectionName.trim();
    if (!name) return;

    await CollectionService.create(name);
    this.state.createDialogOpen = false;
    this.state.newCollectionName = "";
  }

  openCreateDialog(): void {
    this.state.newCollectionName = "";
    this.state.createDialogOpen = true;
  }

  openRenameDialog(collection: CollectionWithCounts): void {
    this.state.selectedCollection = collection;
    this.state.newCollectionName = collection.name;
    this.state.renameDialogOpen = true;
  }

  openDeleteDialog(collection: CollectionWithCounts): void {
    this.state.selectedCollection = collection;
    this.state.deleteDialogOpen = true;
  }

  async renameCollection(): Promise<void> {
    if (!this.state.selectedCollection) return;

    await CollectionService.rename(
      this.state.selectedCollection.id,
      this.state.newCollectionName,
    );
    this.state.renameDialogOpen = false;
  }

  async deleteCollection(): Promise<void> {
    if (!this.state.selectedCollection) return;

    await CollectionService.delete(this.state.selectedCollection.id);
    this.state.deleteDialogOpen = false;
  }

  openChangeColorDialog(collection: CollectionWithCounts): void {
    this.state.selectedCollection = collection;
    this.state.customHue = CollectionService.parseCustomColor(collection.color);
    this.state.changeColorDialogOpen = true;
  }

  async changeCollectionColor(): Promise<void> {
    if (!this.state.selectedCollection) return;

    await CollectionService.changeColor(
      this.state.selectedCollection.id,
      this.state.customHue,
    );
    this.state.changeColorDialogOpen = false;
  }

  get utils() {
    return {
      hueToHex,
      navigateToCollection,
    };
  }
}
