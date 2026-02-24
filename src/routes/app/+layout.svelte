<script lang="ts">
  import type { Snippet } from "svelte";
  import type { LayoutData } from "./$types";
  import { setMode } from "mode-watcher";

  let { data, children }: { data: LayoutData; children: Snippet } = $props();
  const DEFAULT_SETTINGS = {
    themeMode: "system",
    colorTheme: "neutral",
    font: "instrument-sans",
  } as const;

  const AVAILABLE_THEME_CLASSES = ["theme-blue", "theme-green", "theme-purple", "theme-orange"];
  const AVAILABLE_FONT_CLASSES = [
    "font-instrument-sans",
    "font-inter",
    "font-system",
    "font-serif",
  ];
  const THEME_MODES = ["system", "light", "dark"] as const;

  let currentThemeMode: string | null = null;
  let currentColorTheme: string | null = null;
  let currentFont: string | null = null;

  $effect(() => {
    const { themeMode, colorTheme, font } = data.settings ?? DEFAULT_SETTINGS;
    const safeThemeMode = THEME_MODES.includes(themeMode as (typeof THEME_MODES)[number])
      ? (themeMode as (typeof THEME_MODES)[number])
      : DEFAULT_SETTINGS.themeMode;

    if (currentThemeMode !== safeThemeMode) {
      currentThemeMode = safeThemeMode;
      setMode(safeThemeMode);
    }

    if (currentColorTheme !== colorTheme) {
      AVAILABLE_THEME_CLASSES.forEach((cls) => document.body.classList.remove(cls));
      if (colorTheme !== "neutral") {
        document.body.classList.add(`theme-${colorTheme}`);
      }
      currentColorTheme = colorTheme;
    }

    if (currentFont !== font) {
      AVAILABLE_FONT_CLASSES.forEach((cls) => document.body.classList.remove(cls));
      document.body.classList.add(`font-${font}`);
      currentFont = font;
    }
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
