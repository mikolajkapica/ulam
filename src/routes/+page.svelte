<script lang="ts">
  import DashboardView from "@/views/DashboardView.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:boundary>
  <DashboardView {data} />

  {#snippet pending()}
    <div></div>
  {/snippet}
</svelte:boundary>
