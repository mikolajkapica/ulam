<script lang="ts">
  import { renderMarkdown } from "$lib/utils";

  let { statement }: { statement: string } = $props();

  const renderedStatementHtml = $derived(renderMarkdown(statement));
</script>

<section
  class="max-w-none text-balance text-base leading-relaxed text-foreground sm:text-lg [&_.katex-display]:my-3 [&_p]:m-0"
>
  {@html renderedStatementHtml}
</section>
