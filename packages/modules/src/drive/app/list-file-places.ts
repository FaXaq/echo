import type { KyselyDB } from "@echo/db";
import { forbidden } from "@echo/errors";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { FilePlaces, ListFilePlacesQueryPort } from "../infrastructure/index.js";

export async function listFilePlaces(
  deps: {
    db: KyselyDB;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    listFilePlacesQuery: ListFilePlacesQueryPort;
  },
  input: { fileIds: string[]; scope: OrganizationScope },
): Promise<Record<string, FilePlaces>> {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { drive: ["read"] },
  });
  if (!success) throw forbidden({ entity: "File", action: "list places" });

  return deps.listFilePlacesQuery(deps.db, input.scope, { fileIds: input.fileIds });
}
