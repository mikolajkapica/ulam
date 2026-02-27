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
  import { toPersistedStrokes } from "./components/drawing";
  import type {
    SaveInputModeInput,
    SaveUserDrawingInput,
    SaveUserSolutionInput,
  } from "./components/use-problem-draft.svelte";
  import { runRemoteAction } from "$lib/utils";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import ProblemHints from "./components/problem-hints.svelte";
  import ProblemStatement from "./components/problem-statement.svelte";
  import ProblemStatus from "./components/problem-status.svelte";
  import ProblemSubmission, { type Feedback } from "./components/problem-submission.svelte";
    import type { SubmissionMode } from "$lib/features/problems/submission-mode";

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

  function handleSaveUserSolution({ id, userSolution }: SaveUserSolutionInput) {
    void updateProblemUserSolution({ id, userSolution });
  }

  function handleSaveUserDrawing({ id, drawingStrokes }: SaveUserDrawingInput) {
    void updateProblemUserDrawing({
      id,
      userDrawing: toPersistedStrokes(drawingStrokes),
    });
  }

  function handleSaveInputMode({ id, inputMode }: SaveInputModeInput) {
    void updateProblemInputMode({ id, inputMode });
  }

  function handleSaveDrawingBoardHeight(payload: {
    id: string;
    drawingBoardHeight: number;
  }) {
    void updateProblemDrawingBoardHeight(payload);
  }

  async function handleCheckAnswer(payload: {
    statement: string;
    agentSolution: string;
    userSolution: string;
    submissionMode: SubmissionMode;
    drawingImageData?: string;
  }): Promise<Feedback | null> {
    return runRemoteAction<Feedback>({
      action: () => checkAnswer(payload),
      errorMessage: "Failed to check answer.",
    });
  }

  async function handleRetry(): Promise<boolean> {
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
      onSaveUserSolution={handleSaveUserSolution}
      onSaveUserDrawing={handleSaveUserDrawing}
      onSaveInputMode={handleSaveInputMode}
      onSaveDrawingBoardHeight={handleSaveDrawingBoardHeight}
      onCheckAnswer={handleCheckAnswer}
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
