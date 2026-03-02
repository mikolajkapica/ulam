<script lang="ts">
  import { onDestroy } from "svelte";
  import { page } from "$app/state";
  import { Badge } from "$lib/components/ui/badge";
  import { Spinner } from "$lib/components/ui/spinner";
  import { PROBLEM_STATE, isProblemInFlight, type ProblemState } from "$lib/domain";
  import { checkAnswer } from "$lib/features/problems/api.remote";
  import {
    getProblemPageLocal,
    localChangeTick,
    rememberedUserId,
    syncNow,
    syncState,
    updateProblemDrawingBoardHeightLocal,
    updateProblemInputModeLocal,
    updateProblemUserDrawingLocal,
    updateProblemUserSolutionLocal,
  } from "$lib/features/sync/client";
  import { loadWithSyncFallback } from "$lib/features/sync/client/load-with-sync-fallback";
  import { mutateLocalThenSync } from "$lib/features/sync/client/mutate-local-then-sync";
  import {
    getCollectionPathParam,
    getProblemIdParam,
    getSheetSlugParam,
  } from "$lib/features/sync/client/route-params";
  import { runRemoteAction } from "$lib/utils";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import type { ComponentProps } from "svelte";
  import { toast } from "svelte-sonner";
  import ProblemHints from "./components/problem-hints.svelte";
  import ProblemStatement from "./components/problem-statement.svelte";
  import ProblemSubmission from "./components/problem-submission/index.svelte";

  const { data } = $props<{
    data: {
      user: { id: string } | null;
    };
  }>();

  const userId = $derived.by(() => data.user?.id ?? rememberedUserId.value);

  const collectionPath = $derived(getCollectionPathParam(page.params));
  const sheetSlug = $derived.by(() => getSheetSlugParam(page.params));
  const problemId = $derived.by(() => getProblemIdParam(page.params));

  let problem = $state<
    | {
        id: string;
        statement: string;
        state: ProblemState;
        errorMessage: string | null;
        userSolution: string | null;
        userDrawing: unknown;
        lastInputMode: string;
        drawingBoardHeight: number | null;
        agentSolution: string | null;
        hintSteps: string[] | null;
      }
    | null
  >(null);
  let hasLoadedProblem = $state(false);
  let isResolvingMissingProblem = $state(false);
  let showProblemUnavailable = $state(false);
  let problemUnavailableTimer: ReturnType<typeof setTimeout> | null = null;
  let lastProblemLookupKey = $state<string | null>(null);

  function clearProblemUnavailableTimer() {
    if (problemUnavailableTimer) {
      clearTimeout(problemUnavailableTimer);
      problemUnavailableTimer = null;
    }
  }

  function scheduleProblemUnavailable() {
    if (showProblemUnavailable || problemUnavailableTimer) {
      return;
    }

    problemUnavailableTimer = setTimeout(() => {
      showProblemUnavailable = true;
      problemUnavailableTimer = null;
    }, 1400);
  }

  async function refreshLocalProblem() {
    const currentProblemLookupKey = userId
      ? `${userId}:${collectionPath}:${sheetSlug}:${problemId}`
      : null;
    if (lastProblemLookupKey !== currentProblemLookupKey) {
      lastProblemLookupKey = currentProblemLookupKey;
      hasLoadedProblem = false;
      showProblemUnavailable = false;
      clearProblemUnavailableTimer();
    }

    if (!userId) {
      problem = null;
      showProblemUnavailable = false;
      clearProblemUnavailableTimer();
      hasLoadedProblem = true;
      return;
    }

    const attemptLookup = () =>
      getProblemPageLocal({
        userId,
        collectionPath,
        sheetSlug,
        problemId,
      });
    const lookupKeyAtStart = currentProblemLookupKey;
    const isStaleLookup = () => lastProblemLookupKey !== lookupKeyAtStart;

    const result = await loadWithSyncFallback({
      lookup: attemptLookup,
      sync: async () => {
        if (!userId) {
          return;
        }

        isResolvingMissingProblem = true;
        try {
          await syncNow(userId);
        } finally {
          isResolvingMissingProblem = false;
        }
      },
      canSync:
        Boolean(userId) &&
        !isResolvingMissingProblem &&
        syncState.status !== "offline",
      isStale: isStaleLookup,
    });

    if (isStaleLookup()) {
      return;
    }

    if (result) {
      problem = result;
      showProblemUnavailable = false;
      clearProblemUnavailableTimer();
      hasLoadedProblem = true;
      return;
    }

    problem = null;
    scheduleProblemUnavailable();
    hasLoadedProblem = true;
  }

  $effect(() => {
    const _tick = localChangeTick.value;
    void refreshLocalProblem();
  });

  onDestroy(() => {
    clearProblemUnavailableTimer();
  });

  const isProblemPending = $derived(problem?.state === PROBLEM_STATE.PENDING);
  const isProblemGenerating = $derived(
    problem?.state
      ? isProblemInFlight(problem.state) && problem.state !== PROBLEM_STATE.PENDING
      : false,
  );
  const problemStateChip = $derived.by(() => {
    if (!problem) {
      return null;
    }

    if (problem.state === PROBLEM_STATE.PENDING) {
      return {
        label: "Queued",
        showSpinner: true,
        className: "bg-muted text-muted-foreground border-transparent",
      };
    }

    if (isProblemInFlight(problem.state)) {
      return {
        label: "Solving",
        showSpinner: true,
        className: "bg-muted text-muted-foreground border-transparent",
      };
    }

    if (problem.state === PROBLEM_STATE.FAILED) {
      return {
        label: "Failed",
        showSpinner: false,
        className: "bg-destructive/10 text-destructive border-destructive/25",
      };
    }

    if (problem.state === PROBLEM_STATE.SOLVED) {
      return {
        label: "Ready",
        showSpinner: false,
        className: "bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300",
      };
    }

    return null;
  });

  usePollingRefresh({
    shouldPoll: () =>
      Boolean(
        userId &&
          (isProblemPending || isProblemGenerating) &&
          syncState.status !== "offline",
      ),
    refresh: async () => {
      if (userId) {
        await syncNow(userId);
      }
    },
    interval: 3000,
  });

  const submissionHandlers = {
    onSaveUserSolution: (payload) => {
      void mutateLocalThenSync({
        userId,
        mutate: async (activeUserId) => {
          await updateProblemUserSolutionLocal({
            userId: activeUserId,
            id: payload.id,
            userSolution: payload.userSolution,
          });
        },
        sync: syncNow,
      });
    },
    onSaveUserDrawing: ({ id, drawingStrokes }) => {
      void mutateLocalThenSync({
        userId,
        mutate: async (activeUserId) => {
          await updateProblemUserDrawingLocal({
            userId: activeUserId,
            id,
            userDrawing: drawingStrokes.map((stroke) => ({
              id: stroke.id,
              points: stroke.points.map((point) => ({
                x: point.x,
                y: point.y,
                pressure: point.pressure,
              })),
              color: stroke.color,
              size: stroke.size,
            })),
          });
        },
        sync: syncNow,
      });
    },
    onSaveInputMode: (payload) => {
      void mutateLocalThenSync({
        userId,
        mutate: async (activeUserId) => {
          await updateProblemInputModeLocal({
            userId: activeUserId,
            id: payload.id,
            inputMode: payload.inputMode,
          });
        },
        sync: syncNow,
      });
    },
    onSaveDrawingBoardHeight: (payload) => {
      void mutateLocalThenSync({
        userId,
        mutate: async (activeUserId) => {
          await updateProblemDrawingBoardHeightLocal({
            userId: activeUserId,
            id: payload.id,
            drawingBoardHeight: payload.drawingBoardHeight,
          });
        },
        sync: syncNow,
      });
    },
    onCheckAnswer: async (payload) => {
      if (syncState.status === "offline") {
        toast.error("Answer checking requires internet connection.");
        return null;
      }

      return runRemoteAction({
        action: () => checkAnswer(payload),
        errorMessage: "Failed to check answer.",
      });
    },
  } satisfies Pick<
    ComponentProps<typeof ProblemSubmission>,
    | "onSaveUserSolution"
    | "onSaveUserDrawing"
    | "onSaveInputMode"
    | "onSaveDrawingBoardHeight"
    | "onCheckAnswer"
  >;
