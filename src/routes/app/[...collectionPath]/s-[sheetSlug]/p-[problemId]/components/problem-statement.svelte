<script lang="ts">
  import { mathjax } from "$lib/mathjax";
  import { renderMarkdown } from "$lib/utils";

  let { statement }: { statement: string } = $props();

  const renderedStatementHtml = $derived(renderMarkdown(statement));
</script>

<section
  use:mathjax={renderedStatementHtml}
  class="prose-markdown prose-base sm:prose-lg text-foreground [&_mjx-container[display='true']]:my-3"
></section>
