import type { Command } from "commander";
import { Cron } from "croner";
import { runCleanupPendingUploads } from "./drive/cleanup-pending-uploads";

export const startScheduler = () => [
  new Cron(
    "0 3 * * *",
    {
      name: "cleanup-pending-uploads",
      timezone: "UTC",
      protect: true,
      catch: (error) => console.error("cleanup-pending-uploads failed:", error),
    },
    () => runCleanupPendingUploads(24),
  ),
];

export const registerSchedulerCommand = (program: Command) => {
  program
    .command("scheduler")
    .description("Run recurring maintenance jobs until stopped")
    .action(async () => {
      const jobs = startScheduler();
      console.log(`Scheduler started: ${jobs.map((job) => job.getPattern()).join(", ")}`);

      // Keeps main.ts from closing the db pool until the container is stopped.
      await new Promise<void>((resolve) => {
        for (const signal of ["SIGTERM", "SIGINT"]) {
          process.once(signal, () => {
            for (const job of jobs) job.stop();
            resolve();
          });
        }
      });
    });
};
