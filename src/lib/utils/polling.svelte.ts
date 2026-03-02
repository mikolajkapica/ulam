import { onDestroy } from "svelte";

export function usePollingRefresh({
  shouldPoll,
  refresh,
  interval = 1000,
}: {
  shouldPoll: () => boolean | Promise<boolean>;
  refresh: () => void | Promise<void>;
  interval?: number;
}) {
  const isBrowser = typeof window !== "undefined";
  let pollInterval: ReturnType<typeof setInterval> | null = null;
  let isRefreshInFlight = false;
  let reconcileToken = 0;

  async function shouldPollNow() {
    if (typeof document !== "undefined" && document.hidden) {
      return false;
    }

    return Boolean(await shouldPoll());
  }

  function start() {
    if (!isBrowser || pollInterval) {
      return;
    }

    pollInterval = setInterval(() => {
      void runRefresh();
    }, interval);
  }

  function stop() {
    if (!pollInterval) {
      return;
    }

    clearInterval(pollInterval);
    pollInterval = null;
  }

  async function reconcilePolling() {
    const token = ++reconcileToken;
    const shouldStart = await shouldPollNow();

    if (token !== reconcileToken) {
      return;
    }

    if (shouldStart) {
      start();
      return;
    }

    stop();
  }

  async function runRefresh() {
    if (isRefreshInFlight) {
      return;
    }

    if (!(await shouldPollNow())) {
      stop();
      return;
    }

    isRefreshInFlight = true;
    try {
      await Promise.resolve(refresh());
    } catch (error) {
      console.error("Polling refresh failed", error);
    } finally {
      isRefreshInFlight = false;
    }
  }

  $effect(() => {
    if (!isBrowser) {
      return;
    }

    void reconcilePolling();
  });

  if (isBrowser) {
    onDestroy(() => {
      stop();
    });
  }

  return { start, stop };
}
