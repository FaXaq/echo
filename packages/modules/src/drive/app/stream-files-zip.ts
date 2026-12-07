import { extname } from "node:path";
import { makeZip, predictLength } from "client-zip";
import type { KyselyDB } from "@echo/db";
import { forbidden, notFound, quotaExceeded } from "@echo/errors";
import type { CheckOrganizationPermission } from "@echo/modules/user/infrastructure";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import { DRIVE_ZIP_MAX_FILES } from "../domain/index.js";
import type {
  FindFilesByIdsQueryPort,
  FindFolderTreeFilesQueryPort,
} from "../infrastructure/index.js";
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

type ZipDeps = {
  db: KyselyDB;
  s3Storage: S3StoragePort;
  userHasPermissionInOrganization: CheckOrganizationPermission;
  findFilesByIdsQuery: FindFilesByIdsQueryPort;
  findFolderTreeFilesQuery: FindFolderTreeFilesQueryPort;
};

type ZipInput = { ids: string[]; folderIds: string[]; scope: OrganizationScope };

// Run before any byte is sent: a missing object mid-stream would abort the whole download.
export async function resolveFilesZip(deps: ZipDeps, input: ZipInput) {
  const { success } = await deps.userHasPermissionInOrganization({
    organizationId: input.scope.organizationId,
    permissions: { drive: ["export"] },
  });
  if (!success) throw forbidden({ entity: "File", action: "download" });

  const [files, folderFiles] = await Promise.all([
    deps.findFilesByIdsQuery(deps.db, input.scope, { ids: input.ids }),
    deps.findFolderTreeFilesQuery(deps.db, input.scope, { folderIds: input.folderIds }),
  ]);
  const candidates = [
    ...files.map((file) => ({ path: file.filename, file })),
    ...folderFiles.map(({ folderPath, file }) => ({
      path: `${folderPath}/${file.filename}`,
      file,
    })),
  ];
  if (candidates.length > DRIVE_ZIP_MAX_FILES) {
    throw quotaExceeded({
      limitName: "zipFiles",
      limit: DRIVE_ZIP_MAX_FILES,
      current: candidates.length,
    });
  }

  const objects = await Promise.all(
    candidates
      .filter(({ file }) => file.status === "uploaded")
      .map(async (candidate) => ({
        ...candidate,
        object: await deps.s3Storage.headObject(candidate.file.s3Key),
      })),
  );
  const usedNames = new Set<string>();
  const entries = objects
    .filter(({ object }) => object.exists)
    .map(({ path, file, object }) => ({
      s3Key: file.s3Key,
      name: uniqueZipEntryName(path, usedNames),
      size: object.sizeBytes ?? file.sizeBytes,
      lastModified: file.updatedAt ?? undefined,
    }));
  if (entries.length === 0) throw notFound("File");

  const included = new Set(entries.map((entry) => entry.s3Key));
  const missingFilenames = candidates
    .filter(({ file }) => !included.has(file.s3Key))
    .map(({ path }) => path);

  return { entries, missingFilenames };
}

// Files are fetched one at a time, as the zip consumer pulls them, so memory stays constant.
export async function streamFilesZip(deps: ZipDeps & { fetch: typeof fetch }, input: ZipInput) {
  const { entries } = await resolveFilesZip(deps, input);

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
