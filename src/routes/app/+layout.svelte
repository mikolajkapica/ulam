<script lang="ts">
  import type { Snippet } from "svelte";
  import type { LayoutData } from "./$types";
  import { setMode } from "mode-watcher";
  import { getUserSettings } from "$lib/settings/api.remote";

  let { data, children }: { data: LayoutData; children: Snippet } = $props();
  const DEFAULT_SETTINGS = {
    themeMode: "system",
    colorTheme: "neutral",
    font: "instrument-sans",
  } as const;

  const THEME_MODES = ["system", "light", "dark"] as const;
  const COLOR_THEMES = [
    "neutral",
    "blue",
    "green",
    "purple",
    "orange",
  ] as const;
  const FONTS = ["instrument-sans", "inter", "system", "serif"] as const;
  const AVAILABLE_THEME_CLASSES = [
    "theme-blue",
    "theme-green",
    "theme-purple",
    "theme-orange",
  ];
  const AVAILABLE_FONT_CLASSES = [
    "font-instrument-sans",
    "font-inter",
    "font-system",
    "font-serif",
  ];

  let currentThemeMode: string | null = null;
  const settingsQuery = getUserSettings();
  const settings = $derived.by(
    () => settingsQuery.current ?? data.settings ?? DEFAULT_SETTINGS,
  );

  const safeColorTheme = $derived.by(() =>
    COLOR_THEMES.includes(settings.colorTheme as (typeof COLOR_THEMES)[number])
      ? (settings.colorTheme as (typeof COLOR_THEMES)[number])
      : DEFAULT_SETTINGS.colorTheme,
  );
  const safeFont = $derived.by(() =>
    FONTS.includes(settings.font as (typeof FONTS)[number])
      ? (settings.font as (typeof FONTS)[number])
      : DEFAULT_SETTINGS.font,
  );
  $effect(() => {
    const { themeMode } = settings;
    const safeThemeMode = THEME_MODES.includes(
      themeMode as (typeof THEME_MODES)[number],
    )
      ? (themeMode as (typeof THEME_MODES)[number])
      : DEFAULT_SETTINGS.themeMode;

    if (currentThemeMode !== safeThemeMode) {
      currentThemeMode = safeThemeMode;
      setMode(safeThemeMode);
    }
  });

  $effect(() => {
    AVAILABLE_THEME_CLASSES.forEach((cls) => document.body.classList.remove(cls));
    AVAILABLE_FONT_CLASSES.forEach((cls) => document.body.classList.remove(cls));

    if (safeColorTheme !== "neutral") {
      document.body.classList.add(`theme-${safeColorTheme}`);
    }

    document.body.classList.add(`font-${safeFont}`);
  });
</script>

<div class="relative min-h-screen bg-background text-foreground overflow-hidden">
  <div
    class="pointer-events-none absolute inset-0 z-0 flex justify-center opacity-30 mask-[linear-gradient(to_bottom,white,transparent)]"
  >
    <div
      class="absolute inset-0 bg-[linear-gradient(to_right,#8080801a_1px,transparent_1px),linear-gradient(to_bottom,#8080801a_1px,transparent_1px)] bg-size-[24px_24px]"
    ></div>
  </div>

  <div class="relative z-10">
    {@render children()}
  </div>
</div>
