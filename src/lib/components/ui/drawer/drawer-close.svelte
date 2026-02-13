<script lang="ts">
  import { Drawer as DrawerPrimitive } from "vaul-svelte";
  import type { Dialog as DialogPrimitive } from "bits-ui";

  let { ...restProps }: DialogPrimitive.CloseProps = $props();
</script>

<DrawerPrimitive.Close data-slot="drawer-close" {...restProps} />
