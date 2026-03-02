import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import devtoolsJson from "vite-plugin-devtools-json";
import { execSync } from "node:child_process";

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

function resolveBuildGitMetadata() {
  try {
    const hash = execSync("git rev-parse --short HEAD", {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const commitName = execSync("git log -1 --pretty=%s", {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();

    return {
      hash: hash || "unknown",
      commitName: commitName || "unknown",
    };
  } catch {
    return {
      hash: "unknown",
      commitName: "unknown",
    };
  }
}

const buildGitMetadata = resolveBuildGitMetadata();

export default defineConfig({
  plugins: [devtoolsJson(), tailwindcss(), sveltekit()],
  define: {
    __BUILD_GIT_HASH__: JSON.stringify(buildGitMetadata.hash),
    __BUILD_GIT_COMMIT_NAME__: JSON.stringify(buildGitMetadata.commitName),
  },
  optimizeDeps: {
    include: prebundleDeps,
  },
});
