import type { S3StoragePort } from "@echo/adapters/s3-storage";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import { listFolderContents } from "./list-folder-contents.js";
import { withFileUrls } from "./with-file-urls.js";

// The files directly in a folder, ready to be shown outside the Drive.
export async function listFolderFiles(
  deps: Parameters<typeof listFolderContents>[0] & { s3Storage: S3StoragePort },
  input: { folderId: string; scope: OrganizationScope },
) {
  const { files } = await listFolderContents(deps, {
    ...input,
    sort: { field: "name", order: "asc" },
  });

  return Promise.all(files.map((file) => withFileUrls(deps.s3Storage, file)));
}
