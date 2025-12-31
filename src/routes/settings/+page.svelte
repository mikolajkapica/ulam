<script lang="ts">
  import { ArrowLeft, Moon, Sun, Monitor, Eye, EyeOff } from "@lucide/svelte";
  import { setMode, userPrefersMode } from "mode-watcher";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import { appState } from "$lib/state.svelte";

  const themeOptions = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ] as const;

  let showKey = $state(false);
</script>

<div class="container mx-auto max-w-2xl p-6">
  <div class="mb-8 flex items-center">
    <Button variant="ghost" size="icon" href="/" class="size-8 mr-2">
      <ArrowLeft class="size-6" />
      <span class="sr-only">Back</span>
    </Button>
    <h1 class="text-3xl font-bold tracking-tight">Settings</h1>
  </div>

  <div class="grid gap-8">
    <section class="space-y-4">
      <div class="border-b pb-2">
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
        <h2 class="text-xl font-semibold">AI Configuration (BYOK)</h2>
      </div>
      <p class="text-muted-foreground text-sm">
        Bring Your Own Key (BYOK) to power the exercise generation. Provide your
        own API key to get started.
      </p>

      <div class="space-y-2">
        <label for="llm-key" class="text-sm font-medium"
          >Google Gemini API Key</label
        >
        <div class="relative">
          <Input
            id="llm-key"
            type={showKey ? "text" : "password"}
            placeholder="AI..."
            bind:value={appState.llmKey}
            class="pr-10"
          />
          <button
            type="button"
            class="text-muted-foreground hover:text-foreground absolute right-3 top-1/2 -translate-y-1/2"
            onclick={() => (showKey = !showKey)}
          >
            {#if showKey}
              <EyeOff class="h-4 w-4" />
            {:else}
              <Eye class="h-4 w-4" />
            {/if}
            <span class="sr-only">{showKey ? "Hide key" : "Show key"}</span>
          </button>
        </div>
        <p class="text-muted-foreground text-xs">
          Your key is stored locally in your browser and used only to
          communicate with inference providers. We do not store or share this
          key with anyone else.
        </p>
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
