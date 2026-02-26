import { onDestroy } from "svelte";

export function usePollingRefresh({
  shouldPoll,
  refresh,
  interval = 1000,
}: {
  shouldPoll: () => boolean;
  refresh: () => void;
  interval?: number;
}) {
  const isBrowser = typeof window !== "undefined";
  let pollInterval: ReturnType<typeof setInterval> | null = null;

  function start() {
    if (!isBrowser) {
      return;
    }

    if (!pollInterval) {
      pollInterval = setInterval(() => {
        if (shouldPoll()) {
          refresh();
        }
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

    if (shouldPoll()) {
      start();
    } else {
      stop();
    }
  });

  if (isBrowser) {
    onDestroy(() => {
      stop();
    });
  }

  return { start, stop };
}
