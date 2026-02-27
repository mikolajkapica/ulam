<script lang="ts">
  import { page } from "$app/state";
  import { PROBLEM_STATE } from "$lib/features/problems/problem-state";
  import {
    checkAnswer,
    getProblemByPath,
    retryProblemSolving,
    updateProblemDrawingBoardHeight,
    updateProblemInputMode,
    updateProblemUserDrawing,
    updateProblemUserSolution,
  } from "$lib/features/problems/api.remote";
  import { runRemoteAction } from "$lib/utils";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import type { ComponentProps } from "svelte";
  import ProblemHints from "./components/problem-hints.svelte";
  import ProblemStatement from "./components/problem-statement.svelte";
  import ProblemStatus from "./components/problem-status.svelte";
  import ProblemSubmission from "./components/problem-submission/index.svelte";

  // Route params
  const collectionPath = $derived(page.params.collectionPath ?? "");
  const sheetSlug = $derived.by(() => {
    const slug = page.params.sheetSlug;
    if (!slug) {
      throw new Error("Missing sheet slug in URL parameters");
    }
    return slug;
  });

  const problemId = $derived.by(() => {
    const id = page.params.problemId;
    if (!id) {
      throw new Error("Missing problem id in URL parameters");
    }
    return id;
  });

  const problemRequest = $derived(
    getProblemByPath({ collectionPath, sheetSlug, problemId }),
  );
  const problem = $derived(await problemRequest);
  const isProblemPending = $derived(problem.state === PROBLEM_STATE.PENDING);
  const isProblemGenerating = $derived(
    problem.state === PROBLEM_STATE.SOLVING ||
      problem.state === PROBLEM_STATE.PROCESSING,
  );

  usePollingRefresh({
    shouldPoll: () => isProblemPending || isProblemGenerating,
    refresh: () => problemRequest.refresh(),
  });

  const submissionHandlers = {
    onSaveUserSolution: (payload) => {
      void updateProblemUserSolution(payload);
    },
    onSaveUserDrawing: ({ id, drawingStrokes }) => {
      void updateProblemUserDrawing({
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
    onSaveInputMode: (payload) => {
      void updateProblemInputMode(payload);
    },
    onSaveDrawingBoardHeight: (payload) => {
      void updateProblemDrawingBoardHeight(payload);
    },
    onCheckAnswer: async (payload) =>
      runRemoteAction({
        action: () => checkAnswer(payload),
        errorMessage: "Failed to check answer.",
      }),
  } satisfies Pick<
    ComponentProps<typeof ProblemSubmission>,
    | "onSaveUserSolution"
    | "onSaveUserDrawing"
    | "onSaveInputMode"
    | "onSaveDrawingBoardHeight"
    | "onCheckAnswer"
  >;

  async function handleRetry() {
    const result = await runRemoteAction({
      action: () =>
        retryProblemSolving({
          problemId: problem.id,
        }),
      errorMessage: "Failed to retry problem solving.",
    });

    if (result) {
      problemRequest.refresh();
      return true;
    }

    return false;
  }
</script>

<div class="py-6 w-full">
  <div class="mx-auto flex max-w-3xl flex-col gap-6 pb-8">
    <ProblemStatement statement={problem.statement} />

    <ProblemSubmission
      problemId={problem.id}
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

    <ProblemStatus
      problemState={problem.state}
      errorMessage={problem.errorMessage}
      onRetry={handleRetry}
    />

    <ProblemHints
      hintSteps={problem.hintSteps}
      agentSolution={problem.agentSolution}
    />
  </div>
</div>
