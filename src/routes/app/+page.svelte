<script lang="ts">
  import { onMount } from "svelte";
  import DropZone from "$lib/components/DropZone.svelte";
  import CollectionsSection from "$lib/components/sections/CollectionsSection.svelte";
  import SheetsSection from "$lib/components/sections/SheetsSection.svelte";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import { goto } from "$app/navigation";
  import { handleUpload } from "$lib/sheets/upload";
  import { authClient } from "$lib/auth/client";
  import CreateCollectionDialog from "$lib/collections/dialogs/CreateCollectionDialog.svelte";
  import {
    createCollection,
    getDirectDescendantsOfCollection,
  } from "$lib/collections/api.remote";
  import { getAppRootCollectionId, getAppViewer } from "$lib/app/api.remote";
  import { getBillingSummary } from "$lib/billing/api.remote";
  import { ROOT_COLLECTION_PATH } from "$lib/utils/constants";
  import { runRemoteAction } from "$lib/utils";
  import { toast } from "svelte-sonner";
  import { CircleHelp, CreditCard, LogOut, Settings } from "@lucide/svelte";

  type AppUser = {
    id?: string | null;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };

  type BillingData = {
    status: string | null;
    currentPeriodEnd: number | null;
    isActiveSubscription: boolean;
  };

  const appPageData = $derived(
    await (async () => {
      const [user, rootCollectionId, billing] = await Promise.all([
        getAppViewer(),
        getAppRootCollectionId(),
        getBillingSummary(),
      ]);

      return {
        user,
        rootCollectionId,
        billing,
      };
    })(),
  );

  let isCreateDialogOpen = $state(false);
  let isBillingRedirectPending = $state(false);
  const user = $derived((appPageData.user as AppUser | null) ?? null);
  const rootCollectionId = $derived(appPageData.rootCollectionId);
  const billing = $derived(appPageData.billing as BillingData);
  const displayName = $derived(
    user?.name?.trim() || user?.email?.trim() || "User",
  );
  const subscriptionActionLabel = $derived(
    billing?.isActiveSubscription ? "Manage subscription" : "Subscribe - $5/mo",
  );
  const subscriptionStatusLabel = $derived(
    billing?.status ? billing.status.replaceAll("_", " ") : "free",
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
    if (label === "Settings") {
      goto("/app/settings");
      return;
    }

    toast(`${label} coming soon`);
  }

  async function handleSubscription() {
    if (isBillingRedirectPending) {
      return;
    }

    isBillingRedirectPending = true;
    const hasActiveSubscription = billing?.isActiveSubscription ?? false;
    const endpoint = hasActiveSubscription
      ? "/api/stripe/portal"
      : "/api/stripe/checkout";
    const fallbackError = hasActiveSubscription
      ? "Unable to open subscription portal"
      : "Unable to start subscription checkout";

    try {
      const response = await fetch(endpoint, { method: "POST" });
      const payload = (await response.json().catch(() => null)) as {
        url?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.url) {
        toast.error(payload?.error ?? fallbackError);
        return;
      }

      window.location.href = payload.url;
    } catch {
      toast.error(fallbackError);
    } finally {
      isBillingRedirectPending = false;
    }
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

  onMount(() => {
    const currentUrl = new URL(window.location.href);
    const billingResult = currentUrl.searchParams.get("billing");

    if (billingResult === "success") {
      toast.success("Subscription flow completed");
    } else if (billingResult === "canceled") {
      toast("Subscription checkout canceled");
    }

    if (billingResult) {
      currentUrl.searchParams.delete("billing");
      window.history.replaceState(window.history.state, "", currentUrl);
    }
  });
</script>

<DropZone
  onUpload={(files) =>
    handleUpload({
      files,
      collectionId: rootCollectionId,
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
            <p class="text-xs text-muted-foreground mt-1 capitalize">
              Plan: {subscriptionStatusLabel}
            </p>
          </DropdownMenu.Label>
          <DropdownMenu.Separator />
          <DropdownMenu.Item onclick={() => handleMenuAction("Settings")}>
            <Settings />
            Settings
          </DropdownMenu.Item>
          <DropdownMenu.Item
            disabled={isBillingRedirectPending}
            onclick={handleSubscription}
          >
            <CreditCard />
            {#if isBillingRedirectPending}
              Redirecting...
            {:else}
              {subscriptionActionLabel}
            {/if}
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

    <SheetsSection collectionPath="" collectionId={rootCollectionId} />
  </div>
</DropZone>

<CreateCollectionDialog
  isOpen={isCreateDialogOpen}
  onOpenChange={(v) => (isCreateDialogOpen = v)}
  onConfirm={handleCreateCollection}
  onCancel={() => {}}
/>
