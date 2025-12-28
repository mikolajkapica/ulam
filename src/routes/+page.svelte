<script lang="ts">
  import * as Resizable from "$lib/components/ui/resizable/index.js";
  import ScrollArea from "@/components/ui/scroll-area/scroll-area.svelte";
  import Upload from "@/components/upload.svelte";
</script>

<div class="h-screen overflow-y-hidden">
  <Resizable.PaneGroup direction="horizontal">
    <Resizable.Pane defaultSize={30}>
      <div class="p-4">
        <Upload />
      </div>
    </Resizable.Pane>
    <Resizable.Handle class="w-1" />
    <Resizable.Pane defaultSize={70}>
      <ScrollArea class="h-full">
        <div class="p-4">YYOOO</div>
      </ScrollArea>
    </Resizable.Pane>
  </Resizable.PaneGroup>
</div>
