import { describe, expect, it } from "vitest";
import { uniqueFolderName } from "./index.js";

describe("uniqueFolderName", () => {
  it.each([
    ["Yesterday", [], "Yesterday"],
    ["Yesterday", ["yesterday"], "Yesterday (2)"],
    ["Yesterday", ["Yesterday", "YESTERDAY (2)"], "Yesterday (3)"],
    ["  ", ["Untitled"], "Untitled (2)"],
  ])("names %j next to %j as %j", (name, takenNames, expected) => {
    expect(uniqueFolderName(name, takenNames)).toBe(expected);
  });
});
