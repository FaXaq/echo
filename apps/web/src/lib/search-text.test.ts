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
    ["fr", "aujourd'hui", [2026, 12, 21], [2026, 12, 22]],
    ["fr", "demain", [2026, 12, 22], [2026, 12, 23]],
    ["fr", "12 mars", [2027, 3, 12], [2027, 3, 13]],
    ["fr", "12 novembre", [2026, 11, 12], [2026, 11, 13]],
    ["fr", "12 mars 2025", [2025, 3, 12], [2025, 3, 13]],
    ["fr", "12/03", [2027, 3, 12], [2027, 3, 13]],
    ["fr", "2025-03-12", [2025, 3, 12], [2025, 3, 13]],
    ["fr", "dans 3 jours", [2026, 12, 24], [2026, 12, 25]],
    ["fr", "12 au 15 mars", [2027, 3, 12], [2027, 3, 16]],
    ["fr", "le mois prochain", [2027, 1, 1], [2027, 2, 1]],
    ["fr", "l'année prochaine", [2027, 1, 1], [2028, 1, 1]],
    ["fr", "mois prochain", [2027, 1, 1], [2027, 2, 1]],
    ["fr", "mois dernier", [2026, 11, 1], [2026, 12, 1]],
    ["fr", "année prochaine", [2027, 1, 1], [2028, 1, 1]],
    ["fr", "annee derniere", [2025, 1, 1], [2026, 1, 1]],
    ["fr", "cette semaine", [2026, 12, 21], [2026, 12, 28]],
    ["fr", "ce mois", [2026, 12, 1], [2027, 1, 1]],
    ["fr", "ce mois-ci", [2026, 12, 1], [2027, 1, 1]],
    ["fr", "cette année", [2026, 1, 1], [2027, 1, 1]],
    ["fr", "semaine prochaine", [2026, 12, 28], [2027, 1, 4]],
    ["fr", "la semaine dernière", [2026, 12, 14], [2026, 12, 21]],
    ["fr", "janvier 2027", [2027, 1, 1], [2027, 2, 1]],
    ["fr", "mars", [2027, 3, 1], [2027, 4, 1]],
    ["fr", "juin", [2027, 6, 1], [2027, 7, 1]],
    ["fr", "novembre", [2026, 11, 1], [2026, 12, 1]],
    ["fr", "DECEMBRE", [2026, 12, 1], [2027, 1, 1]],
    ["fr", "février 2025", [2025, 2, 1], [2025, 3, 1]],
    ["en", "tomorrow", [2026, 12, 22], [2026, 12, 23]],
    ["en", "last friday", [2026, 12, 18], [2026, 12, 19]],
    ["en", "next week", [2026, 12, 28], [2027, 1, 4]],
    ["en", "this week", [2026, 12, 21], [2026, 12, 28]],
    ["en", "this weekend", [2026, 12, 26], [2026, 12, 27]],
    ["en", "march 12", [2027, 3, 12], [2027, 3, 13]],
    ["en", "12/03", [2026, 12, 3], [2026, 12, 4]],
    ["en", "march", [2027, 3, 1], [2027, 4, 1]],
    ["en", "march 2025", [2025, 3, 1], [2025, 4, 1]],
    ["en", "next year", [2027, 1, 1], [2028, 1, 1]],
  ] as const)(
    "reads %s %s",
    (locale, text, [fromYear, fromMonth, fromDay], [toYear, toMonth, toDay]) => {
      expect(parseSearchDate(text, locale, now)).toEqual({
        from: new Date(fromYear, fromMonth - 1, fromDay),
        to: new Date(toYear, toMonth - 1, toDay),
      });
    },
  );

  it.each([
    ["fr", "31/02"],
    ["fr", "mars attack"],
    ["fr", "tomorrow"],
    ["en", "demain"],
    ["en", ""],
  ] as const)("finds no date in %s %j", (locale, text) => {
    expect(parseSearchDate(text, locale, now)).toBeNull();
  });
});
