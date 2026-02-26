import { useDebounce, watch } from "runed";

type Cancelable = {
  cancel: () => void;
};

type WatchDebouncedOptions<T> = {
  source: () => T;
  delayMs: () => number;
  run: (value: T, previous: T | undefined) => void;
  isSynced: (value: T, previous: T | undefined) => boolean;
  onValueChange?: (value: T, previous: T | undefined) => void;
};

export function watchDebounced<T>({
  source,
  delayMs,
  run,
  isSynced,
  onValueChange,
}: WatchDebouncedOptions<T>): Cancelable {
  const debouncedRun = useDebounce(
    (value: T, previous: T | undefined) => {
      run(value, previous);
    },
    delayMs,
  );

  watch(
    source,
    (value, previous) => {
      onValueChange?.(value, previous);

      if (isSynced(value, previous)) {
        debouncedRun.cancel();
        return;
      }

      void debouncedRun(value, previous);
    },
    { lazy: true },
  );

  return {
    cancel: () => debouncedRun.cancel(),
  };
}

export function cancelDebounced(...tasks: Cancelable[]) {
  for (const task of tasks) {
    task.cancel();
  }
}
