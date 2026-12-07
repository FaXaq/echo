import type { Selectable } from "kysely";
import type {
  FileKind,
  FileRecord,
  FileStatus,
  Place,
  Role,
  SongFileRecord,
} from "../domain/index.js";
import type { DB } from "@echo/db";

export type FileRow = Selectable<DB["file"]> & {
  uploaded_by_name: string | null;
};

export type SongFileRow = FileRow & {
  role: string | null;
  version: number | null;
  linked_at: Date;
  linked_by: string;
};

function toFileKind(value: string): FileKind {
  if (value === "audio" || value === "video" || value === "image" || value === "document") {
    return value;
  }
  throw new Error(`Unknown file kind: ${value}`);
}

function toFileStatus(value: string): FileStatus {
  if (value === "pending" || value === "uploaded") return value;
  throw new Error(`Unknown file status: ${value}`);
}

function toRole(value: string | null): Role | null {
  if (value === null || value === "demo" || value === "final") return value;
  throw new Error(`Unknown role: ${value}`);
}

function toHome(row: FileRow): Place {
  if (row.folder_id !== null) return { kind: "folder", id: row.folder_id };
  if (row.home_event_id !== null) return { kind: "event", id: row.home_event_id };
  if (row.home_song_id !== null) return { kind: "song", id: row.home_song_id };
  return { kind: "root" };
}

export function toFileRecord(row: FileRow): FileRecord {
  return {
    id: row.id,
    organizationId: row.organization_id,
    uploadedBy: row.uploaded_by,
    uploadedByName: row.uploaded_by_name ?? row.uploaded_by,
    kind: toFileKind(row.kind),
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes),
    durationSeconds: row.duration_seconds,
    width: row.width,
    height: row.height,
    hasThumbnail: row.has_thumbnail,
    filename: row.filename,
    originalFilename: row.original_filename,
    s3Key: row.s3_key,
    status: toFileStatus(row.status),
    home: toHome(row),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toSongFileRecord(row: SongFileRow): SongFileRecord {
  return {
    ...toFileRecord(row),
    role: toRole(row.role),
    version: row.version,
    linkedAt: row.linked_at,
    linkedBy: row.linked_by,
  };
}

export function toDeletedFile(row: { id: string; s3_key: string; mime_type: string }) {
  return { id: row.id, s3Key: row.s3_key, mimeType: row.mime_type };
}
