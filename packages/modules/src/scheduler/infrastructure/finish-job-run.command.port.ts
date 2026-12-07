import type { KyselyDB } from "@echo/db";
import type { JobResult } from "../domain/index.js";

/** Unscoped by design: job runs are system-level and only reachable from the CLI. */
export type FinishJobRunCommandPort = (
  db: KyselyDB,
  input: {
    id: string;
    status: "ok" | "failed";
    finishedAt: Date;
    result?: JobResult;
    error?: string;
  },
) => Promise<void>;

export type FinishJobRunCommandPortFactory = () => FinishJobRunCommandPort;
