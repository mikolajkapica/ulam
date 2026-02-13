export type ExtractJob = {
  type: "extract";
  messageId: string;
  sheetId: string;
  fileData: string;
  mimeType: string;
  fileName?: string;
  retryCount?: number;
};

export type SolveJob = {
  type: "solve";
  messageId: string;
  problemId: string;
  statement: string;
  retryCount?: number;
};

export type QueueJob = ExtractJob | SolveJob;

export const MAX_RETRY_COUNT = 3;

export type ExtractJobInput = Omit<ExtractJob, "messageId">;
export type SolveJobInput = Omit<SolveJob, "messageId">;
export type QueueJobInput = ExtractJobInput | SolveJobInput;
