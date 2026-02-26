<script lang="ts">
  import { ChevronLeft } from "@lucide/svelte";
  import { resolve } from "$app/paths";
  import * as RadioGroup from "$lib/components/ui/radio-group";
  import { Label } from "$lib/components/ui/label";
  import { Separator } from "$lib/components/ui/separator";
  import { getUserSettings } from "$lib/features/settings/api.remote";
  import { useSettingsUpdates } from "./runes/use-settings-updates.svelte";

  const settings = await getUserSettings();
  const settingsUpdates = useSettingsUpdates();
</script>

<div class="max-w-2xl mx-auto px-4 my-8">
  <div class="flex items-center gap-4 mb-8">
    <a
      href={resolve("/app")}
      class="flex items-center justify-center w-10 h-10 rounded-lg bg-card border hover:bg-accent/50 transition-colors"
    >
      <ChevronLeft class="w-5 h-5" />
    </a>
    <h1 class="text-2xl font-bold">Settings</h1>
  </div>

  <!-- Default input mode -->
  <section class="mb-6">
    <h2 class="text-lg font-semibold mb-1">Default input mode</h2>
    <p class="text-sm text-muted-foreground mb-3">
      Choose the default mode when adding solutions.
    </p>
    <RadioGroup.Root
      value={settings.defaultInputMode}
      onValueChange={settingsUpdates.updateDefaultInputMode}
    >
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="text" />
        <Label>Type</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="handwriting" />
        <Label>Draw</Label>
      </div>
    </RadioGroup.Root>
  </section>

  <Separator class="mb-6" />

  <!-- Default highlighting -->
  <section class="mb-6">
    <h2 class="text-lg font-semibold mb-1">Default highlighting</h2>
    <p class="text-sm text-muted-foreground mb-3">
      Choose the default syntax highlighting for solutions.
    </p>
    <RadioGroup.Root
      value={settings.defaultHighlighting}
      onValueChange={settingsUpdates.updateDefaultHighlighting}
    >
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="text" />
        <Label>Plain text</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="tex" />
        <Label>TeX</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="typst" />
        <Label>Typst</Label>
      </div>
    </RadioGroup.Root>
  </section>
</div>



