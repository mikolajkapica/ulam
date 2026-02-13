<script lang="ts">
  import { Drawer as DrawerPrimitive } from "vaul-svelte";
  import type { Dialog as DialogPrimitive } from "bits-ui";
  import { cn } from "$lib/utils";

  let { class: className, ...restProps }: DialogPrimitive.TitleProps = $props();
</script>

<DrawerPrimitive.Title
  data-slot="drawer-title"
  class={cn("text-foreground font-semibold", className)}
  {...restProps}
/>
