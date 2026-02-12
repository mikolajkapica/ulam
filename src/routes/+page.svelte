<script lang="ts">
  import DashboardView from "@/views/DashboardView.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<DashboardView collections={data.collections} />
