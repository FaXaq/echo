export type JobRunStatus = "running" | "ok" | "failed";

export type JobResult = Record<string, string | number | boolean | null>;

export type JobRun = {
  id: string;
  jobName: string;
  status: JobRunStatus;
  startedAt: Date;
  finishedAt: Date | null;
  result: unknown;
  error: string | null;
};
