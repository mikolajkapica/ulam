<script>
  import DashboardView from "@/views/DashboardView.svelte";
</script>

<svelte:boundary>
  <DashboardView />

  {#snippet pending()}
    <div></div>
  {/snippet}
</svelte:boundary>
