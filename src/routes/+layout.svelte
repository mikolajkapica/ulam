<script lang="ts">
  import "../app.css";
</script>

<svelte:head>
  <title>Ulam — Fresh start</title>
  <meta name="description" content="Ulam — Fresh start. Legacy app is available under /v0" />
</svelte:head>

<div class="min-h-screen bg-background text-foreground">
  <header class="border-b">
    <div class="container mx-auto p-4 flex items-center justify-between">
      <h1 class="text-lg font-bold">Ulam</h1>
      <nav>
        <a href="/v0" class="text-sm text-muted-foreground hover:underline">Open legacy v0</a>
      </nav>
    </div>
  </header>

  <main class="container mx-auto p-6">
    <slot />
  </main>
</div>
