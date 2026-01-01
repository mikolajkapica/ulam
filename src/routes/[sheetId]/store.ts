import type { Problem } from "@/local-db";

export const store = $state({
  selectedProblem: null as Problem | null,
});
