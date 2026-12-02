import type { Command } from "commander";
import { Cron } from "croner";
import { runJob } from "@echo/modules/scheduler/app";
import type { JobResult, JobRun, JobRunStatus } from "@echo/modules/scheduler/domain";
import {
  findJobRunsQueryFactory,
  finishJobRunCommandFactory,
  startJobRunCommandFactory,
} from "@echo/modules/scheduler/infrastructure";
import { db } from "../adapters/db";
import { printOutput } from "../lib/formatters";
import { runCleanupPendingUploads } from "./drive/cleanup-pending-uploads";

const TIMEZONE = "UTC";

type Job = { name: string; pattern: string; run: () => Promise<JobResult | void> };
type Format = "json" | "table" | "csv";

export const jobs: Job[] = [
  {
    name: "cleanup-pending-uploads",
    pattern: "0 3 * * *",
    run: () => runCleanupPendingUploads(24),
  },
];

const findJobRunsQuery = findJobRunsQueryFactory();
const runDeps = {
  db,
  startJobRunCommand: startJobRunCommandFactory(),
  finishJobRunCommand: finishJobRunCommandFactory(),
};

export const nextRun = (job: Job, from?: Date) =>
  new Cron(job.pattern, { timezone: TIMEZONE }).nextRun(from);

// A run still "running" after this long most likely died with its container.
const STALE_AFTER_MS = 6 * 60 * 60 * 1000;

const toDisplayStatus = (
  run: JobRun | undefined,
  now: Date,
): JobRunStatus | "planned" | "stale" => {
  if (!run) return "planned";
  if (run.status === "running" && now.getTime() - run.startedAt.getTime() > STALE_AFTER_MS) {
    return "stale";
  }
  return run.status;
};

// Every key is always present: formatTable takes its columns from the first row.
export const toStatusRow = (
  job: Job,
  run: JobRun | undefined,
  next: Date | null,
  now = new Date(),
) => ({
  name: job.name,
  schedule: job.pattern,
  status: toDisplayStatus(run, now),
  lastRun: run?.startedAt.toISOString() ?? "",
  durationS: run?.finishedAt
    ? Math.round((run.finishedAt.getTime() - run.startedAt.getTime()) / 1000)
    : "",
  result: run?.result ? JSON.stringify(run.result) : "",
  error: run?.error?.slice(0, 60) ?? "",
  nextRun: next?.toISOString() ?? "",
});

export const registerSchedulerCommands = (program: Command) => {
  const scheduler = program.command("scheduler").description("Recurring maintenance jobs");

  scheduler
    .command("start")
    .description("Run recurring maintenance jobs until stopped")
    .action(async () => {
      const crons = jobs.map(
        (job) =>
          new Cron(job.pattern, { name: job.name, timezone: TIMEZONE, protect: true }, async () => {
            const outcome = await runJob(runDeps, job);
            if (outcome.status === "failed") console.error(`${job.name} failed:`, outcome.error);
          }),
      );
      console.log(
        `Scheduler started: ${jobs.map((job) => `${job.name} (${job.pattern})`).join(", ")}`,
      );

      // Keeps main.ts from closing the db pool until the container is stopped.
      await new Promise<void>((resolve) => {
        for (const signal of ["SIGTERM", "SIGINT"]) {
          process.once(signal, () => {
            for (const cron of crons) cron.stop();
            resolve();
          });
        }
      });
    });

  scheduler
    .command("status")
    .description("Show each job's schedule, next run and last run")
    .option("--format <format>", "Output format: table, json or csv", "table")
    .action(async (options: { format: Format }) => {
      const rows = await Promise.all(
        jobs.map(async (job) => {
          const [last] = await findJobRunsQuery(db, { jobName: job.name, limit: 1 });
          return toStatusRow(job, last, nextRun(job));
        }),
      );
      printOutput(rows, options.format);
    });

  scheduler
    .command("runs")
    .description("Show recent job runs, newest first")
    .option("--job <name>", "Only runs of this job")
    .option("--limit <n>", "Number of runs to show", "20")
    .option("--format <format>", "Output format: table, json or csv", "table")
    .action(async (options: { job?: string; limit: string; format: Format }) => {
      const runs = await findJobRunsQuery(db, {
        jobName: options.job,
        limit: Number(options.limit),
      });
      printOutput(
        runs.map((run) => ({
          job: run.jobName,
          status: run.status,
          startedAt: run.startedAt.toISOString(),
          finishedAt: run.finishedAt?.toISOString() ?? "",
          result: run.result ? JSON.stringify(run.result) : "",
          error: run.error?.slice(0, 60) ?? "",
        })),
        options.format,
      );
    });
};
