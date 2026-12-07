import { sql, type Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("event_file")
    .addColumn("event_id", "text", (col) =>
      col.notNull().references("calendar_event.id").onDelete("cascade"),
    )
    .addColumn("file_id", "text", (col) => col.notNull().references("file.id").onDelete("cascade"))
    .addColumn("linked_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("linked_by", "text", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addPrimaryKeyConstraint("event_file_pkey", ["event_id", "file_id"])
    .execute();

  await db.schema
    .createIndex("event_file_file_id_index")
    .on("event_file")
    .column("file_id")
    .execute();

  await sql`
    INSERT INTO "event_file" ("event_id", "file_id", "linked_at", "linked_by")
    SELECT "event_id", "id", COALESCE("created_at", now()), "uploaded_by"
    FROM "file"
    WHERE "event_id" IS NOT NULL
  `.execute(db);

  await db.schema
    .alterTable("file")
    .addColumn("home_event_id", "text", (col) =>
      col.references("calendar_event.id").onDelete("set null"),
    )
    .addColumn("home_song_id", "text", (col) => col.references("song.id").onDelete("set null"))
    .execute();

  await db.schema
    .createIndex("file_home_event_id_index")
    .on("file")
    .column("home_event_id")
    .execute();
  await db.schema
    .createIndex("file_home_song_id_index")
    .on("file")
    .column("home_song_id")
    .execute();

  // A file in a folder lives there and its event or songs become links; any other file lives
  // in the event it was attached to, else in the song it was first attached to, else at root.
  await sql`
    UPDATE "file" SET "home_event_id" = "event_id"
    WHERE "folder_id" IS NULL AND "event_id" IS NOT NULL
  `.execute(db);

  await sql`
    UPDATE "file" f SET "home_song_id" = (
      SELECT sf."song_id" FROM "song_file" sf
      WHERE sf."file_id" = f."id"
      ORDER BY sf."linked_at", sf."song_id" LIMIT 1
    )
    WHERE f."folder_id" IS NULL AND f."event_id" IS NULL
  `.execute(db);

  await db.schema
    .alterTable("file")
    .addCheckConstraint(
      "file_single_home",
      sql`num_nonnulls("folder_id", "home_event_id", "home_song_id") <= 1`,
    )
    .execute();

  await db.schema.alterTable("file").dropColumn("event_id").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("file")
    .addColumn("event_id", "text", (col) =>
      col.references("calendar_event.id").onDelete("set null"),
    )
    .execute();

  await sql`
    UPDATE "file" f SET "event_id" = COALESCE(
      f."home_event_id",
      (SELECT min(ef."event_id") FROM "event_file" ef WHERE ef."file_id" = f."id")
    )
  `.execute(db);

  await db.schema.alterTable("file").dropConstraint("file_single_home").execute();
  await db.schema
    .alterTable("file")
    .dropColumn("home_event_id")
    .dropColumn("home_song_id")
    .execute();
  await db.schema.dropTable("event_file").execute();
}
