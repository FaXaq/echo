import type { KyselyDB } from "@echo/db";

/* A personal organization loses its creator and its only member when that user is deleted */
export async function listAbandonedPersonalOrganizationsQuery(db: KyselyDB) {
  return db
    .selectFrom("organization")
    .select("id")
    .where("isPersonal", "=", true)
    .where("createdBy", "is", null)
    .where(({ not, exists, selectFrom }) =>
      not(
        exists(
          selectFrom("member")
            .select("member.id")
            .whereRef("member.organizationId", "=", "organization.id"),
        ),
      ),
    )
    .execute();
}
