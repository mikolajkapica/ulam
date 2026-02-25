<script lang="ts">
  import { ChevronLeft } from "@lucide/svelte";
  import * as RadioGroup from "$lib/components/ui/radio-group";
  import { Label } from "$lib/components/ui/label";
  import { Separator } from "$lib/components/ui/separator";
  import {
    updateUserSettings,
    getUserSettings,
  } from "$lib/settings/api.remote";
  import { toast } from "svelte-sonner";

  const DEFAULT_SETTINGS = {
    defaultInputMode: "text",
    defaultHighlighting: "text",
  } as const;
  type SettingValueMap = {
    defaultInputMode: "text" | "handwriting";
    defaultHighlighting: "text" | "tex" | "typst";
  };

  let {
    data,
  }: {
    data: {
      settings?: {
        defaultInputMode: string;
        defaultHighlighting: string;
      };
    };
  } = $props();

  const settingsQuery = getUserSettings();
  const settings = $derived.by(
    () => settingsQuery.current ?? data.settings ?? DEFAULT_SETTINGS,
  );

  async function saveSetting<K extends keyof SettingValueMap>(
    key: K,
    value: SettingValueMap[K],
  ) {
    try {
      const patch = { [key]: value } as Pick<SettingValueMap, K>;
      await updateUserSettings(patch).updates(settingsQuery);
    } catch (error) {
      console.error(`Failed to save setting ${key}:`, error);
      toast("Couldn't save settings. Please try again.");
    }
  }
</script>

<div class="max-w-2xl mx-auto px-4 my-8">
  <div class="flex items-center gap-4 mb-8">
    <a
      href="/app"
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
      onValueChange={(v) => {
        saveSetting("defaultInputMode", v as SettingValueMap["defaultInputMode"]);
      }}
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
      onValueChange={(v) => {
        saveSetting(
          "defaultHighlighting",
          v as SettingValueMap["defaultHighlighting"],
        );
      }}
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
