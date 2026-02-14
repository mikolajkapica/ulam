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
  let pollInterval: ReturnType<typeof setInterval> | null = null;

  function start() {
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
    if (shouldPoll()) {
      start();
    } else {
      stop();
    }
  });

  onDestroy(() => {
    stop();
  });

  return { start, stop };
}
