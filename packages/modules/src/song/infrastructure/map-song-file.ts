import { toFileRecord, type FileRow } from "@echo/modules/drive/infrastructure";
import { songFileRoleSchema, type SongFileRecord } from "../domain/index.js";

export type SongFileRow = FileRow & {
  role: string;
  version: number | null;
  linked_at: Date;
  linked_by: string | null;
};

export function toSongFileRecord(row: SongFileRow): SongFileRecord {
  return {
    ...toFileRecord(row),
    role: songFileRoleSchema.parse(row.role),
    version: row.version,
    linkedAt: row.linked_at,
    linkedBy: row.linked_by,
  };
}
