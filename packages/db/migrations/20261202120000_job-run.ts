import { sql, type Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("job_run")
    .addColumn("id", "text", (col) => col.primaryKey().notNull())
    .addColumn("job_name", "text", (col) => col.notNull())
    .addColumn("status", "text", (col) => col.notNull())
    .addColumn("started_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("finished_at", "timestamptz")
    .addColumn("result", "jsonb")
    .addColumn("error", "text")
    .addCheckConstraint("job_run_status_valid", sql`status in ('running', 'ok', 'failed')`)
    .execute();

  await db.schema
    .createIndex("job_run_job_name_started_at_index")
    .on("job_run")
    .columns(["job_name", "started_at desc"])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("job_run").execute();
}
