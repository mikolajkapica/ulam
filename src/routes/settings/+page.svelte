<script lang="ts">
  import { ArrowLeft, Moon, Sun, Monitor, Palette } from "@lucide/svelte";
  import { setMode, userPrefersMode } from "mode-watcher";
  import { Button } from "$lib/components/ui/button/index.js";

  const themeOptions = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ] as const;
</script>

<div class="container mx-auto max-w-2xl p-6">
  <div class="mb-8 flex items-center gap-4">
    <Button variant="ghost" size="icon" href="/">
      <ArrowLeft class="h-5 w-5" />
      <span class="sr-only">Back</span>
    </Button>
    <h1 class="text-3xl font-bold tracking-tight">Settings</h1>
  </div>

  <div class="grid gap-8">
    <section class="space-y-4">
      <div class="flex items-center gap-2 border-b pb-2">
        <Palette class="h-5 w-5" />
        <h2 class="text-xl font-semibold">Appearance</h2>
      </div>
      <p class="text-muted-foreground text-sm">
        Customize how Ulam looks on your screen.
      </p>

      <div class="grid grid-cols-3 gap-4 pt-2">
        {#each themeOptions as option (option.value)}
          {@const Icon = option.icon}
          <button
            onclick={() => setMode(option.value)}
            class="bg-card hover:bg-accent hover:text-accent-foreground flex flex-col items-center justify-between rounded-md border-2 p-4 cursor-pointer transition-all {userPrefersMode.current ===
            option.value
              ? 'border-primary'
              : 'border-muted'}"
          >
            <Icon class="mb-3 h-6 w-6" />
            <span class="text-sm font-medium">{option.label}</span>
          </button>
        {/each}
      </div>
    </section>

    <section class="space-y-4">
      <div class="border-b pb-2">
        <h2 class="text-xl font-semibold">General</h2>
      </div>
      <p class="text-muted-foreground text-sm">More settings coming soon...</p>
    </section>
  </div>
</div>
