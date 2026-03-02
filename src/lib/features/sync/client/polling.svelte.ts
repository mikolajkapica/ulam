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
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let isPollingActive = false;
  let isRefreshInFlight = false;
  let reconcileToken = 0;
  let disposed = false;

  async function shouldPollNow() {
    if (typeof document !== "undefined" && document.hidden) {
      return false;
    }

    return Boolean(await shouldPoll());
  }

  function clearPollTimer() {
    if (!pollTimer) {
      return;
    }

    clearTimeout(pollTimer);
    pollTimer = null;
  }

  function scheduleNextPoll() {
    if (!isBrowser || disposed || !isPollingActive || pollTimer) {
      return;
    }

    pollTimer = setTimeout(() => {
      pollTimer = null;
      void runRefresh();
    }, interval);
  }

  function startPolling() {
    if (!isBrowser || disposed || isPollingActive) {
      return;
    }

    isPollingActive = true;
    scheduleNextPoll();
  }

  function stopPolling() {
    isPollingActive = false;
    clearPollTimer();
  }

  async function reconcilePolling() {
    if (!isBrowser || disposed) {
      return;
    }

    const token = ++reconcileToken;
    const shouldStart = await shouldPollNow();

    if (disposed || token !== reconcileToken) {
      return;
    }

    if (shouldStart) {
      startPolling();
      return;
    }

    stopPolling();
  }

  async function runRefresh() {
    if (disposed || !isPollingActive || isRefreshInFlight) {
      return;
    }

    isRefreshInFlight = true;
    try {
      await Promise.resolve(refresh());
    } catch (error) {
      console.error("Polling refresh failed", error);
    } finally {
      isRefreshInFlight = false;
      scheduleNextPoll();
    }
  }

  function start() {
    void reconcilePolling();
  }

  function stop() {
    reconcileToken += 1;
    stopPolling();
  }

  $effect(() => {
    if (!isBrowser) {
      return;
    }

    void reconcilePolling();
  });

  if (isBrowser) {
    const handleVisibilityChange = () => {
      void reconcilePolling();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    onDestroy(() => {
      disposed = true;
      reconcileToken += 1;
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    });
  }

  return { start, stop };
}
