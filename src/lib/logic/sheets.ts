import type { CollectionWithCounts, SheetWithCount } from "$lib/api";
import type { api } from "$lib/api";

type PreviewProblem = { id: string; statement: string };

type SheetsHandlersConfig = {
  api: typeof api;
  getSheets: () => SheetWithCount[];
  getOtherCollections: () => CollectionWithCounts[];
  getCollectionId: () => string | null;
  getPreviewProblems: () => PreviewProblem[];
  getSheetName: () => string;
  getSelectedSheet: () => SheetWithCount | null;
  getSelectedCollectionIdForMove: () => string | undefined;
  getFileInput: () => HTMLInputElement | undefined;
  setPreviewOpen: (value: boolean) => void;
  setPreviewProblems: (value: PreviewProblem[]) => void;
  setSheetName: (value: string) => void;
  setUploading: (value: boolean) => void;
  setIsDuplicate: (value: boolean) => void;
  setRenameDialogOpen: (value: boolean) => void;
  setDeleteDialogOpen: (value: boolean) => void;
  setMoveToCollectionDialogOpen: (value: boolean) => void;
  setSelectedSheet: (value: SheetWithCount | null) => void;
  setNewSheetName: (value: string) => void;
  setSelectedCollectionIdForMove: (value: string | undefined) => void;
  invalidate: () => Promise<void>;
};

export function createSheetsHandlers(config: SheetsHandlersConfig) {
  function getCollectionName(id: string | undefined): string {
    if (!id) return "Select a collection";
    const collection = config.getOtherCollections().find((c) => c.id === id);
    return collection?.name ?? "Select a collection";
  }

  async function upload(files: File[]) {
    config.setUploading(true);

    try {
      const extractions = await Promise.all(
        files.map((file) => config.api.extractProblems(file)),
      );
      const problems = extractions.flatMap((e) => e.problems);

      config.setPreviewProblems(problems);
      const proposedName = files[0].name.replace(/\.[^/.]+$/, "");
      config.setSheetName(proposedName);

      const isDuplicate = config
        .getSheets()
        .some(
          (sheet) => sheet.name.toLowerCase() === proposedName.toLowerCase(),
        );
      config.setIsDuplicate(isDuplicate);

      config.setPreviewOpen(true);
    } catch (error) {
      console.error("Error extracting problems:", error);
      alert("Failed to extract problems from file");
    } finally {
      config.setUploading(false);
    }
  }

  async function createSheet() {
    const sheetId = crypto.randomUUID();
    const sheetName = config.getSheetName();
    const previewProblems = config.getPreviewProblems();

    await config.api.createSheet({
      id: sheetId,
      name: sheetName,
      collectionId: config.getCollectionId(),
      createdAt: Date.now(),
    });

    await config.api.createProblems(
      previewProblems.map((p) => ({
        id: p.id,
        sheetId,
        statement: p.statement,
        state: "processing",
        userSolution: null,
        agentSolution: null,
        hintSteps: null,
        createdAt: Date.now(),
      })),
    );

    config.setPreviewOpen(false);

    const input = config.getFileInput();
    if (input) {
      input.value = "";
    }

    void Promise.all(
      previewProblems.map(async (p) => {
        const solution = await config.api.solveProblem({
          statement: p.statement,
        });
        await config.api.updateProblemAgentSolutionAndHints(
          p.id,
          solution.solution,
          JSON.stringify(solution.hintSteps),
        );
      }),
    );

    await config.invalidate();
  }

  function cancelPreview() {
    config.setPreviewOpen(false);
    config.setPreviewProblems([]);
    config.setSheetName("");
    const input = config.getFileInput();
    if (input) {
      input.value = "";
    }
  }

  async function onFileChange(e: Event) {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      await upload(Array.from(target.files));
    }
  }

  function openRenameDialog(sheet: SheetWithCount) {
    config.setSelectedSheet(sheet);
    config.setNewSheetName(sheet.name);
    config.setRenameDialogOpen(true);
  }

  function openDeleteDialog(sheet: SheetWithCount) {
    config.setSelectedSheet(sheet);
    config.setDeleteDialogOpen(true);
  }

  async function renameSheet() {
    const selectedSheet = config.getSelectedSheet();
    if (!selectedSheet) return;

    try {
      await config.api.updateSheet({
        id: selectedSheet.id,
        name: config.getSheetName(),
      });
      config.setRenameDialogOpen(false);
      await config.invalidate();
    } catch (error) {
      console.error("Error renaming sheet:", error);
      alert("Failed to rename sheet");
    }
  }

  async function deleteSheet() {
    const selectedSheet = config.getSelectedSheet();
    if (!selectedSheet) return;

    try {
      await config.api.deleteSheet({ id: selectedSheet.id });
      config.setDeleteDialogOpen(false);
      await config.invalidate();
    } catch (error) {
      console.error("Error deleting sheet:", error);
      alert("Failed to delete sheet");
    }
  }

  async function removeFromCollection() {
    const selectedSheet = config.getSelectedSheet();
    if (!selectedSheet) return;

    try {
      await config.api.updateSheet({
        id: selectedSheet.id,
        collectionId: null,
      });
      config.setDeleteDialogOpen(false);
      await config.invalidate();
    } catch (error) {
      console.error("Error removing sheet from collection:", error);
      alert("Failed to remove sheet from collection");
    }
  }

  function openMoveToCollectionDialog(sheet: SheetWithCount) {
    config.setSelectedSheet(sheet);
    config.setSelectedCollectionIdForMove(undefined);
    config.setMoveToCollectionDialogOpen(true);
  }

  async function moveSheetToCollection() {
    const selectedSheet = config.getSelectedSheet();
    const selectedCollectionIdForMove = config.getSelectedCollectionIdForMove();
    if (!selectedSheet || !selectedCollectionIdForMove) return;

    try {
      await config.api.updateSheet({
        id: selectedSheet.id,
        collectionId: selectedCollectionIdForMove,
      });
      config.setMoveToCollectionDialogOpen(false);
      await config.invalidate();
    } catch (error) {
      console.error("Error moving sheet to collection:", error);
      alert("Failed to move sheet to collection");
    }
  }

  function navigateToSheet(sheetId: string) {
    window.location.href = `/${sheetId}`;
  }

  return {
    cancelPreview,
    createSheet,
    deleteSheet,
    getCollectionName,
    moveSheetToCollection,
    navigateToSheet,
    onFileChange,
    openDeleteDialog,
    openMoveToCollectionDialog,
    openRenameDialog,
    removeFromCollection,
    renameSheet,
    upload,
  };
}
