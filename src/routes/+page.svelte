<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable/index.js";
  import ScrollArea from "@/components/ui/scroll-area/scroll-area.svelte";
  import Upload from "@/components/upload.svelte";
  import { Settings } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button/index.js";
</script>

<div class="h-screen overflow-y-hidden">
  <Resizable.PaneGroup direction="horizontal">
    <Resizable.Pane defaultSize={30}>
      <div class="flex h-full flex-col p-4">
        <div class="mb-4 flex items-center justify-between">
          <h1 class="text-xl font-bold">Ulam</h1>
        </div>
        <div class="flex-1 overflow-y-auto">
          <Upload />
        </div>
        <div class="mt-auto border-t pt-4">
          <Button
            variant="ghost"
            class="w-full justify-start gap-2"
            href="/settings"
          >
            <Settings class="h-4 w-4" />
            Settings
          </Button>
        </div>
      </div>
    </Resizable.Pane>
    <Resizable.Handle />
    <Resizable.Pane defaultSize={70}>
      <ScrollArea class="h-full">
        <div class="p-4">YYOOO</div>
      </ScrollArea>
    </Resizable.Pane>
  </Resizable.PaneGroup>
</div>
