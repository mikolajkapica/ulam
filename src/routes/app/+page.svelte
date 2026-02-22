<script lang="ts">
  import DropZone from "$lib/components/DropZone.svelte";
  import CollectionsSection from "$lib/components/sections/CollectionsSection.svelte";
  import SheetsSection from "$lib/components/sections/SheetsSection.svelte";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import { handleUpload } from "@/sheets/upload";
  import { authClient } from "$lib/auth-client";
  import CreateCollectionDialog from "@/collections/dialogs/CreateCollectionDialog.svelte";
  import {
    createCollection,
    getDirectDescendantsOfCollection,
  } from "@/collections/api.remote";
  import {
    ROOT_COLLECTION_ID,
    ROOT_COLLECTION_PATH,
  } from "$lib/utils/constants";
  import { runRemoteAction } from "$lib/utils";
  import { toast } from "svelte-sonner";
  import { CircleHelp, CreditCard, LogOut, Settings } from "@lucide/svelte";

  type AppUser = {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };

  const { data } = $props<{ data: { user: AppUser | null } }>();

  let isCreateDialogOpen = $state(false);
  const user = $derived(data.user);
  const displayName = $derived(
    user?.name?.trim() || user?.email?.trim() || "User",
  );
  const initials = $derived(
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part: string) => part[0]?.toUpperCase() ?? "")
      .join("") || "U",
  );

  async function handleCreateCollection(name: string) {
    await runRemoteAction({
      errorMessage: "Error creating collection",
      action: () =>
        createCollection({
          name,
          parentPath: ROOT_COLLECTION_PATH,
          colorHue: Math.floor(Math.random() * 360),
          createdAt: Date.now(),
        }).updates(
          getDirectDescendantsOfCollection({
            collectionPath: ROOT_COLLECTION_PATH,
          }),
        ),
    });
  }

  function handleMenuAction(label: string) {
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
  onUpload={(files) =>
    handleUpload({
      files,
      collectionId: "root",
    })}
  class="relative min-h-screen"
>
  <div class="mx-auto px-4 max-w-7xl space-y-8 my-8">
    <!-- Header -->
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-3xl font-bold tracking-tight">Ulam</h1>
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
      collectionPath={ROOT_COLLECTION_PATH}
      onCreate={() => (isCreateDialogOpen = true)}
    />

    <SheetsSection collectionPath="" collectionId={ROOT_COLLECTION_ID} />
  </div>
</DropZone>

<CreateCollectionDialog
  isOpen={isCreateDialogOpen}
  onOpenChange={(v) => (isCreateDialogOpen = v)}
  onConfirm={handleCreateCollection}
  onCancel={() => {}}
/>
