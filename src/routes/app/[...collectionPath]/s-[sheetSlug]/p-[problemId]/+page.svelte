<script lang="ts">
  import { onDestroy } from "svelte";
  import { page } from "$app/state";
  import { Badge } from "$lib/components/ui/badge";
  import { Button } from "$lib/components/ui/button";
  import { Spinner } from "$lib/components/ui/spinner";
  import {
    PROBLEM_STATE,
    isProblemInFlight,
    parseSubmissionMode,
    type ProblemState,
    type SubmissionMode,
  } from "$lib/domain";
  import {
    checkAnswer,
    retryProblemResponse,
    startProblemResponse,
  } from "$lib/features/problems/api.remote";
  import {
    getProblemPageLocal,
    rememberedUserId,
    subscribeProblemPageLocal,
    syncNow,
    syncState,
    updateProblemDrawingBoardHeightLocal,
    updateProblemInputModeLocal,
    updateProblemUserDrawingLocal,
    updateProblemUserSolutionLocal,
  } from "$lib/features/sync/client";
  import { loadWithSyncFallback } from "$lib/features/sync/client/load-with-sync-fallback";
  import {
    getCollectionPathParam,
    getProblemIdParam,
    getSheetSlugParam,
  } from "$lib/features/sync/client/route-params";
  import { usePollingRefresh } from "$lib/features/sync/client/polling.svelte";
  import { runRemoteAction } from "$lib/utils";
  import type { ComponentProps } from "svelte";
  import { toast } from "svelte-sonner";
  import {
    parseSubproblemAnswerMap,
    parseSubproblemGuidanceFromHintSteps,
    parseSubproblemSections,
    serializeSubproblemAnswerMap,
  } from "$lib/features/problems/shared/subproblem-guidance";
  import {
    parseStoredStrokes,
    type Stroke,
  } from "./components/problem-submission/drawing-core";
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
        statementStructure: unknown;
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
  let startedSolveProblemId = $state<string | null>(null);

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
      problem = null;
      hasLoadedProblem = false;
      showProblemUnavailable = false;
      clearProblemUnavailableTimer();
      subproblemAnswersByLabel = {};
      subproblemDrawingsByLabel = {};
      subproblemInputModesByLabel = {};
      subproblemDrawingBoardHeightsByLabel = {};
      hydratedSubproblemSignature = null;
      startedSolveProblemId = null;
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
    void refreshLocalProblem();

    if (!userId) {
      return;
    }

    const stopProblemPageSubscription = subscribeProblemPageLocal({
      userId,
      collectionPath,
      sheetSlug,
      problemId,
      onData: () => {
        void refreshLocalProblem();
      },
      onError: (error) => {
        console.error("Problem subscription failed", error);
      },
    });

    return () => {
      stopProblemPageSubscription();
    };
  });

  onDestroy(() => {
    clearProblemUnavailableTimer();
  });

  const SUBPROBLEM_ID_SEPARATOR = "::subproblem::";
  const SUBPROBLEM_STROKE_PREFIX = "__part__";
  const DEFAULT_DRAWING_BOARD_HEIGHT = 500;
  const MIN_DRAWING_BOARD_HEIGHT = 360;
  const MAX_DRAWING_BOARD_HEIGHT = 900;

  function normalizeSubproblemDrawingBoardHeight(raw: number | null | undefined) {
    if (!Number.isFinite(raw)) {
      return DEFAULT_DRAWING_BOARD_HEIGHT;
    }

    return Math.max(
      MIN_DRAWING_BOARD_HEIGHT,
      Math.min(MAX_DRAWING_BOARD_HEIGHT, Math.round(raw as number)),
    );
  }

  function buildSubproblemScopedId(baseProblemId: string, label: string) {
    return `${baseProblemId}${SUBPROBLEM_ID_SEPARATOR}${label}`;
  }

  function parseSubproblemScopedId(id: string) {
    const separatorIndex = id.indexOf(SUBPROBLEM_ID_SEPARATOR);
    if (separatorIndex < 0) {
      return null;
    }

    const baseProblemId = id.slice(0, separatorIndex);
    const label = id
      .slice(separatorIndex + SUBPROBLEM_ID_SEPARATOR.length)
      .trim()
      .toLowerCase();

    if (!baseProblemId || !label) {
      return null;
    }

    return { baseProblemId, label };
  }

  function decodeSubproblemStrokeId(id: string) {
    if (!id.startsWith(SUBPROBLEM_STROKE_PREFIX)) {
      return null;
    }

    const raw = id.slice(SUBPROBLEM_STROKE_PREFIX.length);
    const separatorIndex = raw.indexOf("::");
    if (separatorIndex < 0) {
      return null;
    }

    const label = raw.slice(0, separatorIndex).trim().toLowerCase();
    const strokeId = raw.slice(separatorIndex + 2).trim();
    if (!label || !strokeId) {
      return null;
    }

    return { label, strokeId };
  }

  function encodeSubproblemStrokeId(label: string, strokeId: string) {
    const decoded = decodeSubproblemStrokeId(strokeId);
    const normalizedStrokeId = decoded?.strokeId ?? strokeId;
    return `${SUBPROBLEM_STROKE_PREFIX}${label}::${normalizedStrokeId}`;
  }

  function toPersistedDrawingPayload(strokes: Stroke[]) {
    return strokes.map((stroke) => ({
      id: stroke.id,
      points: stroke.points.map((point) => ({
        x: point.x,
        y: point.y,
        pressure: point.pressure,
      })),
      color: stroke.color,
      size: stroke.size,
    }));
  }

  function parseSubproblemDrawingMap(input: {
    rawDrawing: unknown;
    labels: string[];
  }) {
    const mapping = Object.fromEntries(
      input.labels.map((label) => [label, []]),
    ) as Record<string, Stroke[]>;

    const firstLabel = input.labels[0];
    if (!firstLabel) {
      return mapping;
    }

    for (const stroke of parseStoredStrokes(input.rawDrawing)) {
      const decoded = decodeSubproblemStrokeId(stroke.id);
      const targetLabel =
        decoded && mapping[decoded.label] ? decoded.label : firstLabel;

      mapping[targetLabel].push({
        ...stroke,
        id: decoded?.strokeId ?? stroke.id,
      });
    }

    return mapping;
  }

  function serializeSubproblemDrawings(input: {
    labels: string[];
    drawingsByLabel: Record<string, Stroke[]>;
  }) {
    return input.labels.flatMap((label) =>
      (input.drawingsByLabel[label] ?? []).map((stroke) => ({
        ...stroke,
        id: encodeSubproblemStrokeId(label, stroke.id),
      })),
    );
  }

  const isProblemPending = $derived(problem?.state === PROBLEM_STATE.PENDING);
  const isProblemGenerating = $derived(
    problem?.state
      ? isProblemInFlight(problem.state) && problem.state !== PROBLEM_STATE.PENDING
      : false,
  );
  const subproblemLayout = $derived.by(() => {
    if (!problem) {
      return { sharedIntro: "", parts: [] as Array<{ label: string; statement: string }> };
    }

    return parseSubproblemSections({
      statement: problem.statement,
      statementStructure: problem.statementStructure,
    });
  });
  const hasSubproblemLayout = $derived(subproblemLayout.parts.length >= 2);
  const subproblemLabels = $derived(subproblemLayout.parts.map((part) => part.label));
  const subproblemGuidanceByLabel = $derived.by(() => {
    const guidance: Record<string, { hintSteps: string[]; solution: string }> = {};
    for (const entry of parseSubproblemGuidanceFromHintSteps(problem?.hintSteps ?? null).guidance) {
      guidance[entry.label] = {
        hintSteps: entry.hintSteps,
        solution: entry.solution,
      };
    }
    return guidance;
  });

  let subproblemAnswersByLabel = $state<Record<string, string>>({});
  let subproblemDrawingsByLabel = $state<Record<string, Stroke[]>>({});
  let subproblemInputModesByLabel = $state<Record<string, SubmissionMode>>({});
  let subproblemDrawingBoardHeightsByLabel = $state<Record<string, number>>({});
  let hydratedSubproblemSignature = $state<string | null>(null);

  $effect(() => {
    if (!problem || !hasSubproblemLayout) {
      return;
    }

    const signature = `${problem.id}:${subproblemLabels.join(",")}`;
    if (hydratedSubproblemSignature === signature) {
      return;
    }

    subproblemAnswersByLabel = parseSubproblemAnswerMap({
      serialized: problem.userSolution,
      labels: subproblemLabels,
    });
    subproblemDrawingsByLabel = parseSubproblemDrawingMap({
      rawDrawing: problem.userDrawing,
      labels: subproblemLabels,
    });
    const initialInputMode = parseSubmissionMode(problem.lastInputMode);
    subproblemInputModesByLabel = Object.fromEntries(
      subproblemLabels.map((label) => [label, initialInputMode]),
    ) as Record<string, SubmissionMode>;
    const initialDrawingBoardHeight = normalizeSubproblemDrawingBoardHeight(
      problem.drawingBoardHeight,
    );
    subproblemDrawingBoardHeightsByLabel = Object.fromEntries(
      subproblemLabels.map((label) => [label, initialDrawingBoardHeight]),
    ) as Record<string, number>;
    hydratedSubproblemSignature = signature;
  });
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

  $effect(() => {
    if (!userId || !problem) {
      return;
    }

    if (problem.state !== PROBLEM_STATE.PENDING) {
      if (startedSolveProblemId === problem.id) {
        startedSolveProblemId = null;
      }
      return;
    }

    if (syncState.status === "offline") {
      return;
    }

    if (startedSolveProblemId === problem.id) {
      return;
    }

    const pendingProblemId = problem.id;
    startedSolveProblemId = pendingProblemId;

    void runRemoteAction({
      action: () => startProblemResponse({ problemId: pendingProblemId }),
      errorMessage: "Failed to start solving this problem.",
      refresh: async () => {
        await syncNow(userId);
      },
    });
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
      if (!userId) {
        return;
      }

      const scoped = parseSubproblemScopedId(payload.id);

      if (scoped) {
        if (problem && scoped.baseProblemId === problem.id && hasSubproblemLayout) {
          const nextAnswers = {
            ...subproblemAnswersByLabel,
            [scoped.label]: payload.userSolution,
          };
          subproblemAnswersByLabel = nextAnswers;

          void updateProblemUserSolutionLocal({
            userId,
            id: problem.id,
            userSolution: serializeSubproblemAnswerMap({
              labels: subproblemLabels,
              answers: nextAnswers,
            }),
          });
        }
        return;
      }

      void updateProblemUserSolutionLocal({
        userId,
        id: payload.id,
        userSolution: payload.userSolution,
      });
    },
    onSaveUserDrawing: ({ id, drawingStrokes }) => {
      if (!userId) {
        return;
      }

      const scoped = parseSubproblemScopedId(id);

      if (scoped) {
        if (problem && scoped.baseProblemId === problem.id && hasSubproblemLayout) {
          const nextDrawings = {
            ...subproblemDrawingsByLabel,
            [scoped.label]: drawingStrokes,
          };
          subproblemDrawingsByLabel = nextDrawings;

          const serialized = serializeSubproblemDrawings({
            labels: subproblemLabels,
            drawingsByLabel: nextDrawings,
          });

          void updateProblemUserDrawingLocal({
            userId,
            id: problem.id,
            userDrawing: toPersistedDrawingPayload(serialized),
          });
        }
        return;
      }

      void updateProblemUserDrawingLocal({
        userId,
        id,
        userDrawing: toPersistedDrawingPayload(drawingStrokes),
      });
    },
    onSaveInputMode: (payload) => {
      if (!userId) {
        return;
      }

      const scoped = parseSubproblemScopedId(payload.id);

      if (scoped) {
        if (problem && scoped.baseProblemId === problem.id && hasSubproblemLayout) {
          subproblemInputModesByLabel = {
            ...subproblemInputModesByLabel,
            [scoped.label]: payload.inputMode,
          };
        }
        return;
      }

      void updateProblemInputModeLocal({
        userId,
        id: payload.id,
        inputMode: payload.inputMode,
      });
    },
    onSaveDrawingBoardHeight: (payload) => {
      if (!userId) {
        return;
      }

      const scoped = parseSubproblemScopedId(payload.id);

      if (scoped) {
        if (problem && scoped.baseProblemId === problem.id && hasSubproblemLayout) {
          subproblemDrawingBoardHeightsByLabel = {
            ...subproblemDrawingBoardHeightsByLabel,
            [scoped.label]: normalizeSubproblemDrawingBoardHeight(
              payload.drawingBoardHeight,
            ),
          };
        }
        return;
      }

      void updateProblemDrawingBoardHeightLocal({
        userId,
        id: payload.id,
        drawingBoardHeight: payload.drawingBoardHeight,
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

  async function handleRetryProblemResponse() {
    if (!userId || !problem) {
      return;
    }
    const targetProblemId = problem.id;

    await runRemoteAction({
      action: () => retryProblemResponse({ problemId: targetProblemId }),
      errorMessage: "Failed to start response retry.",
      successMessage: "Retry started",
      refresh: async () => {
        await syncNow(userId);
      },
    });
  }
</script>

{#if !problem && hasLoadedProblem && showProblemUnavailable}
  <div class="mx-auto max-w-3xl px-4 py-12 text-sm text-muted-foreground">
    Problem is not available offline yet.
  </div>
{:else if problem}
  <div class="w-full py-6 [&_img]:mx-auto">
    <div class="mx-auto flex max-w-3xl flex-col gap-6 px-3 sm:px-4">
      {#if !hasSubproblemLayout}
        <ProblemStatement statement={problem.statement} />
      {:else if subproblemLayout.sharedIntro}
        <ProblemStatement statement={subproblemLayout.sharedIntro} />
      {/if}

      {#if problemStateChip}
        <Badge class={problemStateChip.className}>
          {#if problemStateChip.showSpinner}
            <Spinner class="size-3.5" />
          {/if}
          {problemStateChip.label}
        </Badge>
      {/if}

      {#if problem.state === PROBLEM_STATE.FAILED}
        <section class="space-y-3 rounded-md border border-destructive/30 bg-destructive/5 p-4">
          <p class="text-sm font-medium text-destructive">
            Response generation failed for this problem.
          </p>
          {#if problem.errorMessage}
            <p class="text-sm text-muted-foreground">
              {problem.errorMessage}
            </p>
          {/if}
          <div>
            <Button
              variant="outline"
              size="sm"
              disabled={syncState.status === "offline"}
              onclick={() => {
                void handleRetryProblemResponse();
              }}
            >
              Retry response
            </Button>
          </div>
        </section>
      {/if}

      {#if !hasSubproblemLayout}
        {#key problem.id}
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
        {/key}
      {/if}
    </div>

    {#if hasSubproblemLayout && hydratedSubproblemSignature !== null}
      <div class="pb-8 pt-3 sm:pt-4">
        {#each subproblemLayout.parts as subpart (`${problem.id}:${subpart.label}`)}
          {@const scopedId = buildSubproblemScopedId(problem.id, subpart.label)}
          {@const guidance = subproblemGuidanceByLabel[subpart.label]}
          {@const subpartLabel = subpart.label}

          <section class="w-full border-t border-border/70">
            <div class="mx-auto flex max-w-3xl flex-col gap-3 px-3 pb-6 pt-5 sm:px-4">
              <h2 class="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Part {subpart.label}
              </h2>
              <ProblemStatement statement={subpart.statement} />

              <ProblemSubmission
                problemId={scopedId}
                problemState={problem.state}
                statement={subpart.statement}
                agentSolution={guidance?.solution ?? null}
                showSolutionLoadingPlaceholder={false}
                persistedUserSolution={subproblemAnswersByLabel[subpartLabel] ?? ""}
                persistedUserDrawing={subproblemDrawingsByLabel[subpartLabel] ?? []}
                persistedInputMode={subproblemInputModesByLabel[subpartLabel] ??
                  parseSubmissionMode(problem.lastInputMode)}
                persistedDrawingBoardHeight={subproblemDrawingBoardHeightsByLabel[subpartLabel] ??
                  normalizeSubproblemDrawingBoardHeight(problem.drawingBoardHeight)}
                onSaveUserSolution={submissionHandlers.onSaveUserSolution}
                onSaveUserDrawing={submissionHandlers.onSaveUserDrawing}
                onSaveInputMode={submissionHandlers.onSaveInputMode}
                onSaveDrawingBoardHeight={submissionHandlers.onSaveDrawingBoardHeight}
                onCheckAnswer={submissionHandlers.onCheckAnswer}
              />

              <ProblemHints
                hintSteps={guidance?.hintSteps ?? null}
                agentSolution={guidance?.solution ?? null}
              />
            </div>
          </section>
        {/each}
      </div>
    {/if}
  </div>
{/if}
