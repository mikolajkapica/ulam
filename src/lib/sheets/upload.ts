// TODO we should just send a command to the backend
// and it should just handle extraction, sheet creation and problem creation
// problem creation should happen progressively meaning sheet should have

import { createSheet } from "./api.remote";
import {
  createProblems,
  extractProblems,
  solveProblem,
} from "@/problems/api.remote";

// ready and processing/pending problems
export async function handleUpload({
  files,
  collectionId,
}: {
  files: File[];
  collectionId: string | null;
}): Promise<void> {
  try {
    const extractions = await Promise.all(
      files.map(async (file) => {
        const text = await file.text();
        return extractProblems({
          fileData: text,
          mimeType: file.type,
          fileName: file.name,
        });
      }),
    );
    const problems = extractions.flatMap((e) => e.problems);
    const sheetName = files[0].name.replace(/\.[^/.]+$/, "");
    const sheetId = crypto.randomUUID();

    await createSheet({
      id: sheetId,
      name: sheetName,
      collectionId,
      createdAt: Date.now(),
    });

    await createProblems(
      problems.map((p) => ({
        id: p.id,
        sheetId,
        statement: p.statement,
      })),
    );

    void Promise.all(
      problems.map(async (p) => {
        await solveProblem({
          problemId: p.id,
          statement: p.statement,
        });
      }),
    );
  } catch (error) {
    console.error("Error extracting problems:", error);
    alert("Failed to extract problems from file");
  }
}
