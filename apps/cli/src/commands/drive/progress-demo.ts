import type { Command } from "commander";
import { makeProgress } from "../../lib/progress";

export const registerProgressDemoCommand = (parent: Command) => {
  parent
    .command("progress-demo")
    .description("Show the progress output of drive commands on fake files (touches nothing)")
    .option("--total <count>", "Number of fake files", "30")
    .option("--delay <ms>", "Time spent per fake file", "100")
    .action(async (options: { total: string; delay: string }) => {
      const total = Number(options.total);
      const delay = Number(options.delay);
      const progress = makeProgress("progress-demo");

      progress.update(0, total);
      for (let done = 1; done <= total; done++) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        if (done % 10 === 0) progress.log(`Skipped fake-${done} (clip.mov): Error: simulated`);
        progress.update(done, total);
      }
    });
};
