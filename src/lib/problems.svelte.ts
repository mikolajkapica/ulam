import { localDb } from "$lib/local-db";

export interface Problem {
  id: string;
  statement: string;
  state: "normal" | "processing" | "solved";
  solution?: string;
  hintSteps?: string[];
  feedback?: {
    isCorrect: boolean;
    verdict: string;
    details: string;
  };
  userSolution?: string;
}

class ProblemStore {
  problems = $state<Problem[]>([]);
  selectedId = $state<string | null>(null);
  ready = $state<boolean>(false);
  loading = $state(false);
  error = $state<string | null>(null);
  isChecking = $state(false);

  selectedProblem = $derived(
    this.problems.find((p) => p.id === this.selectedId),
  );
  selectedIndex = $derived(
    this.problems.findIndex((p) => p.id === this.selectedId),
  );

  async init() {
    const stored = await localDb.getAllProblems();
    if (this.problems.length > 0) return;

    this.problems = await Promise.all(
      stored.map(async (p) => {
        const sol = await localDb.getSolutionByProblemId(p.id);
        return {
          ...p,
          state: p.state as Problem["state"],
          solution: sol?.solution,
          hintSteps: sol?.hintSteps ? JSON.parse(sol.hintSteps) : undefined,
        } as Problem;
      }),
    );

    this.ready = true;

    if (this.problems.length > 0 && !this.selectedId) {
      this.selectedId = this.problems[0].id;
    }
  }

  async solveProblem(p: Problem) {
    try {
      const res = await fetch("/api/solve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statement: p.statement }),
      });

      if (!res.ok) throw new Error("Solve request failed");
      const solutionData = await res.json();

      const idx = this.problems.findIndex((prob) => prob.id === p.id);
      if (idx === -1) return;

      this.problems[idx] = {
        ...this.problems[idx],
        ...solutionData,
        state: "solved",
      };

      await localDb.insertSolution({
        id: `sol-${p.id}`,
        problemId: p.id,
        solution: solutionData.solution || "",
        hintSteps: JSON.stringify(solutionData.hintSteps || []),
        createdAt: Date.now(),
      });
      await localDb.updateProblemState(p.id, "solved");
    } catch (e) {
      console.error(`Failed to solve problem ${p.id}:`, e);
    }
  }

  async handleUpload(files: File[]) {
    if (!files.length) return;
    this.loading = true;
    this.error = null;

    try {
      const data = await new Promise<string>((r) => {
        const reader = new FileReader();
        reader.onload = () => r(reader.result as string);
        reader.readAsDataURL(files[0]);
      });

      const extractRes = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file: { data, mimeType: files[0].type, name: files[0].name },
        }),
      });

      if (!extractRes.ok) throw new Error("Failed to extract problems");
      const { problems: extracted = [] } = await extractRes.json();

      const newProblems: Problem[] = extracted.map((p: Problem) => ({
        ...p,
        state: "processing",
      }));

      this.problems = [...this.problems, ...newProblems];
      if (!this.selectedId && newProblems.length > 0) {
        this.selectedId = newProblems[0].id;
      }

      for (const p of newProblems) {
        await localDb.insertProblem({
          ...p,
          createdAt: Date.now(),
        });
        this.solveProblem(p);
      }
    } catch (e) {
      this.error = e instanceof Error ? e.message : "Unknown error";
    } finally {
      this.loading = false;
    }
  }

  async checkAnswer(userSolution: string) {
    if (
      !this.selectedProblem ||
      !userSolution.trim() ||
      !this.selectedProblem.solution
    )
      return;

    this.isChecking = true;
    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          statement: this.selectedProblem.statement,
          solution: this.selectedProblem.solution,
          userSolution,
        }),
      });

      if (res.ok) {
        const feedback = await res.json();
        const idx = this.selectedIndex;
        this.problems[idx].feedback = feedback;
        if (feedback.isCorrect) {
          this.problems[idx].state = "solved";
          await localDb.updateProblemState(this.problems[idx].id, "solved");
        }
      }
    } catch (e) {
      console.error("Failed to check answer:", e);
    } finally {
      this.isChecking = false;
    }
  }

  resetFeedback() {
    if (this.selectedIndex === -1) return;
    this.problems[this.selectedIndex].feedback = undefined;
  }

  clearProblems() {
    this.problems = [];
    this.selectedId = null;
  }
}

export const problemStore = new ProblemStore();
