type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
};

let toastPromise: Promise<ToastApi | null> | null = null;

async function getToastApi(): Promise<ToastApi | null> {
  if (typeof window === "undefined") {
    return null;
  }

  if (!toastPromise) {
    toastPromise = import("svelte-sonner")
      .then((module) => module.toast)
      .catch((error) => {
        console.error("Failed to load toast module", error);
        return null;
      });
  }

  return toastPromise;
}

export async function runRemoteAction<T>({
  action,
  errorMessage,
  successMessage,
  onError,
  refresh,
}: {
  action: () => Promise<T>;
  errorMessage: string;
  successMessage?: string;
  onError?: (error: unknown) => void;
  refresh?: () => void | Promise<void>;
}) {
  try {
    const result = await action();
    if (successMessage) {
      const toast = await getToastApi();
      toast?.success(successMessage);
    }
    if (refresh) {
      await refresh();
    }
    return result;
  } catch (error) {
    console.error(errorMessage, error);
    onError?.(error);
    const toast = await getToastApi();
    toast?.error(errorMessage);
    return null;
  }
}
