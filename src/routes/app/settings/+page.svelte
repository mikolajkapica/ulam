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
    themeMode: "system",
    colorTheme: "neutral",
    font: "instrument-sans",
    defaultInputMode: "text",
    defaultHighlighting: "text",
  } as const;
  type SettingValueMap = {
    themeMode: "system" | "light" | "dark";
    colorTheme: "neutral" | "blue" | "green" | "purple" | "orange";
    font: "instrument-sans" | "inter" | "system" | "serif";
    defaultInputMode: "text" | "handwriting";
    defaultHighlighting: "text" | "tex" | "typst";
  };

  let {
    data,
  }: {
    data: {
      settings?: {
        themeMode: string;
        colorTheme: string;
        font: string;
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

  <!-- Theme mode -->
  <section class="mb-6">
    <h2 class="text-lg font-semibold mb-1">Theme mode</h2>
    <p class="text-sm text-muted-foreground mb-3">
      Choose between light, dark, or system theme.
    </p>
    <RadioGroup.Root
      value={settings.themeMode}
      onValueChange={(v) => {
        saveSetting("themeMode", v as SettingValueMap["themeMode"]);
      }}
    >
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="system" />
        <Label>System</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="light" />
        <Label>Light</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="dark" />
        <Label>Dark</Label>
      </div>
    </RadioGroup.Root>
  </section>

  <Separator class="mb-6" />

  <!-- Color theme -->
  <section class="mb-6">
    <h2 class="text-lg font-semibold mb-1">Color theme</h2>
    <p class="text-sm text-muted-foreground mb-3">
      Pick an accent color for the interface.
    </p>
    <RadioGroup.Root
      value={settings.colorTheme}
      onValueChange={(v) => {
        saveSetting("colorTheme", v as SettingValueMap["colorTheme"]);
      }}
    >
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="neutral" />
        <span
          class="inline-block w-3 h-3 rounded-full"
          style="background-color: #737373;"
        ></span>
        <Label>Neutral</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="blue" />
        <span
          class="inline-block w-3 h-3 rounded-full"
          style="background-color: #3b82f6;"
        ></span>
        <Label>Blue</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="green" />
        <span
          class="inline-block w-3 h-3 rounded-full"
          style="background-color: #22c55e;"
        ></span>
        <Label>Green</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="purple" />
        <span
          class="inline-block w-3 h-3 rounded-full"
          style="background-color: #a855f7;"
        ></span>
        <Label>Purple</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="orange" />
        <span
          class="inline-block w-3 h-3 rounded-full"
          style="background-color: #f97316;"
        ></span>
        <Label>Orange</Label>
      </div>
    </RadioGroup.Root>
  </section>

  <Separator class="mb-6" />

  <!-- Font -->
  <section class="mb-6">
    <h2 class="text-lg font-semibold mb-1">Font</h2>
    <p class="text-sm text-muted-foreground mb-3">
      Select the typeface used across the app.
    </p>
    <RadioGroup.Root
      value={settings.font}
      onValueChange={(v) => {
        saveSetting("font", v as SettingValueMap["font"]);
      }}
    >
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="instrument-sans" />
        <Label>Instrument Sans</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="inter" />
        <Label>Inter</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="system" />
        <Label>System UI</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value="serif" />
        <Label>Serif</Label>
      </div>
    </RadioGroup.Root>
  </section>

  <Separator class="mb-6" />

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
