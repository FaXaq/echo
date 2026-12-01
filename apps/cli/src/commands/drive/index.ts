import type { Command } from "commander";
import { registerBackfillDurationsCommand } from "./backfill-audio-duration";
import { registerBackfillDimensionsCommand } from "./backfill-dimensions";
import { registerBackfillThumbnailsCommand } from "./backfill-thumbnails";
import { registerCleanupPendingUploadsCommand } from "./cleanup-pending-uploads";

export const registerDriveCommands = (program: Command) => {
  const drive = program.command("drive").description("Drive/file commands");

  registerBackfillDurationsCommand(drive);
  registerBackfillThumbnailsCommand(drive);
  registerBackfillDimensionsCommand(drive);
  registerCleanupPendingUploadsCommand(drive);
};
