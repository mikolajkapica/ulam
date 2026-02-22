<script lang="ts">
  import { Pane as PanePrimitive } from "paneforge";
  import type { PaneProps } from "paneforge";

  let { children, ...restProps }: PaneProps = $props();

  function filterUndefinedStyles(props: Record<string, unknown>) {
    const { style, ...rest } = props;
    if (!style || typeof style !== "object") return props;
    const filtered = Object.fromEntries(
      Object.entries(style as Record<string, unknown>).filter(
        ([, v]) => v !== undefined,
      ),
    );
    return { ...rest, style: filtered };
  }
</script>

<PanePrimitive {...restProps}>
  {#snippet child({ props })}
    <div {...filterUndefinedStyles(props)}>
      {@render children?.()}
    </div>
  {/snippet}
</PanePrimitive>
