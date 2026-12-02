import { makeDbAdapter } from "@echo/db";
import { describe, expect, it } from "vitest";
import type { FinishJobRunCommandPort, StartJobRunCommandPort } from "../infrastructure/index.js";
import { runJob } from "./run-job.js";

const db = makeDbAdapter({
  host: "localhost",
  port: 5432,
  user: "test",
  password: "test",
  name: "test",
}).db;

const makeRecorder = () => {
  const calls: unknown[] = [];
  const startJobRunCommand: StartJobRunCommandPort = async (_db, input) => {
    calls.push({ start: input.jobName });
  };
  const finishJobRunCommand: FinishJobRunCommandPort = async (_db, input) => {
    calls.push({ finish: input.status, result: input.result, error: input.error });
  };
  return { calls, deps: { db, startJobRunCommand, finishJobRunCommand } };
};

describe("runJob", () => {
  it("records a started then succeeded run with its result", async () => {
    const { calls, deps } = makeRecorder();

    const outcome = await runJob(deps, { name: "cleanup", run: async () => ({ deleted: 2 }) });

    expect(outcome).toEqual({ status: "ok", result: { deleted: 2 } });
    expect(calls).toEqual([
      { start: "cleanup" },
      { finish: "ok", result: { deleted: 2 }, error: undefined },
    ]);
  });

  it("records a failed run without rethrowing", async () => {
    const { calls, deps } = makeRecorder();

    const outcome = await runJob(deps, {
      name: "cleanup",
      run: () => Promise.reject(new Error("S3 down")),
    });

    expect(outcome.status).toBe("failed");
    expect(calls[1]).toEqual({ finish: "failed", result: undefined, error: "Error: S3 down" });
  });
});
