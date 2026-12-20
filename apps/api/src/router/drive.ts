import { z } from "zod";
import {
  cancelUpload,
  confirmUpload,
  createFolder,
  createUpload,
  deleteFile,
  deleteFolder,
  getFileDownloadUrl,
  getFilesDownloadUrls,
  resolveFilesZip,
  getFolder,
  listFolderContents,
  listOrganizationFiles,
  addFilesToFolder,
  listFolderFiles,
  listFoldersOfFiles,
  moveFiles,
  previewFolderDeletion,
  moveFolder,
  renameFile,
  renameFolder,
  searchDrive,
  listRecentFiles,
  listRecentMedia,
} from "@echo/modules/drive/app";
import { DRIVE_BULK_DOWNLOAD_MAX_FILES, MAX_THUMBNAIL_BYTES } from "@echo/modules/drive/domain";
import {
  deleteFileByIdCommandFactory,
  deleteFolderCascadeCommandFactory,
  findFileByIdQueryFactory,
  findFilesByIdsQueryFactory,
  findFolderTreeFilesQueryFactory,
  findFolderByIdQueryFactory,
  findFolderByParentAndNameQueryFactory,
  findFolderDescendantIdsQueryFactory,
  insertFolderCommandFactory,
  insertPendingFileCommandFactory,
  listFilesByOrganizationQueryFactory,
  listFolderContentsQueryFactory,
  markFileUploadedCommandFactory,
  addFilesToFolderCommandFactory,
  listFoldersOfFilesQueryFactory,
  moveFilesCommandFactory,
  previewFolderDeletionQueryFactory,
  moveFolderCommandFactory,
  renameFileByIdCommandFactory,
  renameFolderByIdCommandFactory,
  searchDriveQueryFactory,
  listRecentFilesQueryFactory,
} from "@echo/modules/drive/infrastructure";
import { getPersonalOrganizationQuery } from "@echo/modules/organization/infrastructure";
import { resolveEntitlements } from "@echo/modules/plan/app";
import {
  getOrganizationStorageUsageQueryFactory,
  resolvePlanQueryFactory,
} from "@echo/modules/plan/infrastructure";
import { organizationProcedure, router } from "../trpc";

const driveSortFieldSchema = z.enum(["name", "updatedAt", "sizeBytes"]);
const driveSortOrderSchema = z.enum(["asc", "desc"]);
const idListSchema = z.array(z.string()).min(1).max(1000);

const insertPendingFileCommand = insertPendingFileCommandFactory();
const findFileByIdQuery = findFileByIdQueryFactory();
const findFilesByIdsQuery = findFilesByIdsQueryFactory();
const findFolderTreeFilesQuery = findFolderTreeFilesQueryFactory();
const markFileUploadedCommand = markFileUploadedCommandFactory();
const listFilesByOrganizationQuery = listFilesByOrganizationQueryFactory();
const deleteFileByIdCommand = deleteFileByIdCommandFactory();
const renameFileByIdCommand = renameFileByIdCommandFactory();
const addFilesToFolderCommand = addFilesToFolderCommandFactory();
const moveFilesCommand = moveFilesCommandFactory();
const listFoldersOfFilesQuery = listFoldersOfFilesQueryFactory();
const previewFolderDeletionQuery = previewFolderDeletionQueryFactory();
const findFolderByIdQuery = findFolderByIdQueryFactory();
const findFolderByParentAndNameQuery = findFolderByParentAndNameQueryFactory();
const insertFolderCommand = insertFolderCommandFactory();
const renameFolderByIdCommand = renameFolderByIdCommandFactory();
const moveFolderCommand = moveFolderCommandFactory();
const findFolderDescendantIdsQuery = findFolderDescendantIdsQueryFactory();
const deleteFolderCascadeCommand = deleteFolderCascadeCommandFactory();
const listFolderContentsQuery = listFolderContentsQueryFactory();
const searchDriveQuery = searchDriveQueryFactory();
const resolvePlanQuery = resolvePlanQueryFactory();
const getOrganizationStorageUsageQuery = getOrganizationStorageUsageQueryFactory();

const listRecentFilesQuery = listRecentFilesQueryFactory();

