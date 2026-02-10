import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

const isWindows = process.platform === "win32";

const bunCheck = spawnSync("bun", ["--version"], {
  stdio: "ignore",
  shell: isWindows,
});

if (bunCheck.status !== 0) {
  console.error("❌ Bun not installed");
  process.exit(1);
}

if (!existsSync(".env")) {
  writeFileSync(".env", "MOCK_AI=true\nAPI_KEY=mock-key-for-build\n", "utf8");
}

console.log("Setting up Ulam...");

const run = (command: string, args: string[]) => {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    shell: isWindows,
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
};

run("bun", ["install"]);
run("bun", ["x", "svelte-kit", "sync"]);

console.log("✓ Ready! Run: bun run dev");
