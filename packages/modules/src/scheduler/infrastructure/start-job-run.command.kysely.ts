import type { StartJobRunCommandPortFactory } from "./start-job-run.command.port.js";

export const startJobRunCommandFactory: StartJobRunCommandPortFactory = () => async (db, input) => {
  await db
    .insertInto("job_run")
    .values({
      id: input.id,
      job_name: input.jobName,
      status: "running",
      started_at: input.startedAt,
    })
    .execute();
};
