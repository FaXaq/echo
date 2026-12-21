import { describe, expect, it } from "vitest";
import { foldText, parseSearchDate } from "./search-text";

const now = new Date(2026, 11, 21, 15);

describe("foldText", () => {
  it("ignores case, accents and surrounding spaces", () => {
    expect(foldText("  Été NOËL ")).toBe("ete noel");
  });
});

describe("parseSearchDate", () => {
  it.each([
    ["aujourd'hui", [2026, 12, 21], [2026, 12, 22]],
    ["aujourd’hui", [2026, 12, 21], [2026, 12, 22]],
    ["today", [2026, 12, 21], [2026, 12, 22]],
    ["demain", [2026, 12, 22], [2026, 12, 23]],
    ["Tomorrow", [2026, 12, 22], [2026, 12, 23]],
    ["hier", [2026, 12, 20], [2026, 12, 21]],
    ["yesterday", [2026, 12, 20], [2026, 12, 21]],
    ["12 mars", [2027, 3, 12], [2027, 3, 13]],
    ["1er mars", [2027, 3, 1], [2027, 3, 2]],
    ["march 12", [2027, 3, 12], [2027, 3, 13]],
    ["12/03", [2027, 3, 12], [2027, 3, 13]],
    ["12 novembre", [2026, 11, 12], [2026, 11, 13]],
    ["12 mars 2025", [2025, 3, 12], [2025, 3, 13]],
    ["march 12 2025", [2025, 3, 12], [2025, 3, 13]],
    ["12/03/2025", [2025, 3, 12], [2025, 3, 13]],
    ["2025-03-12", [2025, 3, 12], [2025, 3, 13]],
    ["mars", [2027, 3, 1], [2027, 4, 1]],
    ["décembre", [2026, 12, 1], [2027, 1, 1]],
    ["DECEMBRE", [2026, 12, 1], [2027, 1, 1]],
    ["mars 2025", [2025, 3, 1], [2025, 4, 1]],
    ["03/2025", [2025, 3, 1], [2025, 4, 1]],
    ["3/2025", [2025, 3, 1], [2025, 4, 1]],
    ["29/02", [2028, 2, 29], [2028, 3, 1]],
  ])("reads %s", (text, [fromYear, fromMonth, fromDay], [toYear, toMonth, toDay]) => {
    expect(parseSearchDate(text, now)).toEqual({
      from: new Date(fromYear, fromMonth - 1, fromDay),
      to: new Date(toYear, toMonth - 1, toDay),
    });
  });

  it.each(["31/02", "12", "12/13", "13/2025", "00/2025", "mars attack", ""])(
    "ignores %j",
    (text) => {
      expect(parseSearchDate(text, now)).toBeNull();
    },
  );
});
