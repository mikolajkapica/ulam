import { toast } from "svelte-sonner";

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
      toast.success(successMessage);
    }
    if (refresh) {
      await refresh();
    }
    return result;
  } catch (error) {
    console.error(errorMessage, error);
    onError?.(error);
    toast.error(errorMessage);
    return null;
  }
}
