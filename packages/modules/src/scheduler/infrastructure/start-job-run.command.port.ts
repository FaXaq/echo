import type { KyselyDB } from "@echo/db";

/** Unscoped by design: job runs are system-level and only reachable from the CLI. */
export type StartJobRunCommandPort = (
  db: KyselyDB,
  input: { id: string; jobName: string; startedAt: Date },
) => Promise<void>;

export type StartJobRunCommandPortFactory = () => StartJobRunCommandPort;
