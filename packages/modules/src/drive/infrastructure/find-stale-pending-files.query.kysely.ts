import type { FindStalePendingFilesQueryPortFactory } from "./find-stale-pending-files.query.port.js";
import { toFileRecord } from "./map-file.js";

export const findStalePendingFilesQueryFactory: FindStalePendingFilesQueryPortFactory =
  () => async (db, input) => {
    const rows = await db
      .selectFrom("file")
      .innerJoin("user", "file.uploaded_by", "user.id")
      .selectAll("file")
      .select("user.name as uploaded_by_name")
      .where("file.status", "=", "pending")
      .where("file.created_at", "<", input.createdBefore)
      .execute();

    return rows.map((row) => toFileRecord({ ...row, uploaded_by_name: row.uploaded_by_name }));
  };
