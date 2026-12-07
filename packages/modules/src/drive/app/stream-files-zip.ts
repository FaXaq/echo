import { extname } from "node:path";
import { makeZip, predictLength } from "client-zip";
import type { KyselyDB } from "@echo/db";
import { forbidden, notFound } from "@echo/errors";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { FindFilesByIdsQueryPort } from "../infrastructure/index.js";
import type { S3StoragePort } from "@echo/adapters/s3-storage";

export function uniqueZipEntryName(filename: string, usedNames: Set<string>) {
  if (!usedNames.has(filename)) {
    usedNames.add(filename);
    return filename;
  }

  const extension = extname(filename);
  const name = filename.slice(0, filename.length - extension.length);
  let i = 1;
  while (usedNames.has(`${name} (${i})${extension}`)) {
    i++;
  }
  const uniqueName = `${name} (${i})${extension}`;
  usedNames.add(uniqueName);
  return uniqueName;
}

// Files are fetched one at a time, as the zip consumer pulls them, so memory stays constant.
export async function streamFilesZip(
  deps: {
    db: KyselyDB;
    s3Storage: S3StoragePort;
    userHasPermissionInOrganization: CheckOrganizationPermission;
    findFilesByIdsQuery: FindFilesByIdsQueryPort;
    fetch: typeof fetch;
  },
  input: { ids: string[]; scope: OrganizationScope },
) {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { drive: ["read"] },
  });
  if (!success) throw forbidden({ entity: "File", action: "download" });

  const files = await deps.findFilesByIdsQuery(deps.db, input.scope, { ids: input.ids });
  const usedNames = new Set<string>();
  const entries = files
    .filter((file) => file.status === "uploaded")
    .map((file) => ({
      s3Key: file.s3Key,
      name: uniqueZipEntryName(file.filename, usedNames),
      size: file.sizeBytes,
      lastModified: file.updatedAt ?? undefined,
    }));
  if (entries.length === 0) throw notFound("File");

  async function* zipInputs() {
    for (const { s3Key, ...entry } of entries) {
      const { url } = await deps.s3Storage.createDownloadUrl(s3Key);
      const response = await deps.fetch(url);
      if (!response.ok || !response.body) throw new Error(`S3 fetch failed: ${response.status}`);
      yield { ...entry, input: response.body };
    }
  }

  return {
    stream: makeZip(zipInputs()),
    length: predictLength(entries),
  };
}
