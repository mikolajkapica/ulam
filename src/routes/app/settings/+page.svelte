<script lang="ts">
  import { ChevronLeft } from "@lucide/svelte";
  import { resolve } from "$app/paths";
  import * as RadioGroup from "$lib/components/ui/radio-group";
  import { Label } from "$lib/components/ui/label";
  import { Separator } from "$lib/components/ui/separator";
  import {
    getUserSettingsLocal,
    rememberedUserId,
    subscribeUserSettingsLocal,
    syncState,
    updateUserSettingsLocal,
  } from "$lib/features/sync/client";
  import {
    DEFAULT_HIGHLIGHTING_MODE,
    DEFAULT_HIGHLIGHTING_MODE_VALUES,
    DEFAULT_INPUT_MODE,
    DEFAULT_INPUT_MODE_VALUES,
  } from "$lib/domain";
  import * as v from "valibot";
  import { toast } from "svelte-sonner";

  const { data } = $props<{
    data: {
      user: { id: string } | null;
    };
  }>();

  const userId = $derived.by(() => data.user?.id ?? rememberedUserId.value);
  const buildCommitHash = __BUILD_GIT_HASH__;
  const buildCommitName = __BUILD_GIT_COMMIT_NAME__;

  let settings = $state<{
    defaultInputMode: string;
    defaultHighlighting: string;
  }>({
    defaultInputMode: DEFAULT_INPUT_MODE.TEXT,
    defaultHighlighting: DEFAULT_HIGHLIGHTING_MODE.TEXT,
  });

  async function refreshSettings() {
    if (!userId) {
      return;
    }

    settings = await getUserSettingsLocal(userId);
  }

  $effect(() => {
    void refreshSettings();

    if (!userId) {
      return;
    }

    const stopSettingsSubscription = subscribeUserSettingsLocal({
      userId,
      onData: () => {
        void refreshSettings();
      },
      onError: (error) => {
        console.error("Settings subscription failed", error);
      },
    });

    return () => {
      stopSettingsSubscription();
    };
  });

  async function updateDefaultInputMode(value: string) {
    const parsed = v.safeParse(
      v.picklist(DEFAULT_INPUT_MODE_VALUES),
      value,
    );
    if (!parsed.success) {
      toast("Invalid input mode.");
      return;
    }

    try {
      if (!userId) {
        return;
      }

      await updateUserSettingsLocal({
        userId,
        defaultInputMode: parsed.output,
      });

      if (syncState.status === "offline") {
        toast("Saved offline. Changes will sync when online.");
      }
    } catch (error) {
      console.error("Failed to save setting defaultInputMode:", error);
      toast("Couldn't save settings. Please try again.");
    }
  }

  async function updateDefaultHighlighting(value: string) {
    const parsed = v.safeParse(
      v.picklist(DEFAULT_HIGHLIGHTING_MODE_VALUES),
      value,
    );
    if (!parsed.success) {
      toast("Invalid highlighting mode.");
      return;
    }

    try {
      if (!userId) {
        return;
      }

      await updateUserSettingsLocal({
        userId,
        defaultHighlighting: parsed.output,
      });

      if (syncState.status === "offline") {
        toast("Saved offline. Changes will sync when online.");
      }
    } catch (error) {
      console.error("Failed to save setting defaultHighlighting:", error);
      toast("Couldn't save settings. Please try again.");
    }
  }
</script>

<div class="max-w-2xl mx-auto px-4 my-8">
  <div class="flex items-center gap-4 mb-8">
    <a
      href={resolve("/app")}
      class="flex items-center justify-center w-10 h-10 rounded-lg bg-card border hover:bg-accent/50 transition-colors"
    >
      <ChevronLeft class="w-5 h-5" />
    </a>
    <h1 class="text-2xl font-bold">Settings</h1>
  </div>

  <section class="mb-6">
    <h2 class="text-lg font-semibold mb-1">Default input mode</h2>
    <p class="text-sm text-muted-foreground mb-3">
      Choose the default mode when adding solutions.
    </p>
    <RadioGroup.Root
      value={settings.defaultInputMode}
      onValueChange={updateDefaultInputMode}
    >
      <div class="flex items-center gap-2">
        <RadioGroup.Item value={DEFAULT_INPUT_MODE.TEXT} />
        <Label>Type</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value={DEFAULT_INPUT_MODE.HANDWRITING} />
        <Label>Draw</Label>
      </div>
    </RadioGroup.Root>
  </section>

  <Separator class="mb-6" />

  <section class="mb-6">
    <h2 class="text-lg font-semibold mb-1">Default highlighting</h2>
    <p class="text-sm text-muted-foreground mb-3">
      Choose the default syntax highlighting for solutions.
    </p>
    <RadioGroup.Root
      value={settings.defaultHighlighting}
      onValueChange={updateDefaultHighlighting}
    >
      <div class="flex items-center gap-2">
        <RadioGroup.Item value={DEFAULT_HIGHLIGHTING_MODE.TEXT} />
        <Label>Plain text</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value={DEFAULT_HIGHLIGHTING_MODE.TEX} />
        <Label>TeX</Label>
      </div>
      <div class="flex items-center gap-2">
        <RadioGroup.Item value={DEFAULT_HIGHLIGHTING_MODE.TYPST} />
        <Label>Typst</Label>
      </div>
    </RadioGroup.Root>
  </section>

  <Separator class="mb-6" />

  <section class="mb-6">
    <h2 class="text-lg font-semibold mb-1">Build version</h2>
    <p class="text-sm text-muted-foreground">
      Commit: <span class="font-mono">{buildCommitName}</span>
    </p>
    <p class="text-sm text-muted-foreground">
      Hash: <span class="font-mono">{buildCommitHash}</span>
    </p>
  </section>
</div>
