<script lang="ts">
  // Root page for the fresh workspace.
  // Legacy application is available under /v0
</script>

<section class="min-h-[60vh] flex flex-col items-center justify-center px-6">
  <h1 class="text-3xl font-extrabold mb-4">Welcome to your fresh Ulam workspace</h1>
  <p class="text-muted-foreground mb-6 max-w-2xl text-center">
    The legacy application (current implementation) has been moved to
    <a href="/v0" class="text-primary underline">/v0</a>. You can start building new routes at the root of the project.
  </p>

  <div class="flex gap-3">
    <a
      href="/v0"
      class="rounded-md bg-primary px-4 py-2 text-primary-foreground hover:opacity-95 transition"
    >
      Open legacy v0
    </a>

    <a
      href="/v0"
      class="rounded-md border px-4 py-2 text-sm hover:bg-accent/5 transition"
    >
      Browse /v0 routes
    </a>
  </div>
</section>
