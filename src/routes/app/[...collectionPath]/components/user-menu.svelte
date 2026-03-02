<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { authClient } from "$lib/features/auth/client";
  import {
    clearRememberedUserId,
    clearRememberedUserProfile,
    getRememberedUserProfile,
    rememberUserProfile,
  } from "$lib/features/sync/client";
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
  const LAST_BILLING_SUMMARY_KEY = "ulam:last-billing-summary";
  const DEFAULT_BILLING_SUMMARY: BillingSummary = {
    status: null,
    currentPeriodEnd: null,
    isActiveSubscription: false,
  };

  let {
    user = null,
  }: {
    user?: UserLike | null;
  } = $props();

  let sessionUser = $state<UserLike | null>(null);
  const resolvedUser = $derived(user ?? sessionUser);

  const displayName = $derived(
    resolvedUser?.name?.trim() || resolvedUser?.email?.trim() || "User",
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
  let billingFromOfflineCache = $state(false);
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
    (isBillingLoading && !billing
      ? "loading"
      : (billing?.status ?? "free")
    ).replaceAll("_", " "),
  );
  const triggerAriaLabel = "Open account menu";
  const triggerTitle = "Open account menu";

  let isBillingRedirectPending = $state(false);

  function isOffline() {
    return typeof navigator !== "undefined" && !navigator.onLine;
  }

  function readRememberedBillingSummary(): BillingSummary | null {
    if (typeof localStorage === "undefined") {
      return null;
    }

    const raw = localStorage.getItem(LAST_BILLING_SUMMARY_KEY);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<BillingSummary>;
      return {
        status:
          typeof parsed.status === "string" || parsed.status === null
            ? parsed.status
            : null,
        currentPeriodEnd:
          typeof parsed.currentPeriodEnd === "number" ||
          parsed.currentPeriodEnd === null
            ? parsed.currentPeriodEnd
            : null,
        isActiveSubscription: Boolean(parsed.isActiveSubscription),
      };
    } catch {
      return null;
    }
  }

  function rememberBillingSummary(summary: BillingSummary) {
    if (typeof localStorage === "undefined") {
      return;
    }

    localStorage.setItem(LAST_BILLING_SUMMARY_KEY, JSON.stringify(summary));
  }

  function clearRememberedBillingSummary() {
    if (typeof localStorage === "undefined") {
      return;
    }

    localStorage.removeItem(LAST_BILLING_SUMMARY_KEY);
  }

  function showBillingLoadError(error: unknown) {
    const fallbackError = "Unable to load billing status";
    toast.error(error instanceof Error ? error.message : fallbackError);
  }

  function extractRedirectUrl(payload: unknown): string | null {
    if (
      !payload ||
      typeof payload !== "object" ||
      !("url" in payload) ||
      typeof payload.url !== "string" ||
      payload.url.length === 0
    ) {
      return null;
    }

    return payload.url;
  }

  async function loadBillingSummary() {
    if (billing && !(billingFromOfflineCache && !isOffline())) {
      return billing;
    }

    if (isOffline()) {
      const cached = readRememberedBillingSummary() ?? DEFAULT_BILLING_SUMMARY;
      billing = cached;
      billingFromOfflineCache = true;
      return cached;
    }

    if (!billingSummaryPromise) {
      isBillingLoading = true;
      billingSummaryPromise = getBillingSummary()
        .then((summary) => {
          billing = summary;
          billingFromOfflineCache = false;
          rememberBillingSummary(summary);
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

    if (isOffline()) {
      toast("Subscription management requires internet connection.");
      return;
    }

    let billingSummary: BillingSummary;
    try {
      billingSummary = await loadBillingSummary();
    } catch (error) {
      showBillingLoadError(error);
      return;
    }

    const isActiveSubscription = billingSummary.isActiveSubscription;

    isBillingRedirectPending = true;
    const action = isActiveSubscription
      ? createStripePortalSession
      : createStripeCheckoutSession;
    const fallbackError = isActiveSubscription
      ? "Unable to open subscription portal"
      : "Unable to start subscription checkout";

    try {
      const payload = await action({});
      const redirectUrl = extractRedirectUrl(payload);
      if (!redirectUrl) {
        toast.error(fallbackError);
        return;
      }

      window.location.href = redirectUrl;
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
    clearRememberedBillingSummary();
    clearRememberedUserProfile();
    clearRememberedUserId();
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          window.location.href = "/auth";
        },
      },
    });
  }

  onMount(() => {
    if (!user?.name && !user?.email && !user?.image) {
      const remembered = getRememberedUserProfile();
      if (remembered) {
        sessionUser = {
          name: remembered.name,
          email: remembered.email,
          image: remembered.image,
        };
      }
    }

    void (async () => {
      if (user?.name || user?.email || user?.image) {
        return;
      }

      if (isOffline()) {
        return;
      }

      try {
        const session = await authClient.getSession();
        const currentUser = session.data?.user;
        if (currentUser) {
          const normalizedUser = {
            name: currentUser.name ?? null,
            email: currentUser.email ?? null,
            image: currentUser.image ?? null,
          };
          rememberUserProfile({
            id: currentUser.id,
            ...normalizedUser,
          });
          sessionUser = normalizedUser;
        }
      } catch {
        // Ignore session fetch failures (e.g. offline); fallback UI remains.
      }
    })();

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
    {#if resolvedUser?.image}
      <img
        src={resolvedUser.image}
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
      {#if resolvedUser?.email}
        <p class="text-xs text-muted-foreground mt-1">{resolvedUser.email}</p>
      {/if}
      <p class="text-xs text-muted-foreground mt-1 capitalize">
        Plan: {subscriptionStatusLabel}
      </p>
    </DropdownMenu.Label>
    <DropdownMenu.Separator />
    <DropdownMenu.Item onclick={() => goto(resolve("/app/settings"))}>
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
