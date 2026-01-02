import type { CheckRequest } from "../routes/api/check/schema";
import type { SolveRequest } from "../routes/api/solve/schema";

export interface ExtractResponse {
  problems: { id: string; statement: string }[];
}

export interface SolveResponse {
  solution: string;
  hintSteps: string[];
}

export interface CheckResponse {
  isCorrect: boolean;
  verdict: string;
  details: string;
}

export const api = {
  async extractProblems(file: File): Promise<ExtractResponse> {
    const data = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });

    const res = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        file: { data, mimeType: file.type, name: file.name },
      }),
    });

    if (!res.ok) throw new Error("Failed to extract problems");
    return res.json();
  },

  async solveProblem(body: SolveRequest): Promise<SolveResponse> {
    const res = await fetch("/api/solve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) throw new Error("Solve request failed");
    return res.json();
  },

  async checkAnswer(body: CheckRequest): Promise<CheckResponse> {
    const res = await fetch("/api/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) throw new Error("Failed to check answer");
    return res.json();
  },
};
