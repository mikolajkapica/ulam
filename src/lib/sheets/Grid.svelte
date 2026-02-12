<script lang="ts">
  import Card from "./Card.svelte";
  import UploadCard from "./UploadCard.svelte";
  import type { Sheet, Collection } from "$lib/server/db/schema";
  import { createSheet } from "./api.remote";
  import {
    createProblems,
    extractProblems,
    solveProblem,
  } from "@/problems/api.remote";

  let {
    sheets,
    collections,
    collectionSlug,
  }: {
    sheets: Sheet[];
    collections: Collection[];
    collectionSlug: string | null;
  } = $props();

  let uploading = $state(false);
  let fileInput: HTMLInputElement | undefined;

  type ExtractResponse = Awaited<ReturnType<typeof extractProblems>>;

  async function handleUpload(files: File[]): Promise<void> {
    uploading = true;

    try {
      const extractions: ExtractResponse[] = await Promise.all(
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

      const collectionId =
        collections.find((c) => c.slug === collectionSlug)?.id ?? null;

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

      if (fileInput) fileInput.value = "";
    } catch (error) {
      console.error("Error extracting problems:", error);
      alert("Failed to extract problems from file");
    } finally {
      uploading = false;
    }
  }

  async function onFileChange(e: Event): Promise<void> {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      await handleUpload(Array.from(target.files));
    }
  }
</script>

<div
  class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
>
  {#each sheets as sheet (sheet.id)}
    <Card {sheet} {collectionSlug} {collections} />
  {/each}

  <UploadCard {uploading} onClick={() => fileInput?.click()} />
</div>

<input
  bind:this={fileInput}
  type="file"
  class="hidden"
  onchange={(e) => onFileChange(e)}
  accept=".pdf,image/*"
/>
