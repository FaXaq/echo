import { describe, expect, it } from "vitest";
import { folderDisplayName, folderDisplayPath } from "./drive-folder-name";

const t = () => "translated";

describe("folderDisplayName", () => {
  it("translates only a managed folder at the root", () => {
    const songs = { name: "Songs", managed: true, parentFolderId: null };
    expect(folderDisplayName(t, songs)).toBe("translated");
    expect(folderDisplayName(t, { ...songs, managed: false })).toBe("Songs");
    expect(folderDisplayName(t, { ...songs, parentFolderId: "folder-1" })).toBe("Songs");
  });
});

describe("folderDisplayPath", () => {
  it("translates only the first segment under a managed root", () => {
    const path = ["Events", "Songs"];
    expect(folderDisplayPath(t, { path, rootManaged: true })).toEqual(["translated", "Songs"]);
    expect(folderDisplayPath(t, { path, rootManaged: false })).toEqual(path);
    expect(folderDisplayPath(t, { path: [], rootManaged: false })).toEqual([]);
  });
});
