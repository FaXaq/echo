import type { KyselyDB } from "@echo/db";
import type { JobRun } from "../domain/index.js";

/** Unscoped by design: job runs are system-level and only reachable from the CLI. */
export type FindJobRunsQueryPort = (
  db: KyselyDB,
  input: { jobName?: string; limit: number },
) => Promise<JobRun[]>;

export type FindJobRunsQueryPortFactory = () => FindJobRunsQueryPort;
