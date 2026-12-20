import { randomUUID } from "node:crypto";
import { sql, type Kysely } from "kysely";

type FolderRow = {
  id: string;
  organization_id: string;
  parent_folder_id: string | null;
  name: string;
  managed: boolean;
};

type MigrationDb = {
  organization: { id: string };
  folder: FolderRow;
  song: { id: string; folder_id: string | null };
  calendar_event: { id: string; folder_id: string | null };
};

type Owner = { id: string; organization_id: string; name: string };

function uniqueName(name: string, taken: Set<string>) {
  const base = name.trim() || "Untitled";
  let candidate = base;
  for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${base} (${n})`;
  taken.add(candidate.toLowerCase());
  return candidate;
}

async function createOwnerFolders(
  db: Kysely<MigrationDb>,
  table: "song" | "calendar_event",
  rootName: string,
  owners: Owner[],
) {
  const organizations = await db.selectFrom("organization").select("id").execute();

  for (const { id: organizationId } of organizations) {
    const existingRoot = await db
      .selectFrom("folder")
      .select("id")
      .where("organization_id", "=", organizationId)
      .where("parent_folder_id", "is", null)
      .where(sql`lower(name)`, "=", rootName.toLowerCase())
      .orderBy(sql`created_at`)
      .orderBy("id")
      .executeTakeFirst();
    const rootId = existingRoot?.id ?? randomUUID();

    if (existingRoot) {
      await db.updateTable("folder").set({ managed: true }).where("id", "=", rootId).execute();
    } else {
      await db
        .insertInto("folder")
        .values({
          id: rootId,
          organization_id: organizationId,
          parent_folder_id: null,
          name: rootName,
          managed: true,
        })
        .execute();
    }

    const siblings = await db
      .selectFrom("folder")
      .select("name")
      .where("parent_folder_id", "=", rootId)
      .execute();
    const taken = new Set(siblings.map((sibling) => sibling.name.toLowerCase()));

    for (const owner of owners.filter((o) => o.organization_id === organizationId)) {
      const id = randomUUID();
      await db
        .insertInto("folder")
        .values({
          id,
          organization_id: organizationId,
          parent_folder_id: rootId,
          name: uniqueName(owner.name, taken),
          managed: true,
        })
        .execute();
      await db.updateTable(table).set({ folder_id: id }).where("id", "=", owner.id).execute();
    }
  }
}

async function createFolderTables(db: Kysely<MigrationDb>) {
  await db.schema
    .createTable("folder_file")
    .addColumn("folder_id", "text", (col) =>
      col.notNull().references("folder.id").onDelete("cascade"),
    )
    .addColumn("file_id", "text", (col) => col.notNull().references("file.id").onDelete("cascade"))
    .addPrimaryKeyConstraint("folder_file_pkey", ["folder_id", "file_id"])
    .execute();
  await db.schema
    .createIndex("folder_file_file_id_index")
    .on("folder_file")
    .column("file_id")
    .execute();
  await db.schema
    .alterTable("folder")
    .addColumn("managed", "boolean", (col) => col.notNull().defaultTo(false))
    .execute();
}

async function giveOwnersFolders(db: Kysely<MigrationDb>) {
  await db.schema.alterTable("song").addColumn("folder_id", "text").execute();
  await db.schema.alterTable("calendar_event").addColumn("folder_id", "text").execute();

  // Events never stored a timezone, so existing folders are dated in the timezone of the app's users.
  const events = await sql<Owner>`
    select id, organization_id,
      to_char(start_date at time zone 'Europe/Paris', 'YYYY-MM-DD') || ' · ' ||
        coalesce(nullif(trim(title), ''), 'Untitled') as name
    from calendar_event order by created_at, id
  `.execute(db);
  const songs = await sql<Owner>`
    select id, organization_id, title as name from song order by created_at, id
  `.execute(db);
  await createOwnerFolders(db, "calendar_event", "Events", events.rows);
  await createOwnerFolders(db, "song", "Songs", songs.rows);

  for (const table of ["song", "calendar_event"]) {
    await db.schema
      .alterTable(table)
      .alterColumn("folder_id", (col) => col.setNotNull())
      .execute();
    await db.schema
      .alterTable(table)
      .addUniqueConstraint(`${table}_folder_id_key`, ["folder_id"])
      .execute();
    await db.schema
      .alterTable(table)
      .addForeignKeyConstraint(`${table}_folder_id_fkey`, ["folder_id"], "folder", ["id"])
      .onDelete("restrict")
      .execute();
  }
}

async function moveFilesIntoFolders(db: Kysely<MigrationDb>) {
  await sql`
    insert into folder_file (folder_id, file_id)
    select folder_id, id from file where folder_id is not null
    union
    select calendar_event.folder_id, file.id
    from file join calendar_event on calendar_event.id = file.event_id
    union
    select song.folder_id, song_file.file_id
    from song_file join song on song.id = song_file.song_id
  `.execute(db);

  await db.schema.alterTable("file").dropColumn("event_id").dropColumn("folder_id").execute();
}

// A tag is tied to its file being in the song's folder, so it goes away when the file leaves.
async function turnSongFilesIntoTags(db: Kysely<MigrationDb>) {
  await sql`delete from song_file where role is null`.execute(db);
  await db.schema.alterTable("song_file").addColumn("folder_id", "text").execute();
  await sql`
    update song_file set folder_id = song.folder_id from song where song.id = song_file.song_id
  `.execute(db);
  await db.schema
    .alterTable("song_file")
    .alterColumn("folder_id", (col) => col.setNotNull())
    .execute();
  await db.schema
    .alterTable("song_file")
    .alterColumn("role", (col) => col.setNotNull())
    .execute();
  await db.schema.alterTable("song_file").dropConstraint("song_file_song_id_fkey").execute();
  await db.schema.alterTable("song_file").dropConstraint("song_file_file_id_fkey").execute();
  await db.schema
    .alterTable("song")
    .addUniqueConstraint("song_id_folder_id_key", ["id", "folder_id"])
    .execute();
  await db.schema
    .alterTable("song_file")
    .addForeignKeyConstraint("song_file_song_id_folder_id_fkey", ["song_id", "folder_id"], "song", [
      "id",
      "folder_id",
    ])
    .onDelete("cascade")
    .execute();
  await db.schema
    .alterTable("song_file")
    .addForeignKeyConstraint(
      "song_file_folder_id_file_id_fkey",
      ["folder_id", "file_id"],
      "folder_file",
      ["folder_id", "file_id"],
    )
    .onDelete("cascade")
    .execute();
}

export async function up(db: Kysely<MigrationDb>): Promise<void> {
  await createFolderTables(db);
  await giveOwnersFolders(db);
  await moveFilesIntoFolders(db);
  await turnSongFilesIntoTags(db);
}

async function restoreFileColumns(db: Kysely<MigrationDb>) {
  await db.schema
    .alterTable("file")
    .addColumn("folder_id", "text", (col) => col.references("folder.id").onDelete("set null"))
    .addColumn("event_id", "text", (col) =>
      col.references("calendar_event.id").onDelete("set null"),
    )
    .execute();
  await db.schema.createIndex("file_folder_id_index").on("file").column("folder_id").execute();

  await sql`
    update file set event_id = (
      select calendar_event.id from folder_file
      join calendar_event on calendar_event.folder_id = folder_file.folder_id
      where folder_file.file_id = file.id
      order by calendar_event.created_at, calendar_event.id limit 1
    )
  `.execute(db);
  await sql`
    update file set folder_id = (
      select folder.id from folder_file
      join folder on folder.id = folder_file.folder_id
      where folder_file.file_id = file.id
        and not exists (select 1 from song where song.folder_id = folder.id)
        and not exists (select 1 from calendar_event where calendar_event.folder_id = folder.id)
      order by folder.created_at, folder.id limit 1
    )
  `.execute(db);
}

async function restoreSongFileLinks(db: Kysely<MigrationDb>) {
  await db.schema
    .alterTable("song_file")
    .dropConstraint("song_file_folder_id_file_id_fkey")
    .execute();
  await db.schema
    .alterTable("song_file")
    .dropConstraint("song_file_song_id_folder_id_fkey")
    .execute();
  await db.schema.alterTable("song").dropConstraint("song_id_folder_id_key").execute();
  await db.schema.alterTable("song_file").dropColumn("folder_id").execute();
  await db.schema
    .alterTable("song_file")
    .alterColumn("role", (col) => col.dropNotNull())
    .execute();
  await db.schema
    .alterTable("song_file")
    .addForeignKeyConstraint("song_file_song_id_fkey", ["song_id"], "song", ["id"])
    .onDelete("cascade")
    .execute();
  await db.schema
    .alterTable("song_file")
    .addForeignKeyConstraint("song_file_file_id_fkey", ["file_id"], "file", ["id"])
    .onDelete("cascade")
    .execute();

  await sql`
    insert into song_file (song_id, file_id, linked_by)
    select song.id, file.id, file.uploaded_by
    from folder_file
    join song on song.folder_id = folder_file.folder_id
    join file on file.id = folder_file.file_id
    on conflict do nothing
  `.execute(db);
}

async function removeOwnerFolders(db: Kysely<MigrationDb>) {
  await db.schema.alterTable("song").dropColumn("folder_id").execute();
  await db.schema.alterTable("calendar_event").dropColumn("folder_id").execute();

  // Children first, then the two roots they leave empty.
  for (const level of [sql`is not null`, sql`is null`]) {
    await sql`
      delete from folder
      where managed and parent_folder_id ${level}
        and not exists (select 1 from folder child where child.parent_folder_id = folder.id)
        and not exists (select 1 from file where file.folder_id = folder.id)
    `.execute(db);
  }
}

// Lossy: the previous schema holds one folder and one event per file, so a file keeps only its
// first ordinary folder and its first event. Song links all survive. Song, event and root folders
// are removed unless they hold something the previous schema can only express as a folder.
export async function down(db: Kysely<MigrationDb>): Promise<void> {
  await restoreFileColumns(db);
  await restoreSongFileLinks(db);
  await removeOwnerFolders(db);
  await db.schema.dropTable("folder_file").execute();
  await db.schema.alterTable("folder").dropColumn("managed").execute();
}
