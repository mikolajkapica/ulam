import {
  createSheet as createSheetCommand,
  updateSheet as updateSheetCommand,
  deleteSheet as deleteSheetCommand,
} from "$lib/remote/sheets.remote";
import { extractProblems } from "$lib/remote/extract.remote";
import { solveProblem } from "$lib/remote/solve.remote";
import { createProblems } from "$lib/remote/problems.remote";
import type { ExtractResponse } from "$lib/schemas/extract";

export type SheetData = {
  id: string;
  name: string;
  collectionId: string | null;
  createdAt: number;
};

export class SheetService {
  static async create(
    name: string,
    collectionId: string | null,
    problems: ExtractResponse[],
  ): Promise<string> {
    try {
      const sheetId = crypto.randomUUID();

      await createSheetCommand({
        id: sheetId,
        name,
        collectionId,
        createdAt: Date.now(),
      });

      await createProblems(
        problems
          .flatMap((e) => e.problems)
          .map((p) => ({
            id: p.id,
            sheetId,
            statement: p.statement,
          })),
      );

      return sheetId;
    } catch (error) {
      console.error("Error creating sheet:", error);
      alert("Failed to create sheet");
      throw error;
    }
  }

  static async rename(
    id: string,
    name: string,
    prevCollectionId: string | null,
  ): Promise<void> {
    try {
      await updateSheetCommand({ id, name, prevCollectionId });
    } catch (error) {
      console.error("Error renaming sheet:", error);
      alert("Failed to rename sheet");
      throw error;
    }
  }

  static async delete(id: string, collectionId: string | null): Promise<void> {
    try {
      await deleteSheetCommand({ id, collectionId });
    } catch (error) {
      console.error("Error deleting sheet:", error);
      alert("Failed to delete sheet");
      throw error;
    }
  }

  static async removeFromCollection(
    id: string,
    prevCollectionId: string | null,
  ): Promise<void> {
    try {
      await updateSheetCommand({
        id,
        collectionId: null,
        prevCollectionId,
      });
    } catch (error) {
      console.error("Error removing sheet from collection:", error);
      alert("Failed to remove sheet from collection");
      throw error;
    }
  }

  static async moveToCollection(
    id: string,
    collectionId: string,
    prevCollectionId: string | null,
  ): Promise<void> {
    try {
      await updateSheetCommand({
        id,
        collectionId,
        prevCollectionId,
      });
    } catch (error) {
      console.error("Error moving sheet to collection:", error);
      alert("Failed to move sheet to collection");
      throw error;
    }
  }

  static async extractFromFile(file: File): Promise<ExtractResponse> {
    const text = await file.text();
    return extractProblems({
      fileData: text,
      mimeType: file.type,
      fileName: file.name,
    });
  }

  static async solveProblem(
    problemId: string,
    statement: string,
  ): Promise<void> {
    await solveProblem({ problemId, statement });
  }

  static async uploadFiles(
    files: File[],
    collectionId: string | null,
  ): Promise<string> {
    const extractions: ExtractResponse[] = await Promise.all(
      files.map((file) => this.extractFromFile(file)),
    );
    const problems = extractions.flatMap((e) => e.problems);
    const sheetName = files[0].name.replace(/\.[^/.]+$/, "");

    const sheetId = await this.create(sheetName, collectionId, extractions);

    void Promise.all(
      problems.map(async (p) => {
        await this.solveProblem(p.id, p.statement);
      }),
    );

    return sheetId;
  }
}
