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
import { appErrorToTRPC } from "../../lib/errors";
import { parseQuery, requireSession } from "../../lib/fastify-guards";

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
  fastify.get<{ Querystring: z.infer<typeof querySchema> }>(
    "/api/drive/zip",
    { preHandler: [requireSession(auth), parseQuery(querySchema)] },
    async (request, reply) => {
      const { query } = request;
      try {
        const { stream, length } = await streamFilesZip(
          { ...request.context, findFilesByIdsQuery, findFolderTreeFilesQuery, fetch },
          {
            ids: query.ids,
            folderIds: query.folderIds,
            scope: createOrganizationScope(query.organizationId),
          },
        );
        return reply
          .header("content-type", "application/zip")
          .header("content-length", length.toString())
          .header("content-disposition", attachmentDisposition(query.filename))
          .send(stream);
      } catch (error) {
        const trpcError = appErrorToTRPC(error);
        return reply
          .status(getHTTPStatusCodeFromError(trpcError))
          .send({ error: trpcError.message });
      }
    },
  );
};
