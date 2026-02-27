<script lang="ts">
  import { getSheetByPath } from "$lib/features/collections/api.remote";
  import { getSheetUploads } from "$lib/features/sheets/api.remote";
  import { page } from "$app/state";
  import { ExternalLink, FileText, Plus } from "@lucide/svelte";

  // Search params
  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived(page.params.sheetSlug ?? "");

  // Navigation links
  const collectionHref = $derived(
    collectionPath ? `/app/${collectionPath}` : "/app",
  );
  const sheetHref = $derived(`${collectionHref}/s-${sheetSlug}`);

  // Data fetching
  const sheet = $derived(await getSheetByPath({ collectionPath, sheetSlug }));
  const uploads = $derived(await getSheetUploads({ sheetId: sheet.id }));

  // TODO move uploads to just /raw/uploadId
  function getRawUrl(uploadId: string, fileName: string) {
    return `${sheetHref}/raw/${encodeURIComponent(fileName)}?id=${uploadId}`;
  }
</script>

<div class="w-full max-w-4xl mx-auto py-10 space-y-8">
  <header class="flex flex-col md:flex-row md:items-end justify-between gap-6">
    <div class="space-y-1.5 w-full md:w-auto">
      <h1 class="text-3xl font-semibold tracking-tight">
        {sheet.name}
      </h1>
    </div>
  </header>
  <section class="space-y-4">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <h2
        class="text-sm font-bold uppercase tracking-widest text-muted-foreground/80"
      >
        Files
      </h2>
    </div>

    <!-- Upload List -->
    {#if uploads.length > 0}
      <div
        class="grid grid-cols-1 divide-y border rounded-lg overflow-hidden bg-card/30"
      >
        {#each uploads as upload (upload.id)}
          {@const rawUrl = getRawUrl(upload.id, upload.fileName)}
          <a
            href={rawUrl}
            target="_blank"
            rel="noreferrer"
            class="flex items-center justify-between gap-4 p-4 group hover:bg-muted/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-1"
          >
            <div class="flex items-center gap-4 min-w-0">
              <div
                class="h-10 w-10 shrink-0 flex items-center justify-center bg-muted rounded-md border shadow-sm overflow-hidden"
              >
                <FileText
                  class="h-5 w-5 text-muted-foreground/70"
                  strokeWidth={1.5}
                />
              </div>

              <div class="flex-col min-w-0 flex">
                <span
                  class="text-sm font-semibold text-foreground/90 truncate group-hover:text-foreground group-hover:underline underline-offset-4 decoration-2 decoration-primary/30"
                >
                  {upload.fileName}
                </span>
              </div>
            </div>

            <div
              class="flex items-center gap-2 rounded-md h-8 text-xs font-medium text-muted-foreground group-hover:text-foreground"
            >
              <span>
                View <ExternalLink class="h-3 w-3 ml-1.5" />
              </span>
            </div>
          </a>
        {/each}
      </div>
    {:else}
      <div
        class="py-16 border-2 border-dashed rounded-xl flex flex-col items-center justify-center text-center bg-muted/20"
      >
        <div
          class="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4"
        >
          <Plus class="h-6 w-6 text-muted-foreground/40" />
        </div>
        <p class="text-sm font-medium text-muted-foreground">
          No resources available.
        </p>
        <p class="text-xs text-muted-foreground/60 mt-1">
          Upload PDF or Image files to start processing.
        </p>
      </div>
    {/if}
  </section>
</div>
