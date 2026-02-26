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

  async function runRefresh() {
    if (!(await shouldPoll()) || isRefreshInFlight) {
      return;
    }

    if (typeof document !== "undefined" && document.hidden) {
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

  function start() {
    if (!isBrowser) {
      return;
    }

    if (!pollInterval) {
      pollInterval = setInterval(() => {
        void runRefresh();
      }, interval);
    }
  }

  function stop() {
    if (pollInterval) {
      clearInterval(pollInterval);
      pollInterval = null;
    }
  }

  // Auto-start/stop based on shouldPoll condition
  $effect(() => {
    if (!isBrowser) {
      return;
    }

    const result = shouldPoll();
    if (result instanceof Promise) {
      result.then((shouldStart) => {
        if (shouldStart) {
          start();
        } else {
          stop();
        }
      });
    } else {
      if (result) {
        start();
      } else {
        stop();
      }
    }
  });

  if (isBrowser) {
    onDestroy(() => {
      stop();
    });
  }

  return { start, stop };
}
