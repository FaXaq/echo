import type { KyselyDB } from "@echo/db";
import type { S3StoragePort } from "@echo/adapters/s3-storage";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { ListFilesByOrganizationQueryPort } from "../infrastructure/index.js";
import { deleteFileObjects } from "./delete-file-objects.js";

export async function deleteOrganizationFiles(
  deps: {
    db: KyselyDB;
    s3Storage: S3StoragePort;
    listFilesByOrganizationQuery: ListFilesByOrganizationQueryPort;
  },
  input: { scope: OrganizationScope },
) {
  const files = await deps.listFilesByOrganizationQuery(deps.db, input.scope);

  return deleteFileObjects(deps.s3Storage, files);
}
