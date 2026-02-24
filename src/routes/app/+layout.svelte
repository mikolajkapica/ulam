<script lang="ts">
  import type { Snippet } from "svelte";
  import type { LayoutData } from "./$types";
  import { setMode } from "mode-watcher";

  let { data, children }: { data: LayoutData; children: Snippet } = $props();

  const AVAILABLE_THEME_CLASSES = ["theme-blue", "theme-green", "theme-purple", "theme-orange"];
  const AVAILABLE_FONT_CLASSES = [
    "font-instrument-sans",
    "font-inter",
    "font-system",
    "font-serif",
  ];

  let currentThemeMode: string | null = null;
  let currentColorTheme: string | null = null;
  let currentFont: string | null = null;

  $effect(() => {
    const { themeMode, colorTheme, font } = data.settings;

    if (currentThemeMode !== themeMode) {
      currentThemeMode = themeMode;
      setMode(themeMode);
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
