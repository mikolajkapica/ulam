<script lang="ts">
  import type { UIMessage } from "@tanstack/ai";
  import { ChatClient, fetchServerSentEvents } from "@tanstack/ai-client";
  import { marked } from "marked";
  import { toast } from "svelte-sonner";
  import DOMPurify from "isomorphic-dompurify";
  import { Button } from "@/components/ui/button";
  import { onMount } from "svelte";
  import { uploadState, type Node } from "$lib/state.svelte";
  import TreeItem from "./TreeItem.svelte";

  let isMounted = $state(false);

  onMount(async () => {
    isMounted = true;
    if (uploadState.isInitializing) {
      await uploadState.init();
    }
  });

  let messages = $state<UIMessage[]>([]);
  let isLoading = $state(false);

  // Filter root nodes (those without parents)
  let rootNodes = $derived(
    uploadState.nodes.filter((n) => n.parentId === null),
  );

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

  const fileToBase64 = async (bytes: Uint8Array) => {
    let binaryString = "";
    bytes.forEach((byte) => {
      binaryString += String.fromCharCode(byte);
    });
    return btoa(binaryString);
  };

  const nodeToDocument = async (node: Node) => {
    if (node.type !== "file") return null;
    const bytes = await uploadState.getBytes(node.id);
    if (!bytes) return null;
    return {
      type: "document",
      source: {
        type: "data",
        value: await fileToBase64(bytes),
      },
      metadata: {
        mimeType: node.mimeType || "application/pdf",
      },
    } as const;
  };

  const handleSubmit = async (e: SubmitEvent) => {
    e.preventDefault();

    isLoading = true;

    const fileNodes = uploadState.nodes.filter((n) => n.type === "file");
    const documents = (await Promise.all(fileNodes.map(nodeToDocument))).filter(
      Boolean,
    );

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

<form onsubmit={handleSubmit} class="flex h-full flex-col">
  <div class="flex flex-1 flex-col overflow-y-auto">
    {#if isMounted}
      {#if rootNodes.length > 0}
        <div class="flex flex-col gap-1">
          {#each rootNodes as node (node.id)}
            <TreeItem {node} />
          {/each}
        </div>
      {:else}
        <div
          class="text-muted-foreground flex h-full flex-col items-center justify-center p-8 text-center"
        >
          <p class="text-sm">No files uploaded yet.</p>
          <p class="text-xs">Drag and drop files or click the plus icon.</p>
        </div>
      {/if}
    {/if}
  </div>

  {#if isMounted}
    <div class="mt-auto border-t py-4">
      <Button
        type="submit"
        class="w-full"
        disabled={isLoading ||
          uploadState.nodes.length === 0 ||
          uploadState.isInitializing}
      >
        {isLoading ? "Solving..." : "Solve"}
      </Button>
    </div>
  {/if}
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
