import { describe, expect, it } from "vitest";
import { makeProgress } from "./progress";

function makeStream(isTTY: boolean) {
  const chunks: string[] = [];
  return { chunks, stream: { isTTY, write: (chunk: string) => chunks.push(chunk) } };
}

describe("makeProgress", () => {
  it("logs every 10% and the final count when output is piped", () => {
    const { chunks, stream } = makeStream(false);
    const progress = makeProgress("job", stream);

    for (let done = 0; done <= 40; done++) progress.update(done, 40);

    expect(chunks).toEqual([
      "job 0/40 (0%)\n",
      "job 4/40 (10%)\n",
      "job 8/40 (20%)\n",
      "job 12/40 (30%)\n",
      "job 16/40 (40%)\n",
      "job 20/40 (50%)\n",
      "job 24/40 (60%)\n",
      "job 28/40 (70%)\n",
      "job 32/40 (80%)\n",
      "job 36/40 (90%)\n",
      "job 40/40 (100%)\n",
    ]);
  });

  it("redraws one bar line in a terminal and ends it when done", () => {
    const { chunks, stream } = makeStream(true);
    const progress = makeProgress("job", stream);

    progress.update(1, 2);
    progress.log("Skipped x");
    progress.update(2, 2);

    expect(chunks).toEqual([
      "\r\x1b[Kjob [##########----------] 1/2 (50%)",
      "\r\x1b[KSkipped x\n",
      "\r\x1b[Kjob [####################] 2/2 (100%)\n",
    ]);
  });

  it("reports an empty run as complete", () => {
    const { chunks, stream } = makeStream(false);

    makeProgress("job", stream).update(0, 0);

    expect(chunks).toEqual(["job 0/0 (100%)\n"]);
  });
});
