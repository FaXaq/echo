import { afterEach, describe, expect, it, vi } from "vitest";
import { startScheduler } from "./scheduler";

vi.mock("./drive/cleanup-pending-uploads", () => ({ runCleanupPendingUploads: vi.fn() }));

describe("startScheduler", () => {
  const jobs = startScheduler();
  afterEach(() => jobs.forEach((job) => job.stop()));

  it("runs the pending uploads cleanup daily at 03:00 UTC", () => {
    const [cleanup] = jobs;
    const nextRun = cleanup?.nextRun(new Date("2026-12-02T10:00:00Z"));

    expect(cleanup?.name).toBe("cleanup-pending-uploads");
    expect(nextRun?.toISOString()).toBe("2026-12-03T03:00:00.000Z");
  });
});
