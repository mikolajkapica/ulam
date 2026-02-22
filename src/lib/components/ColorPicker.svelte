<script lang="ts">
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "$lib/components/ui/popover";

  let { value = $bindable("#000000"), onchange } = $props();

  const grayscale = [
    "#ffffff",
    "#e5e7eb",
    "#d1d5db",
    "#9ca3af",
    "#6b7280",
    "#4b5563",
    "#374151",
    "#1f2937",
    "#111827",
    "#000000",
  ];

  const hues = [0, 25, 45, 60, 110, 160, 190, 220, 260, 300];
  const lightnesses = [90, 80, 70, 60, 50, 40, 30, 20, 10, 5];

  function hslToHex(h: number, s: number, l: number) {
    l /= 100;
    const a = (s * Math.min(l, 1 - l)) / 100;
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color)
        .toString(16)
        .padStart(2, "0");
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  }

  const colorGrid = $derived.by(() => {
    const grid = [];
    for (let i = 0; i < 10; i++) {
      const row = [grayscale[i]];
      for (const h of hues) {
        row.push(hslToHex(h, 95, lightnesses[i]));
      }
      grid.push(row);
    }
    return grid;
  });

  function updateValue(newHex: string) {
    if (/^#[0-9a-fA-F]{6}$/.test(newHex)) {
      value = newHex.toLowerCase();
      onchange?.(value);
    }
  }
</script>

<Popover>
  <PopoverTrigger>
    <div
      class="h-5.5 w-5.5 border border-white/20 shadow-[0_0_0_1px_rgba(0,0,0,0.3)] ring-offset-background transition-transform hover:scale-110 active:scale-95 cursor-pointer"
      style="background-color: {value}"
    ></div>
  </PopoverTrigger>
  <PopoverContent
    class="w-70 p-4 bg-[#121212] border-white/10 shadow-2xl "
    align="start"
  >
    <div class="space-y-4">
      <!-- Color Grid -->
      <div class="grid grid-cols-11 overflow-hidden">
        {#each colorGrid as row, i (i)}
          {#each row as color (color)}
            <button
              class="h-5.5 w-full transition-all hover:scale-125 hover:z-10 hover:shadow-xl active:scale-95"
              style="background-color: {color}; {value === color
                ? 'outline: 1.5px solid white; outline-offset: -1.5px; z-10; border-radius: 1px;'
                : ''}"
              onclick={() => updateValue(color)}
              title={color}
              type="button"
            ></button>
          {/each}
        {/each}
      </div>
    </div>
  </PopoverContent>
</Popover>
