<script lang="ts">
  import CollectionsSection from "$lib/collections/Section.svelte";
  import DropZone from "$lib/components/DropZone.svelte";
  import SheetsGrid from "$lib/sheets/Grid.svelte";
  import { FileText } from "@lucide/svelte";
  import type { CollectionWithCounts } from "$lib/server/db";
  import type { Sheet } from "$lib/server/db/schema";
  import {
    createSheet as createSheetCommand,
    extractProblems,
    solveProblem as solveProblemCommand,
  } from "$lib/sheets/api.remote";
  import { createProblems } from "$lib/problems/api.remote";

  const { data } = $props<{
    data: {
      sheets: Sheet[];
      collections: CollectionWithCounts[];
    };
  }>();

  async function handleUpload(files: File[]): Promise<void> {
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

      await createSheetCommand({
        id: sheetId,
        name: sheetName,
        collectionId: null,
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
          await solveProblemCommand({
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
</script>

<DropZone onUpload={handleUpload} class="relative min-h-screen">
  <div class="mx-auto px-4 pt-12 pb-16 max-w-7xl">
    <CollectionsSection collections={data.collections} />
    <div class="flex items-center gap-3 mb-6">
      <FileText class="w-5 h-5 text-muted-foreground" />
      <h2 class="text-lg font-semibold tracking-tight">Sheets</h2>
    </div>
    <SheetsGrid sheets={data.sheets} collections={data.collections} />
  </div>
</DropZone>