</script>

{#if !problem && hasLoadedProblem && showProblemUnavailable}
  <div class="mx-auto max-w-3xl px-4 py-12 text-sm text-muted-foreground">
    Problem is not available offline yet.
  </div>
{:else if problem}
  <div class="w-full px-3 py-6 sm:px-4">
    <div class="mx-auto flex max-w-3xl flex-col gap-6 pb-8">
      <ProblemStatement statement={problem.statement} />

      {#if problemStateChip}
        <Badge class={problemStateChip.className}>
          {#if problemStateChip.showSpinner}
            <Spinner class="size-3.5" />
          {/if}
          {problemStateChip.label}
        </Badge>
      {/if}

      <ProblemSubmission
        problemId={problem.id}
        problemState={problem.state}
        statement={problem.statement}
        agentSolution={problem.agentSolution}
        persistedUserSolution={problem.userSolution}
        persistedUserDrawing={problem.userDrawing}
        persistedInputMode={problem.lastInputMode}
        persistedDrawingBoardHeight={problem.drawingBoardHeight}
        onSaveUserSolution={submissionHandlers.onSaveUserSolution}
        onSaveUserDrawing={submissionHandlers.onSaveUserDrawing}
        onSaveInputMode={submissionHandlers.onSaveInputMode}
        onSaveDrawingBoardHeight={submissionHandlers.onSaveDrawingBoardHeight}
        onCheckAnswer={submissionHandlers.onCheckAnswer}
      />

      <ProblemHints
        hintSteps={problem.hintSteps}
        agentSolution={problem.agentSolution}
      />
    </div>
  </div>
{/if}
