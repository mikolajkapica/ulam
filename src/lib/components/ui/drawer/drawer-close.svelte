<script lang="ts">
  import { Drawer as DrawerPrimitive } from "vaul-svelte";

  let { ref = $bindable(null), ...restProps } = $props();
</script>

<DrawerPrimitive.Close bind:el={ref} data-slot="drawer-close" {...restProps} />
