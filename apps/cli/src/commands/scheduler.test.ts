import type { JobRun } from "@echo/modules/scheduler/domain";
import { describe, expect, it, vi } from "vitest";
import { jobs, nextRun, toStatusRow } from "./scheduler";

vi.mock("./drive/cleanup-pending-uploads", () => ({ runCleanupPendingUploads: vi.fn() }));
// The real adapter parses env vars, which CI doesn't set for unit tests.
vi.mock("../adapters/db", () => ({ db: {} }));

const job = { name: "cleanup", pattern: "0 3 * * *", run: async () => {} };
const now = new Date("2026-12-02T10:00:00Z");
const makeRun = (overrides: Partial<JobRun>): JobRun => ({
  id: "run-1",
  jobName: "cleanup",
  status: "ok",
  startedAt: new Date("2026-12-02T03:00:00Z"),
  finishedAt: new Date("2026-12-02T03:00:42Z"),
  result: { deleted: 2 },
  error: null,
  ...overrides,
});

describe("scheduler", () => {
  it("runs the pending uploads cleanup daily at 03:00 UTC", () => {
    const cleanup = jobs.find((j) => j.name === "cleanup-pending-uploads");

    expect(cleanup && nextRun(cleanup, now)?.toISOString()).toBe("2026-12-03T03:00:00.000Z");
  });

  it("summarises the last run", () => {
    expect(toStatusRow(job, makeRun({}), null, now)).toMatchObject({
      status: "ok",
      duration: 42_000,
      result: '{"deleted":2}',
    });
  });

  it("shows planned when the job never ran", () => {
    expect(toStatusRow(job, undefined, null, now).status).toBe("planned");
  });

  it("flags a run stuck in running as stale", () => {
    const run = makeRun({ status: "running", finishedAt: null });

    expect(toStatusRow(job, run, null, now).status).toBe("stale");
  });
});
