<script lang="ts">
  import { page } from "$app/state";
  import { Button } from "$lib/components/ui/button";
  import { House, CircleAlert } from "@lucide/svelte";
</script>

<div class="min-h-screen flex items-center justify-center px-4">
  <div class="text-center space-y-6 max-w-md">
    <div class="flex justify-center">
      <div
        class="w-20 h-20 rounded-full bg-muted flex items-center justify-center"
      >
        <CircleAlert class="w-10 h-10 text-muted-foreground" />
      </div>
    </div>

    <div class="space-y-2">
      <h1 class="text-4xl font-bold tracking-tight">
        {page.status}
      </h1>
      <p class="text-lg text-muted-foreground">
        {page.error?.message || "Page not found"}
      </p>
    </div>

    <div class="pt-4">
      <Button href="/" variant="default" class="gap-2">
        <House class="w-4 h-4" />
        Back to home
      </Button>
    </div>
  </div>
</div>
