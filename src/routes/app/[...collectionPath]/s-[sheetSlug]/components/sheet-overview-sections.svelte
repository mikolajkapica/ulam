<script lang="ts">
  import type { SheetState } from "$lib/features/sheets/sheet-state";
  import SheetHeader from "./sheet-header.svelte";
  import SheetUploadsSection from "./sheet-uploads-section.svelte";

  type SheetHeaderModel = {
    id: string;
    name: string;
    state: SheetState;
    errorMessage: string | null;
    problemCount: number;
  };

  type Upload = {
    id: string;
    mimeType: string;
    fileName: string | null;
  };

  type Props = {
    sheet: SheetHeaderModel;
    uploads: Upload[];
    getRawUrl: (uploadId: string, fileName: string | null) => string;
    onAddFiles: (files: FileList) => void | Promise<void>;
    onRename: (newName: string) => boolean | Promise<boolean>;
    onRetryExtraction: () => void | Promise<void>;
  };

  let { sheet, uploads, getRawUrl, onAddFiles, onRename, onRetryExtraction }: Props =
    $props();
</script>

<div class="w-full max-w-4xl mx-auto py-10 space-y-8">
  <SheetHeader {sheet} {onRename} {onRetryExtraction} />
  <SheetUploadsSection {uploads} {getRawUrl} {onAddFiles} />
</div>
