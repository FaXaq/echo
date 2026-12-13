import { sql, type Kysely } from "kysely";

const required = [
  ["calendar_event", "created_by"],
  ["file", "uploaded_by"],
  ["song", "created_by"],
  ["playlist", "created_by"],
  ["outreach_card", "created_by"],
  ["song_file", "linked_by"],
  ["event_file", "linked_by"],
] as const;

const optional = [
  ["calendar_event", "updated_by"],
  ["playlist", "updated_by"],
] as const;

async function setOnDelete(
  db: Kysely<unknown>,
  [table, column]: readonly [string, string],
  action: "set null" | "cascade",
) {
  const constraint = `${table}_${column}_fkey`;
  await db.schema.alterTable(table).dropConstraint(constraint).execute();
  await db.schema
    .alterTable(table)
    .addForeignKeyConstraint(constraint, [column], "user", ["id"])
    .onDelete(action)
    .execute();
}

export async function up(db: Kysely<unknown>): Promise<void> {
  for (const [table, column] of required) {
    await sql`ALTER TABLE ${sql.table(table)} ALTER COLUMN ${sql.ref(column)} DROP NOT NULL`.execute(
      db,
    );
  }
  for (const reference of [...required, ...optional]) await setOnDelete(db, reference, "set null");
}

// Fails if content of a deleted user exists: restoring NOT NULL would mean deleting it.
export async function down(db: Kysely<unknown>): Promise<void> {
  for (const [table, column] of required) {
    await sql`ALTER TABLE ${sql.table(table)} ALTER COLUMN ${sql.ref(column)} SET NOT NULL`.execute(
      db,
    );
  }
  for (const reference of [...required, ...optional]) await setOnDelete(db, reference, "cascade");
}
