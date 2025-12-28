<script lang="ts">
  import FileText from "@lucide/svelte/icons/file-text";
  import XIcon from "@lucide/svelte/icons/x";
  import type { UIMessage } from "@tanstack/ai";
  import { ChatClient, fetchServerSentEvents } from "@tanstack/ai-client";
  import { marked } from "marked";
  import { toast } from "svelte-sonner";
  import DOMPurify from "isomorphic-dompurify";
  import { Button } from "@/components/ui/button";
  import type { FileDropZoneProps } from "@/components/ui/file-drop-zone";
  import { displaySize, FileDropZone } from "@/components/ui/file-drop-zone";
  import { Label } from "@/components/ui/label";
  import { onMount } from "svelte";
  import type { Database } from "@tursodatabase/database-wasm/vite";

  let db: Database | undefined;
  let isInitializing = $state(true);

  onMount(async () => {
    try {
      const { connect } = await import("@tursodatabase/database-wasm/vite");
      db = await connect("local.db");

      // await db.exec(`
      //   DROP TABLE IF EXISTS uploads;
      // `);

      await db.exec(`
        CREATE TABLE IF NOT EXISTS uploads (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          bytes BLOB,
          filename TEXT,
          size INTEGER,
          upload_time DATETIME DEFAULT CURRENT_TIMESTAMP
        );
      `);

      const getUploads = db?.prepare("SELECT * FROM uploads;");
      const allUploads = await getUploads.all();
      files = allUploads.map(
        (upload: { bytes: ArrayBuffer; filename: string; size: number }) =>
          new File([upload.bytes], upload.filename, {
            type: "application/pdf",
          }),
      );
    } catch (err) {
      console.error("Database initialization failed:", err);
    } finally {
      isInitializing = false;
    }
  });

  let files = $state<File[]>([]);
  let messages = $state<UIMessage[]>([]);
  let isLoading = $state(false);

  const onUpload: FileDropZoneProps["onUpload"] = async (droppedFiles) => {
    if (db === undefined) {
      console.error("Database not connected!");
      return;
    }

    const insertUpload = db.prepare(
      "INSERT INTO uploads (bytes, filename, size, upload_time) VALUES (?, ?, ?, ?);",
    );

    const actualNewFiles = droppedFiles.filter(
      (file) => !files.some((existingFile) => existingFile.name === file.name),
    );

    await Promise.all(
      actualNewFiles.map(async (file) => {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        return insertUpload.run(bytes, file.name, file.size, file.lastModified);
      }),
    );

    files = [...files, ...actualNewFiles];
  };

  const onFileRejected: FileDropZoneProps["onFileRejected"] = async ({
    reason,
    file,
  }) => {
    toast.error(`${file.name} failed to upload!`, { description: reason });
  };

  const client = new ChatClient({
    connection: fetchServerSentEvents("/api/solve"),
    initialMessages: [],
    onMessagesChange: (newMessages) => {
      messages = newMessages;
    },
    onError: (err) => {
      console.error("ChatClient error:", err);
      toast.error("An error occurred during the chat session.");
    },
  });

  const fileToBase64 = async (file: File) => {
    const buffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(buffer);
    let binaryString = "";
    uint8Array.forEach((byte) => {
      binaryString += String.fromCharCode(byte);
    });
    return btoa(binaryString);
  };

  const fileToDocument = async (file: File) => {
    return {
      type: "document",
      source: {
        type: "data",
        value: await fileToBase64(file),
      },
      metadata: {
        mimeType: file.type,
      },
    } as const;
  };

  const handleSubmit = async (e: SubmitEvent) => {
    e.preventDefault();

    isLoading = true;

    const documents = await Promise.all(files.map(fileToDocument));

    try {
      client.updateOptions({
        body: { documents },
      });
      await client.append({
        role: "user",
        content: "Analyze the following problem sheet.",
      });
    } catch (err) {
      console.error(err);
      toast.error("Failed to send the problem sheet.");
    } finally {
      isLoading = false;
    }
  };
</script>

<form onsubmit={handleSubmit} class="flex flex-col gap-6">
  <div class="flex flex-col gap-2">
    <Label>Problem Sheet (PDF)</Label>
    <FileDropZone
      {files}
      {onUpload}
      {onFileRejected}
      accept="application/pdf"
    />
  </div>

  {#if isInitializing}
    <div class="flex flex-col gap-2">
      {#each Array(3) as _, i (`skeleton-${i}`)}
        <div
          class="border-border bg-muted/20 flex animate-pulse items-center justify-between rounded-md border p-3"
        >
          <div class="flex items-center gap-3">
            <div class="bg-muted size-10 rounded-full"></div>
            <div class="flex flex-col gap-2">
              <div class="bg-muted h-3 w-32 rounded"></div>
              <div class="bg-muted h-2 w-16 rounded"></div>
            </div>
          </div>
        </div>
      {/each}
    </div>
  {:else if files.length > 0}
    <div class="flex flex-col gap-2">
      {#each files as file (file.name)}
        <div
          class="border-border bg-background flex items-center justify-between rounded-md border p-3"
        >
          <div class="flex items-center gap-3">
            <div
              class="bg-muted flex size-10 items-center justify-center rounded-full"
            >
              <FileText class="size-5" />
            </div>
            <div class="flex flex-col">
              <span class="text-sm font-medium">{file.name}</span>
              <span class="text-muted-foreground text-xs"
                >{displaySize(file.size)}</span
              >
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onclick={async () => {
              if (db) {
                await db
                  .prepare("DELETE FROM uploads WHERE filename = (?)")
                  .run(file.name);
              }
              files = files.filter((f) => f !== file);
            }}
            type="button"
          >
            <XIcon class="size-4" />
          </Button>
        </div>
      {/each}
    </div>
  {/if}

  <Button
    type="submit"
    disabled={isLoading || files.length === 0 || isInitializing}
  >
    {isLoading ? "Solving..." : "Solve"}
  </Button>
</form>

{#if messages.length > 0}
  <div class="mt-8 flex flex-col gap-6">
    <h2 class="text-xl font-semibold">Solution</h2>
    <div class="flex flex-col gap-4">
      {#each messages as message, mi (mi)}
        {#if message.role !== "user"}
          <div class="max-w-none rounded-lg border p-4 shadow-sm">
            {#each message.parts as part, i (i)}
              <div
                class="prose dark:prose-invert max-w-none whitespace-pre-wrap"
              >
                {#if part.type === "text"}
                  <!-- eslint-disable svelte/no-at-html-tags -->
                  {@html DOMPurify.sanitize(
                    marked(part.content, { async: false }),
                  )}
                  <!-- eslint-enable svelte/no-at-html-tags -->
                {:else if part.type === "thinking"}
                  <div class="text-muted-foreground italic">
                    Thinking: {part.content}
                  </div>
                {:else if part.type === "tool-call"}
                  <div class="text-blue-500">Calling: {part.name}</div>
                {:else if part.type === "tool-result"}
                  <div class="text-green-500">Result: {part.content}</div>
                {/if}
              </div>
            {/each}
          </div>
        {/if}
      {/each}
    </div>
  </div>
{/if}
