<script lang="ts">
  import { Label } from "$lib/components/ui/label/index.js";
  import type { Snippet } from "svelte";

  let {
    value = $bindable(210),
    label = "Choose Color",
    showPreview = true,
    hueToHex,
    previewDescription,
  }: {
    value?: number;
    label?: string;
    showPreview?: boolean;
    hueToHex: (hue: number) => string;
    previewDescription?: Snippet;
  } = $props();
</script>

<div class="space-y-3">
  <Label for="hue-slider">{label}</Label>

  <div class="space-y-3">
    <div class="relative">
      <input
        id="hue-slider"
        type="range"
        min="0"
        max="360"
        bind:value
        class="hue-slider w-full h-10 rounded-lg appearance-none cursor-pointer"
        style="background: linear-gradient(to right,
          #ff0000 0%,
          #ffff00 16.67%,
          #00ff00 33.33%,
          #00ffff 50%,
          #0000ff 66.67%,
          #ff00ff 83.33%,
          #ff0000 100%); --thumb-color: {hueToHex(value)}"
      />
    </div>

    {#if showPreview}
      <div class="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
        <div
          class="w-12 h-12 rounded-lg border-2 border-border shadow-sm"
          style="background-color: {hueToHex(value)}"
        ></div>
        <div class="flex-1">
          <p class="text-sm font-medium">Hue: {value}°</p>
          {#if previewDescription}
            <p class="text-xs text-muted-foreground">
              {@render previewDescription()}
            </p>
          {:else}
            <p class="text-xs text-muted-foreground">Selected color</p>
          {/if}
        </div>
      </div>
    {/if}
  </div>
</div>

<style>
  .hue-slider::-webkit-slider-thumb {
    appearance: none;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--thumb-color, #3b82f6);
    border: 3px solid white;
    cursor: pointer;
    box-shadow:
      0 2px 8px rgba(0, 0, 0, 0.4),
      0 0 0 1px rgba(0, 0, 0, 0.1);
    transition: transform 0.1s ease;
  }

  .hue-slider::-webkit-slider-thumb:hover {
    transform: scale(1.15);
  }

  .hue-slider::-moz-range-thumb {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--thumb-color, #3b82f6);
    border: 3px solid white;
    cursor: pointer;
    box-shadow:
      0 2px 8px rgba(0, 0, 0, 0.4),
      0 0 0 1px rgba(0, 0, 0, 0.1);
    transition: transform 0.1s ease;
  }

  .hue-slider::-moz-range-thumb:hover {
    transform: scale(1.15);
  }

  .hue-slider::-webkit-slider-runnable-track {
    height: 40px;
    border-radius: 8px;
    border: 2px solid rgba(0, 0, 0, 0.1);
  }

  .hue-slider::-moz-range-track {
    height: 40px;
    border-radius: 8px;
    border: 2px solid rgba(0, 0, 0, 0.1);
  }
</style>
