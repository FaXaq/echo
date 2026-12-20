import { z } from "zod";
import type { FileRecord } from "@echo/modules/drive/domain";

export const songTypeSchema = z.enum(["original", "cover"]);
export type SongType = z.infer<typeof songTypeSchema>;

export const songFileRoleSchema = z.enum(["demo", "final"]);
export type SongFileRole = z.infer<typeof songFileRoleSchema>;

export type SongFileRecord = FileRecord & {
  role: SongFileRole;
  version: number | null;
  linkedAt: Date;
  linkedBy: string | null;
};

export const SONGS_FOLDER_NAME = "Songs";

export type Song = {
  id: string;
  folderId: string;
  title: string;
  artist: string | null;
  bpm: number | null;
  key: string | null;
  lyrics: string | null;
  type: SongType | null;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  createdAt: Date;
  createdBy: string | null;
  createdByName: string | null;
  updatedBy: string | null;
  updatedAt: Date | null;
};

export function selectDefaultSongFile(files: SongFileRecord[]): SongFileRecord | null {
  return (
    files.find((file) => file.role === "final") ??
    files.find((file) => file.role === "demo") ??
    null
  );
}
