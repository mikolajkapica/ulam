<script lang="ts">
  import Card from "./Card.svelte";
  import UploadCard from "./UploadCard.svelte";
  import type { Sheet } from "$lib/server/db/schema";
  import { handleUpload } from "./upload";
  import { getCollectionByPath } from "@/collections/api.remote";

  let { sheets, collectionPath } = $props<{
    sheets: Sheet[];
    collectionPath: string;
  }>();

  let uploading = $state(false);
  let fileInput: HTMLInputElement | undefined;

  async function onFileChange(e: Event): Promise<void> {
    const target = e.target as HTMLInputElement;
    const collection =
      collectionPath === "" ? null : await getCollectionByPath(collectionPath);

    if (target.files && target.files.length > 0) {
      await handleUpload({
        files: Array.from(target.files),
        collectionId: collection?.id ?? null,
      });
    }
  }
</script>

<div class="flex flex-wrap gap-4">
  {#each sheets as sheet (sheet.id)}
    <Card {sheet} {collectionPath} />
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
