export type Collection = {
  id: string;
  name: string;
  slug: string;
  colorHue: number;
  createdAt: number;
};

export type NewCollection = {
  id?: string;
  name: string;
  slug: string;
  colorHue: number;
  createdAt: number;
};

export type Sheet = {
  id: string;
  name: string;
  slug: string;
  collectionId: string | null;
  createdAt: number;
};

export type NewSheet = {
  id?: string;
  name: string;
  slug: string;
  collectionId?: string | null;
  createdAt: number;
};

export type Problem = {
  id: string;
  sheetId: string;
  statement: string;
  state: string;
  userSolution: string | null;
  agentSolution: string | null;
  hintSteps: string | null;
  createdAt: number;
};

export type NewProblem = {
  id?: string;
  sheetId: string;
  statement: string;
  state?: string;
  userSolution?: string | null;
  agentSolution?: string | null;
  hintSteps?: string | null;
  createdAt: number;
};
