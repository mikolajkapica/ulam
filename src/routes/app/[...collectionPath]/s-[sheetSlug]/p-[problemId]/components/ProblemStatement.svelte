<script lang="ts">
  import { renderMarkdown } from "$lib/utils";

  let { statement }: { statement: string } = $props();

  const renderedStatementHtml = $derived(renderMarkdown(statement));
</script>

<section
  class="prose prose-base max-w-none dark:prose-invert [&>p]:my-5 text-foreground"
>
  {@html renderedStatementHtml}
</section>
