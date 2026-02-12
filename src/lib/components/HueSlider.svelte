<script lang="ts">
  import { Label } from "$lib/components/ui/label";

  let {
    value = $bindable(210),
    hueToHex,
    label = "Choose Color",
  }: {
    value?: number;
    hueToHex: (hue: number) => string;
    label?: string;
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
