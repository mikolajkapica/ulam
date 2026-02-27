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
  import type { SubmissionMode } from "$lib/features/problems/submission-mode";
  import { runRemoteAction } from "$lib/utils";
  import { usePollingRefresh } from "$lib/utils/polling.svelte";
  import ProblemHints from "./components/problem-hints.svelte";
  import ProblemStatement from "./components/problem-statement.svelte";
  import ProblemStatus from "./components/problem-status.svelte";
  import ProblemSubmission from "./components/problem-submission/index.svelte";

  type Point = { x: number; y: number; pressure: number };

  type Stroke = {
    id: string;
    points: Point[];
    color: string;
    size: number;
    pathData?: string;
    maxY?: number;
  };

  type PersistedPoint = {
    x: number;
    y: number;
    pressure: number;
  };

  type PersistedStroke = {
    id: string;
    points: PersistedPoint[];
    color: string;
    size: number;
  };

  type SaveUserSolutionInput = {
    id: string;
    userSolution: string;
  };

  type SaveUserDrawingInput = {
    id: string;
    drawingStrokes: Stroke[];
  };

  type SaveInputModeInput = {
    id: string;
    inputMode: SubmissionMode;
  };

  type FeedbackVerdict = "correct" | "incorrect" | "partially_correct";

  type Feedback = {
    isCorrect: boolean;
    verdict: FeedbackVerdict;
    details: string;
    confidence?: "high" | "medium" | "low";
  };

  function toPersistedStrokes(strokes: Stroke[]): PersistedStroke[] {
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
