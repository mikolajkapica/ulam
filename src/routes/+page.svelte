<script lang="ts">
  import { stateStore } from "$lib/state.svelte";
  import DropZone from "$lib/components/DropZone.svelte";
  import { Button } from "@/components/ui/button";

  let fileInput = $state<HTMLInputElement>();

  async function handleUpload(files: File[]) {
    await stateStore.handleUpload(files);
  }

  async function onFileChange(e: Event) {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      await handleUpload(Array.from(target.files));
    }
  }
</script>

<DropZone onUpload={handleUpload} class="h-screen">
  <div class="max-w-xl mx-auto flex flex-col gap-4 mt-16">
    {#each stateStore.sheets as sheet (sheet.id)}
      <a
        href="/{sheet.id}"
        class="group flex items-baseline justify-between gap-2"
      >
        <span class="group-hover:underline">{sheet.name}</span>
        <span class="text-xs text-gray-400">
          {new Date(sheet.createdAt).toLocaleDateString()}
        </span>
      </a>
    {/each}

    <div>
      <Button
        onclick={() => fileInput?.click()}
        disabled={stateStore.loading}
        class="w-full"
      >
        {stateStore.loading ? "Uploading..." : "Upload new"}
      </Button>
      <input
        bind:this={fileInput}
        type="file"
        class="hidden"
        onchange={onFileChange}
        accept=".pdf,image/*"
      />
    </div>
  </div>
</DropZone>
