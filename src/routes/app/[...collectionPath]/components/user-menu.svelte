<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { authClient } from "$lib/features/auth/client";
  import {
    createStripeCheckoutSession,
    createStripePortalSession,
    getBillingSummary,
  } from "$lib/features/billing/api.remote";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import { toast } from "svelte-sonner";
  import {
    CircleQuestionMark,
    CreditCard,
    LogOut,
    Settings,
  } from "@lucide/svelte";

  type UserLike = {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
  type BillingSummary = Awaited<ReturnType<typeof getBillingSummary>>;

  let {
    user = null,
  }: {
    user?: UserLike | null;
  } = $props();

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

  let billing = $state<BillingSummary | null>(null);
  let isBillingLoading = $state(false);
  let billingSummaryPromise: Promise<BillingSummary> | null = null;

  const hasActiveSubscription = $derived(
    billing?.isActiveSubscription ?? false,
  );
  const subscriptionActionLabel = $derived(
    isBillingLoading && !billing
      ? "Checking subscription..."
      : hasActiveSubscription
        ? "Manage subscription"
        : "Subscribe - $5/mo",
  );
  const subscriptionStatusLabel = $derived(
    (
      isBillingLoading && !billing
        ? "loading"
        : billing?.status ?? "free"
    ).replaceAll("_", " "),
  );
  const triggerAriaLabel = "Open account menu";
  const triggerTitle = "Open account menu";

  let isBillingRedirectPending = $state(false);

  function showBillingLoadError(error: unknown) {
    const fallbackError = "Unable to load billing status";
    toast.error(error instanceof Error ? error.message : fallbackError);
  }

  async function loadBillingSummary() {
    if (billing) {
      return billing;
    }

    if (!billingSummaryPromise) {
      isBillingLoading = true;
      billingSummaryPromise = getBillingSummary()
        .then((summary) => {
          billing = summary;
          return summary;
        })
        .finally(() => {
          isBillingLoading = false;
          billingSummaryPromise = null;
        });
    }

    return billingSummaryPromise;
  }

  function handleMenuOpenChange(open: boolean) {
    if (!open) {
      return;
    }

    void loadBillingSummary().catch(showBillingLoadError);
  }

  async function handleSubscription() {
    if (isBillingRedirectPending) {
      return;
    }

    let billingSummary: BillingSummary;
    try {
      billingSummary = await loadBillingSummary();
    } catch (error) {
      showBillingLoadError(error);
      return;
    }

    const isActiveSubscription = billingSummary?.isActiveSubscription ?? false;

    isBillingRedirectPending = true;
    const action = isActiveSubscription
      ? createStripePortalSession
      : createStripeCheckoutSession;
    const fallbackError = isActiveSubscription
      ? "Unable to open subscription portal"
      : "Unable to start subscription checkout";

    try {
      const payload = await action({});
      if (!payload?.url) {
        toast.error(fallbackError);
        return;
      }

      window.location.href = payload.url;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : fallbackError);
    } finally {
      isBillingRedirectPending = false;
    }
  }

  function handleHelp() {
    toast("Help coming soon");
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

<DropdownMenu.Root onOpenChange={handleMenuOpenChange}>
  <DropdownMenu.Trigger
    class="h-10 w-10 rounded-full border border-border/70 bg-muted/40 text-sm font-semibold shadow-xs transition-colors hover:bg-muted/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden flex items-center justify-center overflow-hidden"
    aria-label={triggerAriaLabel}
    title={triggerTitle}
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
    <DropdownMenu.Item onclick={() => goto("/app/settings")}>
      <Settings />
      Settings
    </DropdownMenu.Item>
    <DropdownMenu.Item
      disabled={isBillingRedirectPending || isBillingLoading}
      onclick={handleSubscription}
    >
      <CreditCard />
      {#if isBillingRedirectPending}
        Redirecting...
      {:else}
        {subscriptionActionLabel}
      {/if}
    </DropdownMenu.Item>
    <DropdownMenu.Item onclick={handleHelp}>
      <CircleQuestionMark />
      Help
    </DropdownMenu.Item>
    <DropdownMenu.Separator />
    <DropdownMenu.Item variant="destructive" onclick={handleSignOut}>
      <LogOut />
      Log out
    </DropdownMenu.Item>
  </DropdownMenu.Content>
</DropdownMenu.Root>
