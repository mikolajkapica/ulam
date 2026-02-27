import {
  SHEET_STATE,
  type SheetState,
} from "$lib/features/sheets/sheet-state";
import { usePollingRefresh } from "$lib/utils/polling.svelte";

type RefreshableRequest = { refresh: () => void } | null;

export function useProblemListPolling({
  sheetState,
  problemCount,
  uploadCount,
  problemTitlesRequest,
  maxReadyWithoutProblemsPollAttempts = 10,
  interval = 1500,
}: {
  sheetState: () => SheetState | null;
  problemCount: () => number;
  uploadCount: () => number;
  problemTitlesRequest: () => RefreshableRequest;
  maxReadyWithoutProblemsPollAttempts?: number;
  interval?: number;
}) {
  let readyWithoutProblemsPollAttempts = $state(0);

  usePollingRefresh({
    shouldPoll: () =>
      sheetState() === SHEET_STATE.PROCESSING ||
      (sheetState() === SHEET_STATE.READY &&
        problemCount() === 0 &&
        uploadCount() > 0 &&
        readyWithoutProblemsPollAttempts < maxReadyWithoutProblemsPollAttempts),
    refresh: () => {
      const isReadyWithoutProblems =
        sheetState() === SHEET_STATE.READY &&
        problemCount() === 0 &&
        uploadCount() > 0;

      readyWithoutProblemsPollAttempts = isReadyWithoutProblems
        ? readyWithoutProblemsPollAttempts + 1
        : 0;

      problemTitlesRequest()?.refresh();
    },
    interval,
  });
}


