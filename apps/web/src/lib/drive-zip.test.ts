import { describe, expect, it } from "vitest";
import { DRIVE_BULK_DOWNLOAD_MAX_FILES } from "@echo/modules/drive/domain";
import { buildDriveZipFilename, isWithinBulkDownloadLimit } from "./drive-zip";

describe("isWithinBulkDownloadLimit", () => {
  it("rejects an empty selection", () => {
    expect(isWithinBulkDownloadLimit([])).toBe(false);
  });

  it("accepts a selection under the limit", () => {
    expect(isWithinBulkDownloadLimit([{ sizeBytes: 1024 }, { sizeBytes: 2048 }])).toBe(true);
  });

  it("rejects a selection over the file count limit", () => {
    const files = Array.from({ length: DRIVE_BULK_DOWNLOAD_MAX_FILES + 1 }, () => ({
      sizeBytes: 1,
    }));
    expect(isWithinBulkDownloadLimit(files)).toBe(false);
  });
});

describe("buildDriveZipFilename", () => {
  const date = new Date("2026-08-17T10:00:00Z");

  it("uses the folder name when inside a folder", () => {
    expect(
      buildDriveZipFilename({ folderName: "Demos", organizationName: "The Beatles", date }),
    ).toBe("Demos-2026-08-17.zip");
  });

  it("falls back to the organization name at Drive root", () => {
    expect(buildDriveZipFilename({ folderName: null, organizationName: "The Beatles", date })).toBe(
      "The Beatles-drive-2026-08-17.zip",
    );
  });
});
