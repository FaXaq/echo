import type { FastifyInstance } from "fastify";
import { getHTTPStatusCodeFromError } from "@trpc/server/http";
import { z } from "zod";
import type { ServerAuth } from "@echo/auth";
import { attachmentDisposition } from "@echo/adapters/s3-storage";
import { streamFilesZip } from "@echo/modules/drive/app";
import { DRIVE_BULK_DOWNLOAD_MAX_FILES } from "@echo/modules/drive/domain";
import {
  findFilesByIdsQueryFactory,
  findFolderTreeFilesQueryFactory,
} from "@echo/modules/drive/infrastructure";
import { createOrganizationScope } from "@echo/modules/shared/domain";
import { makeCreateRequestContext } from "../../context";
import { appErrorToTRPC } from "../../lib/errors";

const idList = z
  .string()
  .default("")
  .transform((ids) => ids.split(",").filter(Boolean))
  .pipe(z.array(z.string()).max(DRIVE_BULK_DOWNLOAD_MAX_FILES));

const querySchema = z
  .object({
    organizationId: z.string().min(1),
    ids: idList,
    folderIds: idList,
    filename: z.string().min(1).max(255),
  })
  .refine((query) => query.ids.length + query.folderIds.length > 0);

const findFilesByIdsQuery = findFilesByIdsQueryFactory();
const findFolderTreeFilesQuery = findFolderTreeFilesQueryFactory();

// A plain GET (not tRPC) so the browser downloads the zip natively, streamed straight to disk.
export const makeDriveZipRoute = (fastify: FastifyInstance, auth: ServerAuth) => {
  const createRequestContext = makeCreateRequestContext(auth);

  fastify.get("/api/drive/zip", async (request, reply) => {
    const query = querySchema.safeParse(request.query);
    if (!query.success) return reply.status(400).send({ error: "Invalid query" });

    const ctx = await createRequestContext(request.headers);
    if (!ctx.session) return reply.status(401).send({ error: "Unauthorized" });

    try {
      const { stream, length } = await streamFilesZip(
        { ...ctx, findFilesByIdsQuery, findFolderTreeFilesQuery, fetch },
        {
          ids: query.data.ids,
          folderIds: query.data.folderIds,
          scope: createOrganizationScope(query.data.organizationId),
        },
      );
      return reply
        .header("content-type", "application/zip")
        .header("content-length", length.toString())
        .header("content-disposition", attachmentDisposition(query.data.filename))
        .send(stream);
    } catch (error) {
      const trpcError = appErrorToTRPC(error);
      return reply.status(getHTTPStatusCodeFromError(trpcError)).send({ error: trpcError.message });
    }
  });
};
