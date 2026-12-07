import type { KyselyDB } from "@echo/db";
import type { JobResult } from "../domain/index.js";
import type { FinishJobRunCommandPort, StartJobRunCommandPort } from "../infrastructure/index.js";

// Records every run in job_run so `echo scheduler status` survives container redeploys.
// A job failure is recorded, not rethrown, so the scheduler keeps running.
export async function runJob(
  deps: {
    db: KyselyDB;
    startJobRunCommand: StartJobRunCommandPort;
    finishJobRunCommand: FinishJobRunCommandPort;
    now?: () => Date;
  },
  job: { name: string; run: () => Promise<JobResult | void> },
): Promise<{ status: "ok"; result?: JobResult } | { status: "failed"; error: unknown }> {
  const now = deps.now ?? (() => new Date());
  const id = crypto.randomUUID();
  await deps.startJobRunCommand(deps.db, { id, jobName: job.name, startedAt: now() });

  try {
    const result = (await job.run()) ?? undefined;
    await deps.finishJobRunCommand(deps.db, { id, status: "ok", finishedAt: now(), result });
    return { status: "ok", result };
  } catch (error) {
    await deps.finishJobRunCommand(deps.db, {
      id,
      status: "failed",
      finishedAt: now(),
      error: String(error),
    });
    return { status: "failed", error };
  }
}
