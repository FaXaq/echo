import type { JobRunStatus } from "../domain/index.js";
import type { FindJobRunsQueryPortFactory } from "./find-job-runs.query.port.js";

function toJobRunStatus(value: string): JobRunStatus {
  if (value === "running" || value === "ok" || value === "failed") return value;
  throw new Error(`Unknown job run status: ${value}`);
}

export const findJobRunsQueryFactory: FindJobRunsQueryPortFactory = () => async (db, input) => {
  let query = db.selectFrom("job_run").selectAll().orderBy("started_at", "desc").limit(input.limit);
  if (input.jobName) query = query.where("job_name", "=", input.jobName);

  const rows = await query.execute();
  return rows.map((row) => ({
    id: row.id,
    jobName: row.job_name,
    status: toJobRunStatus(row.status),
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    result: row.result,
    error: row.error,
  }));
};
