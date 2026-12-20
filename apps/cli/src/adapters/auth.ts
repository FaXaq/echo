import { makeServerAuth } from "@echo/auth";
import { makeS3Storage } from "@echo/adapters/s3-storage";
import { deleteOrganizationFiles } from "@echo/modules/drive/app";
import {
  createManagedRoots,
  listFilesByOrganizationQueryFactory,
} from "@echo/modules/drive/infrastructure";
import { SONGS_FOLDER_NAME } from "@echo/modules/song/domain";
import { EVENTS_FOLDER_NAME } from "@echo/modules/calendar/domain";
import { createSystemOrganizationScope } from "@echo/modules/shared/domain";
import {
  createOrganizationCommandFactory,
  deleteOrganizationCommand,
  listAbandonedPersonalOrganizationsQuery,
  markOrganizationPersonal,
} from "@echo/modules/organization/infrastructure";
import {
  createOrganization,
  purgeAbandonedPersonalOrganizations,
} from "@echo/modules/organization/app";
import { db, pool } from "./db";
import { cliConfig } from "../config/index";

export const auth: ReturnType<typeof makeServerAuth> = makeServerAuth({
  secret: cliConfig.auth.secret,
  pool,
  baseUrl: cliConfig.auth.baseUrl,
  onUserCreated: async (user) => {
    try {
      const createOrganizationCommand = createOrganizationCommandFactory({ auth });
      const organization = await createOrganization(
        { createOrganizationCommand },
        { name: `${user.name}`, userId: user.id },
      );
      await markOrganizationPersonal(db, organization.id, user.id);
    } catch (error) {
      console.error("Failed to create personal organization for user", user.id, error);
    }
  },
  onOrganizationCreated: async (organization) => {
    await createManagedRoots(db, createSystemOrganizationScope(organization.id), {
      names: [SONGS_FOLDER_NAME, EVENTS_FOLDER_NAME],
    });
  },
  onUserDeleted: async () => {
    const s3Storage = makeS3Storage(cliConfig.s3);
    const listFilesByOrganizationQuery = listFilesByOrganizationQueryFactory();
    try {
      const failures = await purgeAbandonedPersonalOrganizations({
        db,
        listAbandonedPersonalOrganizationsQuery,
        deleteOrganizationCommand,
        deleteOrganizationFiles: (organizationId) =>
          deleteOrganizationFiles(
            { db, s3Storage, listFilesByOrganizationQuery },
            { scope: createSystemOrganizationScope(organizationId) },
          ),
      });
      for (const { fileId, error } of failures) {
        console.error("Failed to delete S3 object of file", fileId, error);
      }
    } catch (error) {
      console.error("Failed to purge personal organization of deleted user", error);
    }
  },
});
