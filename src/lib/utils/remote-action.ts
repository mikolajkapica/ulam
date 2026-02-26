import { toast } from "svelte-sonner";

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Unknown error";
}

export async function runRemoteAction<T>({
  action,
  errorMessage,
  successMessage,
  onError,
  onFinally,
  refresh,
}: {
  action: () => Promise<T>;
  errorMessage: string;
  successMessage?: string;
  onError?: (error: unknown) => void;
  onFinally?: () => void;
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
  } finally {
    onFinally?.();
  }
}

export { getErrorMessage };
