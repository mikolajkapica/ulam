import type { Problem, Sheet, Collection } from "$lib/db/schema";

export type CheckResponse = {
  verdict: "correct" | "incorrect" | "partially_correct";
  details: string;
  confidence: "high" | "medium" | "low";
  isCorrect: boolean;
};

export type SolveResponse = {
  solution: string;
  hintSteps: string[];
};

export type ExtractResponse = {
  problems: {
    id: string;
    statement: string;
  }[];
};

export type { Collection, Problem, Sheet };

export type CollectionWithCounts = Collection & {
  sheetCount: number;
  problemCount: number;
};

export type SheetWithCount = Sheet & { problemCount: number };

export type WithoutChild<T> = T extends { child?: unknown }
  ? Omit<T, "child">
  : T;
export type WithoutChildren<T> = T extends { children?: unknown }
  ? Omit<T, "children">
  : T;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & {
  ref?: U | null;
};
