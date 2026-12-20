import type { FolderFile } from "@/services/resources/drive";

export function makeFolderFile(overrides: Partial<FolderFile> = {}): FolderFile {
  return {
    id: "f1",
    organizationId: "org-1",
    uploadedBy: "user-1",
    uploadedByName: "Jane",
    kind: "audio",
    mimeType: "audio/mpeg",
    sizeBytes: 10,
    durationSeconds: null,
    width: null,
    height: null,
    hasThumbnail: false,
    thumbnailUrl: null,
    filename: "demo.mp3",
    originalFilename: "demo.mp3",
    s3Key: "songs/song-1/demo.mp3",
    status: "uploaded",
    createdAt: null,
    updatedAt: null,
    downloadUrl: "https://example.com/demo.mp3",
    previewUrl: null,
    ...overrides,
  };
}
