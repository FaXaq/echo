import type { Command } from "commander";
import { makeS3Storage } from "@echo/adapters/s3-storage";
import { cleanupPendingUploads } from "@echo/modules/drive/app";
import {
  deleteFileByIdCommandFactory,
  findStalePendingFilesQueryFactory,
} from "@echo/modules/drive/infrastructure";
import { db } from "../../adapters/db";
import { cliConfig } from "../../config/index";
import { makeProgress } from "../../lib/progress";

const HOUR_MS = 60 * 60 * 1000;

export const runCleanupPendingUploads = async (hours: number) => {
  const progress = makeProgress("cleanup-pending-uploads");
  const result = await cleanupPendingUploads(
    {
      db,
      s3Storage: makeS3Storage(cliConfig.s3),
      findStalePendingFilesQuery: findStalePendingFilesQueryFactory(),
      deleteFileByIdCommand: deleteFileByIdCommandFactory(),
      onSkip: (file, error) =>
        progress.log(`Skipped ${file.id} (${file.originalFilename}): ${String(error)}`),
      onProgress: progress.update,
    },
    { createdBefore: new Date(Date.now() - hours * HOUR_MS) },
  );

  console.log(
    `Processed ${result.processed}, deleted ${result.deleted}, skipped ${result.skipped}.`,
  );
  return result;
};

export const registerCleanupPendingUploadsCommand = (parent: Command) => {
  parent
    .command("cleanup-pending-uploads")
    .description("Delete uploads abandoned in pending state and their S3 objects")
    .option("--older-than-hours <hours>", "Only pending uploads older than this", "24")
    .action(async (options: { olderThanHours: string }) => {
      const hours = Number(options.olderThanHours);
      // A 10 GB upload can legitimately stay pending for hours.
      if (!Number.isFinite(hours) || hours < 1) {
        throw new Error("--older-than-hours must be a number >= 1");
      }
      await runCleanupPendingUploads(hours);
    });
};
