import type { CollectionWithCounts, SheetWithCount } from "$lib/db";
import { SheetService } from "$lib/services/sheets.service";
import { getCollectionName } from "$lib/utils/collections";
import { navigateToSheet } from "$lib/utils/navigation";

export interface SheetState {
  uploading: boolean;
  renameDialogOpen: boolean;
  deleteDialogOpen: boolean;
  moveToCollectionDialogOpen: boolean;
  selectedSheet: SheetWithCount | null;
  newSheetName: string;
  selectedCollectionIdForMove: string | undefined;
  fileInput: HTMLInputElement | undefined;
}

export interface SheetConfig {
  collections: CollectionWithCounts[];
  collectionId: string | null;
}

export class SheetActions {
  constructor(
    private state: SheetState,
    private config: SheetConfig,
  ) {}

  async upload(files: File[]): Promise<void> {
    this.state.uploading = true;

    try {
      await SheetService.uploadFiles(files, this.config.collectionId);

      const input = this.state.fileInput;
      if (input) {
        input.value = "";
      }
    } catch (error) {
      console.error("Error extracting problems:", error);
      alert("Failed to extract problems from file");
    } finally {
      this.state.uploading = false;
    }
  }

  async onFileChange(e: Event): Promise<void> {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      await this.upload(Array.from(target.files));
    }
  }

  openRenameDialog(sheet: SheetWithCount): void {
    this.state.selectedSheet = sheet;
    this.state.newSheetName = sheet.name;
    this.state.renameDialogOpen = true;
  }

  openDeleteDialog(sheet: SheetWithCount): void {
    this.state.selectedSheet = sheet;
    this.state.deleteDialogOpen = true;
  }

  async renameSheet(): Promise<void> {
    if (!this.state.selectedSheet) return;

    await SheetService.rename(
      this.state.selectedSheet.id,
      this.state.newSheetName,
      this.config.collectionId,
    );
    this.state.renameDialogOpen = false;
  }

  async deleteSheet(): Promise<void> {
    if (!this.state.selectedSheet) return;

    await SheetService.delete(
      this.state.selectedSheet.id,
      this.config.collectionId,
    );
    this.state.deleteDialogOpen = false;
  }

  async removeFromCollection(): Promise<void> {
    if (!this.state.selectedSheet) return;

    await SheetService.removeFromCollection(
      this.state.selectedSheet.id,
      this.config.collectionId,
    );
    this.state.deleteDialogOpen = false;
  }

  openMoveToCollectionDialog(sheet: SheetWithCount): void {
    this.state.selectedSheet = sheet;
    this.state.selectedCollectionIdForMove = undefined;
    this.state.moveToCollectionDialogOpen = true;
  }

  async moveSheetToCollection(): Promise<void> {
    if (!this.state.selectedSheet || !this.state.selectedCollectionIdForMove)
      return;

    await SheetService.moveToCollection(
      this.state.selectedSheet.id,
      this.state.selectedCollectionIdForMove,
      this.config.collectionId,
    );
    this.state.moveToCollectionDialogOpen = false;
  }

  get utils() {
    return {
      getCollectionName: (id: string | undefined) =>
        getCollectionName(this.config.collections, id),
      navigateToSheet,
    };
  }
}
