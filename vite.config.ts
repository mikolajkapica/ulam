import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import devtoolsJson from "vite-plugin-devtools-json";

const prebundleDeps = [
  "mode-watcher",
  "@lucide/svelte",
  "svelte-sonner",
  "tailwind-variants",
  "tailwind-merge",
  "katex",
  "marked",
  "marked-katex-extension",
  "better-auth/svelte",
  "dexie",
  "bits-ui",
  "paneforge",
  "vaul-svelte",
  "@lucide/svelte/icons/check",
  "@lucide/svelte/icons/chevron-down",
  "@lucide/svelte/icons/chevron-right",
  "@lucide/svelte/icons/chevron-up",
  "@lucide/svelte/icons/circle",
  "@lucide/svelte/icons/grip-vertical",
  "@lucide/svelte/icons/loader-2",
  "@lucide/svelte/icons/minus",
  "@lucide/svelte/icons/x",
];

export default defineConfig({
  plugins: [devtoolsJson(), tailwindcss(), sveltekit()],
  optimizeDeps: {
    include: prebundleDeps,
  },
});
