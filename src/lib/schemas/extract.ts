import type { Problem, Sheet, Collection } from "$lib/db/schema";

export type ExtractResponse = {
  problems: {
    id: string;
    statement: string;
  }[];
};

export type { Collection, Problem, Sheet };
