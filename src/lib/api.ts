import type { CheckRequest } from "../routes/api/check/schema";
import type { SolveRequest } from "../routes/api/solve/schema";
import type { Problem, Sheet, Collection } from "$lib/db/schema";

export type { Collection };
import type {
  CreateProblemsRequest,
  UpdateProblemRequest,
} from "../routes/api/problems/schema";
import type {
  CreateSheetRequest,
  UpdateSheetRequest,
  DeleteSheetRequest,
} from "../routes/api/sheets/schema";
import type {
  CreateCollectionRequest,
  UpdateCollectionRequest,
  DeleteCollectionRequest,
} from "../routes/api/collections/schema";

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

export type CollectionWithCounts = Collection & {
  sheetCount: number;
  problemCount: number;
};

export type SheetWithCount = Sheet & { problemCount: number };

export { ApiClient };

class ApiClient {
  private async requestJson<T>(url: string, options?: RequestInit): Promise<T> {
    const res = await fetch(url, options);
    if (!res.ok) {
      throw new Error(`Request failed: ${res.statusText}`);
    }
    return res.json();
  }

  private async postJson<T>(url: string, body: unknown): Promise<T> {
    return this.requestJson<T>(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  private async patchJson<T>(url: string, body: unknown): Promise<T> {
    return this.requestJson<T>(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  private async putJson<T>(url: string, body: unknown): Promise<T> {
    return this.requestJson<T>(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  private async deleteJson<T>(url: string, body: unknown): Promise<T> {
    return this.requestJson<T>(url, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  private fileToBase64(file: File): Promise<string> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
  }

  async extractProblems(file: File): Promise<ExtractResponse> {
    const data = await this.fileToBase64(file);
    return this.postJson<ExtractResponse>("/api/extract", {
      file: { data, mimeType: file.type, name: file.name },
    });
  }

  async solveProblem(body: SolveRequest): Promise<SolveResponse> {
    return this.postJson<SolveResponse>("/api/solve", body);
  }

  async checkAnswer(body: CheckRequest): Promise<CheckResponse> {
    return this.postJson<CheckResponse>("/api/check", body);
  }

  // ── Collections ──────────────────────────────────────────

  async getCollections(): Promise<CollectionWithCounts[]> {
    return this.requestJson<CollectionWithCounts[]>("/api/collections");
  }

  async createCollection(collection: CreateCollectionRequest): Promise<void> {
    await this.postJson("/api/collections", collection);
  }

  async updateCollection(collection: UpdateCollectionRequest): Promise<void> {
    await this.putJson("/api/collections", collection);
  }

  async deleteCollection(collection: DeleteCollectionRequest): Promise<void> {
    await this.deleteJson("/api/collections", collection);
  }

  // ── Sheets ───────────────────────────────────────────────

  async getSheets(): Promise<Sheet[]> {
    return this.requestJson<Sheet[]>("/api/sheets");
  }

  async createSheet(sheet: CreateSheetRequest): Promise<void> {
    await this.postJson("/api/sheets", sheet);
  }

  async updateSheet(sheet: UpdateSheetRequest): Promise<void> {
    await this.putJson("/api/sheets", sheet);
  }

  async deleteSheet(sheet: DeleteSheetRequest): Promise<void> {
    await this.deleteJson("/api/sheets", sheet);
  }

  // ── Problems ─────────────────────────────────────────────

  async getProblemsBySheetId(sheetId: string): Promise<Problem[]> {
    const params = new URLSearchParams({ sheetId });
    return this.requestJson<Problem[]>(`/api/problems?${params}`);
  }

  async createProblems(problems: CreateProblemsRequest): Promise<void> {
    await this.postJson("/api/problems", problems);
  }

  async updateProblemUserSolution(
    id: string,
    userSolution: string,
  ): Promise<void> {
    const body: UpdateProblemRequest = { userSolution };
    await this.patchJson(`/api/problems/${id}`, body);
  }

  async updateProblemAgentSolutionAndHints(
    id: string,
    agentSolution: string,
    hintSteps: string,
  ): Promise<void> {
    const body: UpdateProblemRequest = { agentSolution, hintSteps };
    await this.patchJson(`/api/problems/${id}`, body);
  }
}

export const api = new ApiClient();
