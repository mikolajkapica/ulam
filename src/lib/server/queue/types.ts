export type ExtractJob = {
  type: "extract";
  messageId: string;
  sheetId: string;
  fileData: string;
  mimeType: string;
  fileName?: string;
};

export type SolveJob = {
  type: "solve";
  messageId: string;
  problemId: string;
  statement: string;
};

export type QueueJob = ExtractJob | SolveJob;

export type ExtractJobInput = Omit<ExtractJob, "messageId">;
export type SolveJobInput = Omit<SolveJob, "messageId">;
export type QueueJobInput = ExtractJobInput | SolveJobInput;
