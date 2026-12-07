import type { FinishJobRunCommandPortFactory } from "./finish-job-run.command.port.js";

export const finishJobRunCommandFactory: FinishJobRunCommandPortFactory =
  () => async (db, input) => {
    await db
      .updateTable("job_run")
      .set({
        status: input.status,
        finished_at: input.finishedAt,
        result: input.result ?? null,
        error: input.error ?? null,
      })
      .where("id", "=", input.id)
      .execute();
  };