export const makeDriveRouter = () =>
  router({
    listRecentFiles: organizationProcedure
      .input(z.object({ limit: z.number().int().min(1).max(20).default(5) }))
      .query(({ ctx, input }) =>
        listRecentFiles(
          {
            db: ctx.db,
            s3Storage: ctx.s3Storage,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            listRecentFilesQuery,
          },
          { scope: ctx.organizationScope, limit: input.limit },
        ),
      ),

    listRecentMedia: organizationProcedure
      .input(z.object({ limit: z.number().int().min(1).max(20).default(5) }))
      .query(({ ctx, input }) =>
        listRecentMedia(
          {
            db: ctx.db,
            s3Storage: ctx.s3Storage,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            listRecentFilesQuery,
          },
          { scope: ctx.organizationScope, limit: input.limit },
        ),
      ),

    createUpload: organizationProcedure
      .input(
        z.object({
          folderId: z.string().nullish(),
          mimeType: z.string().min(1),
          sizeBytes: z.number().int().positive(),
          durationSeconds: z.number().int().nonnegative().nullish(),
          width: z.number().int().positive().nullish(),
          height: z.number().int().positive().nullish(),
          filename: z.string().min(1),
          previewSizeBytes: z.number().int().positive().optional(),
          thumbnailSizeBytes: z.number().int().positive().max(MAX_THUMBNAIL_BYTES).optional(),
        }),
      )
      .mutation(({ ctx, input }) =>
        createUpload(
          {
            db: ctx.db,
            s3Storage: ctx.s3Storage,
            userHasPermission: ctx.userHasPermission,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFolderByIdQuery,
            insertPendingFileCommand,
            getPersonalOrganizationId: async (userId: string) =>
              (await getPersonalOrganizationQuery(ctx.db, userId))?.id,
            resolveOrganizationEntitlements: (db, scope) =>
              resolveEntitlements({ resolvePlanQuery }, { db, scope }),
            getOrganizationStorageUsage: getOrganizationStorageUsageQuery,
          },
          { userId: ctx.session.user.id, scope: ctx.organizationScope, ...input },
        ),
      ),

    confirmUpload: organizationProcedure
      .input(
        z.object({
          id: z.string(),
          multipart: z
            .object({
              uploadId: z.string().min(1),
              parts: z
                .array(
                  z.object({ partNumber: z.number().int().positive(), etag: z.string().min(1) }),
                )
                .min(1),
            })
            .optional(),
        }),
      )
      .mutation(({ ctx, input }) =>
        confirmUpload(
          {
            db: ctx.db,
            s3Storage: ctx.s3Storage,
            findFileByIdQuery,
            markFileUploadedCommand,
          },
          { id: input.id, multipart: input.multipart, scope: ctx.organizationScope },
        ),
      ),

    listFolderFiles: organizationProcedure
      .input(z.object({ folderId: z.string() }))
      .query(({ ctx, input }) =>
        listFolderFiles(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            s3Storage: ctx.s3Storage,
            findFolderByIdQuery,
            listFolderContentsQuery,
          },
          { folderId: input.folderId, scope: ctx.organizationScope },
        ),
      ),

    // A mutation like getFilesDownloadUrls: a long list of ids doesn't fit in a query URL.
    listFoldersOfFiles: organizationProcedure
      .input(z.object({ ids: idListSchema }))
      .mutation(({ ctx, input }) =>
        listFoldersOfFiles(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            listFoldersOfFilesQuery,
          },
          { ids: input.ids, scope: ctx.organizationScope },
        ),
      ),

    listOrganizationFiles: organizationProcedure.query(({ ctx }) =>
      listOrganizationFiles(
        {
          db: ctx.db,
          userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
          listFilesByOrganizationQuery,
        },
        { scope: ctx.organizationScope },
      ),
    ),

    searchDrive: organizationProcedure
      .input(z.object({ query: z.string().trim().min(1) }))
      .query(({ ctx, input }) =>
        searchDrive(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            searchDriveQuery,
          },
          { scope: ctx.organizationScope, query: input.query },
        ),
      ),

    cancelUpload: organizationProcedure
      .input(z.object({ id: z.string(), uploadId: z.string().min(1).optional() }))
      .mutation(({ ctx, input }) =>
        cancelUpload(
          { db: ctx.db, s3Storage: ctx.s3Storage, findFileByIdQuery, deleteFileByIdCommand },
          { ...input, userId: ctx.session.user.id, scope: ctx.organizationScope },
        ),
      ),

    deleteFile: organizationProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const failures = await deleteFile(
          {
            db: ctx.db,
            s3Storage: ctx.s3Storage,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFileByIdQuery,
            deleteFileByIdCommand,
          },
          { id: input.id, scope: ctx.organizationScope },
        );
        for (const failure of failures) {
          ctx.logger.error(failure, "Failed to delete S3 object during file deletion");
        }
      }),

    renameFile: organizationProcedure
      .input(z.object({ id: z.string(), filename: z.string().min(1) }))
      .mutation(({ ctx, input }) =>
        renameFile(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            renameFileByIdCommand,
          },
          { id: input.id, scope: ctx.organizationScope, filename: input.filename },
        ),
      ),

    getFileDownloadUrl: organizationProcedure
      .input(z.object({ id: z.string(), download: z.boolean().optional() }))
      .query(({ ctx, input }) =>
        getFileDownloadUrl(
          {
            db: ctx.db,
            s3Storage: ctx.s3Storage,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFileByIdQuery,
          },
          { id: input.id, scope: ctx.organizationScope, download: input.download },
        ),
      ),

    getFilesDownloadUrls: organizationProcedure
      .input(z.object({ ids: z.array(z.string()) }))
      .mutation(({ ctx, input }) =>
        getFilesDownloadUrls(
          {
            db: ctx.db,
            s3Storage: ctx.s3Storage,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFilesByIdsQuery,
          },
          { ids: input.ids, scope: ctx.organizationScope },
        ),
      ),

    checkFilesZip: organizationProcedure
      .input(
        z
          .object({
            ids: z.array(z.string()).max(DRIVE_BULK_DOWNLOAD_MAX_FILES),
            folderIds: z.array(z.string()).max(DRIVE_BULK_DOWNLOAD_MAX_FILES),
          })
          .refine((input) => input.ids.length + input.folderIds.length > 0),
      )
      .mutation(async ({ ctx, input }) => {
        const { missingFilenames } = await resolveFilesZip(
          {
            db: ctx.db,
            s3Storage: ctx.s3Storage,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFilesByIdsQuery,
            findFolderTreeFilesQuery,
          },
          { ids: input.ids, folderIds: input.folderIds, scope: ctx.organizationScope },
        );
        return { missingFilenames };
      }),

    addFilesToFolder: organizationProcedure
      .input(z.object({ ids: idListSchema, folderId: z.string() }))
      .mutation(({ ctx, input }) =>
        addFilesToFolder(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFolderByIdQuery,
            addFilesToFolderCommand,
          },
          { ...input, scope: ctx.organizationScope },
        ),
      ),

    removeFilesFromFolder: organizationProcedure
      .input(z.object({ ids: idListSchema, folderId: z.string() }))
      .mutation(({ ctx, input }) =>
        moveFiles(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFolderByIdQuery,
            moveFilesCommand,
          },
          {
            ids: input.ids,
            fromFolderId: input.folderId,
            toFolderId: null,
            scope: ctx.organizationScope,
          },
        ),
      ),

    moveFiles: organizationProcedure
      .input(
        z.object({
          ids: idListSchema,
          fromFolderId: z.string().nullable(),
          toFolderId: z.string().nullable(),
        }),
      )
      .mutation(({ ctx, input }) =>
        moveFiles(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFolderByIdQuery,
            moveFilesCommand,
          },
          { ...input, scope: ctx.organizationScope },
        ),
      ),

    createFolder: organizationProcedure
      .input(z.object({ parentFolderId: z.string().nullable(), name: z.string().min(1) }))
      .mutation(({ ctx, input }) =>
        createFolder(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFolderByIdQuery,
            findFolderByParentAndNameQuery,
            insertFolderCommand,
          },
          {
            scope: ctx.organizationScope,
            parentFolderId: input.parentFolderId,
            name: input.name,
          },
        ),
      ),

    renameFolder: organizationProcedure
      .input(z.object({ id: z.string(), name: z.string().min(1) }))
      .mutation(({ ctx, input }) =>
        renameFolder(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFolderByIdQuery,
            findFolderByParentAndNameQuery,
            renameFolderByIdCommand,
          },
          { id: input.id, scope: ctx.organizationScope, name: input.name },
        ),
      ),

    moveFolder: organizationProcedure
      .input(z.object({ id: z.string(), parentFolderId: z.string().nullable() }))
      .mutation(({ ctx, input }) =>
        moveFolder(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFolderByIdQuery,
            findFolderByParentAndNameQuery,
            findFolderDescendantIdsQuery,
            moveFolderCommand,
          },
          { id: input.id, scope: ctx.organizationScope, parentFolderId: input.parentFolderId },
        ),
      ),

    deleteFolder: organizationProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const failures = await deleteFolder(
          {
            db: ctx.db,
            s3Storage: ctx.s3Storage,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFolderByIdQuery,
            deleteFolderCascadeCommand,
          },
          { id: input.id, scope: ctx.organizationScope },
        );
        for (const failure of failures) {
          ctx.logger.error(
            { ...failure, folderId: input.id },
            "Failed to delete S3 object during folder deletion",
          );
        }
      }),

    previewFolderDeletion: organizationProcedure
      .input(z.object({ ids: idListSchema }))
      .mutation(({ ctx, input }) =>
        previewFolderDeletion(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            previewFolderDeletionQuery,
          },
          { ids: input.ids, scope: ctx.organizationScope },
        ),
      ),

    listFolderContents: organizationProcedure
      .input(
        z.object({
          folderId: z.string().nullable(),
          sort: z
            .object({ field: driveSortFieldSchema, order: driveSortOrderSchema })
            .default({ field: "name", order: "asc" }),
        }),
      )
      .query(({ ctx, input }) =>
        listFolderContents(
          {
            db: ctx.db,
            userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
            findFolderByIdQuery,
            listFolderContentsQuery,
          },
          { scope: ctx.organizationScope, folderId: input.folderId, sort: input.sort },
        ),
      ),

    getFolder: organizationProcedure.input(z.object({ id: z.string() })).query(({ ctx, input }) =>
      getFolder(
        {
          db: ctx.db,
          userHasPermissionInOrganization: ctx.userHasPermissionInOrganization,
          findFolderByIdQuery,
        },
        { id: input.id, scope: ctx.organizationScope },
      ),
    ),
  });
