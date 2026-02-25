<script lang="ts">
  import {
    ChevronLeft,
    CircleHelp,
    CreditCard,
    LogOut,
    Settings,
  } from "@lucide/svelte";
  import CollectionsSection from "$lib/components/sections/CollectionsSection.svelte";
  import SheetsSection from "$lib/components/sections/SheetsSection.svelte";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import { goto } from "$app/navigation";
  import { authClient } from "$lib/auth/client";
  import { textBookColors } from "$lib/collections/utils";
  import DropZone from "$lib/components/DropZone.svelte";
  import { getAppViewer } from "$lib/app/api.remote";
  import { handleUpload } from "$lib/sheets/upload";
  import {
    createCollection,
    getDirectDescendantsOfCollection,
  } from "$lib/collections/api.remote";
  import CreateCollectionDialog from "$lib/collections/dialogs/CreateCollectionDialog.svelte";
  import { runRemoteAction } from "$lib/utils";
  import type { PageData } from "./$types";
  import ClientOnly from "$lib/components/ClientOnly.svelte";
  import { toast } from "svelte-sonner";

  type AppUser = {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };

  let { data }: { data: PageData } = $props();

  const collection = $derived(data.collection);
  const sheets = $derived(data.sheets);
  const collectionPath = $derived(data.collectionPath);
  const viewer = $derived(await getAppViewer());
  const user = $derived((viewer as AppUser | null) ?? null);
  const displayName = $derived(
    user?.name?.trim() || user?.email?.trim() || "User",
  );
  const initials = $derived(
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "U",
  );

  const colors = $derived(textBookColors(collection?.colorHue ?? 0));

  let isCreateDialogOpen = $state(false);

  async function handleCreateCollection(name: string) {
    await runRemoteAction({
      errorMessage: "Error creating collection",
      action: () =>
        createCollection({
          name,
          parentPath: collectionPath,
          colorHue: Math.floor(Math.random() * 360),
          createdAt: Date.now(),
        }).updates(getDirectDescendantsOfCollection({ collectionPath })),
    });
  }

  function handleMenuAction(label: string) {
    if (label === "Settings") {
      goto("/app/settings");
      return;
    }

    toast(`${label} coming soon`);
  }

  async function handleSignOut() {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          window.location.href = "/auth";
        },
      },
    });
  }
</script>

<DropZone
  onUpload={(files) => handleUpload({ files, collectionId: collection.id })}
  class="relative min-h-screen"
>
  <!-- Color Bar -->
  <div class="h-1 w-screen mb-8" style="background-color: {colors.line}"></div>

  <div class="mx-auto px-4 max-w-7xl space-y-8">
    <!-- Navigation -->
    <div class="flex items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <a
          href="/app/{collectionPath.split('/').slice(0, -1).join('/')}"
          class="flex items-center justify-center w-10 h-10 rounded-lg bg-card border hover:bg-accent/50 transition-colors"
        >
          <ChevronLeft class="w-5 h-5" />
        </a>
        <div>
          <h1 class="text-2xl font-bold tracking-tight">
            {collection.name}
          </h1>
          <p class="text-sm text-muted-foreground">
            {sheets?.length ?? 0} sheet{sheets?.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          class="h-10 w-10 rounded-full border border-border/70 bg-muted/40 text-sm font-semibold shadow-xs transition-colors hover:bg-muted/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden flex items-center justify-center overflow-hidden"
          aria-label="Open account menu"
        >
          {#if user?.image}
            <img
              src={user.image}
              alt={displayName}
              class="h-full w-full object-cover"
            />
          {:else}
            <span>{initials}</span>
          {/if}
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end" class="w-56">
          <DropdownMenu.Label class="pb-2">
            <p class="font-medium leading-none">{displayName}</p>
            {#if user?.email}
              <p class="text-xs text-muted-foreground mt-1">{user.email}</p>
            {/if}
          </DropdownMenu.Label>
          <DropdownMenu.Separator />
          <DropdownMenu.Item onclick={() => handleMenuAction("Settings")}>
            <Settings />
            Settings
          </DropdownMenu.Item>
          <DropdownMenu.Item onclick={() => handleMenuAction("Subscription")}>
            <CreditCard />
            Subscription
          </DropdownMenu.Item>
          <DropdownMenu.Item onclick={() => handleMenuAction("Help")}>
            <CircleHelp />
            Help
          </DropdownMenu.Item>
          <DropdownMenu.Separator />
          <DropdownMenu.Item variant="destructive" onclick={handleSignOut}>
            <LogOut />
            Log out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>

    <CollectionsSection
      {collectionPath}
      onCreate={() => (isCreateDialogOpen = true)}
    />

    <SheetsSection {collectionPath} collectionId={collection.id} />
  </div></DropZone
>

<ClientOnly>
  <CreateCollectionDialog
    isOpen={isCreateDialogOpen}
    onOpenChange={(v) => (isCreateDialogOpen = v)}
    onConfirm={handleCreateCollection}
    onCancel={() => {}}
  />
</ClientOnly>
