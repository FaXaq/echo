import { makeServerAuth } from "@echo/auth";
import { makeServerI18n, toLocale, emailMessages } from "@echo/i18n";
import { makeDbAdapter } from "../db/index";
import { appConfig } from "../config/index";
import {
  renderResetPasswordEmail,
  renderInvitationEmail,
  renderVerifyEmail,
} from "@echo/modules/notification/infrastructure";
import { deleteOrganizationFiles } from "@echo/modules/drive/app";
import {
  createManagedRoots,
  listFilesByOrganizationQueryFactory,
} from "@echo/modules/drive/infrastructure";
import { SONGS_FOLDER_NAME } from "@echo/modules/song/domain";
import { EVENTS_FOLDER_NAME } from "@echo/modules/calendar/domain";
import {
  createOrganizationCommandFactory,
  deleteOrganizationCommand,
  getPersonalOrganizationQuery,
  listAbandonedPersonalOrganizationsQuery,
  markOrganizationPersonal,
} from "@echo/modules/organization/infrastructure";
import {
  createOrganization,
  purgeAbandonedPersonalOrganizations,
} from "@echo/modules/organization/app";
import { hasSeatAvailable } from "@echo/modules/plan/app";
import { checkCurrencyChange } from "@echo/modules/expense/app";
import {
  getOrganizationCurrencyQueryFactory,
  hasLedgerEntriesQueryFactory,
} from "@echo/modules/expense/infrastructure";
import {
  getOrganizationSeatUsageQueryFactory,
  resolvePlanQueryFactory,
} from "@echo/modules/plan/infrastructure";
import { createSystemOrganizationScope } from "@echo/modules/shared/domain";
import { makeMailer } from "@echo/adapters/mailer";
import { makeS3Storage } from "@echo/adapters/s3-storage";
import { makeLogger } from "@echo/logger";

const { db, pool } = makeDbAdapter(appConfig.db);
const mailer = makeMailer(appConfig.mailer);
const s3Storage = makeS3Storage(appConfig.s3);
const logger = makeLogger();
const listFilesByOrganizationQuery = listFilesByOrganizationQueryFactory();
const resolvePlanQuery = resolvePlanQueryFactory();
const getOrganizationSeatUsageQuery = getOrganizationSeatUsageQueryFactory();
const getOrganizationCurrencyQuery = getOrganizationCurrencyQueryFactory();
const hasLedgerEntriesQuery = hasLedgerEntriesQueryFactory();

const auth: ReturnType<typeof makeServerAuth> = makeServerAuth({
  secret: appConfig.auth.secret,
  pool,
  baseUrl: appConfig.auth.baseUrl,
  trustedOrigins: appConfig.auth.trustedOrigins,
  getInitialOrganizationId: async (userId) => {
    const organization = await getPersonalOrganizationQuery(db, userId);
    return organization?.id;
  },
  onUserCreated: async (user) => {
    try {
      const createOrganizationCommand = createOrganizationCommandFactory({ auth });
      const organization = await createOrganization(
        { createOrganizationCommand },
        { name: `${user.name}`, userId: user.id },
      );
      await markOrganizationPersonal(db, organization.id, user.id);
    } catch (error) {
      logger.error({ error, userId: user.id }, "Failed to create personal organization on signup");
    }
  },
  onUserDeleted: async () => {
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
      for (const failure of failures) {
        logger.error(
          { error: failure.error, fileId: failure.fileId },
          "Failed to delete S3 object during user deletion",
        );
      }
    } catch (error) {
      logger.error({ error }, "Failed to purge personal organization of deleted user");
    }
  },
  onOrganizationCreated: async (organization) => {
    await createManagedRoots(db, createSystemOrganizationScope(organization.id), {
      names: [SONGS_FOLDER_NAME, EVENTS_FOLDER_NAME],
    });
  },
  onOrganizationDeleted: async (organization) => {
    const failures = await deleteOrganizationFiles(
      { db, s3Storage, listFilesByOrganizationQuery },
      { scope: createSystemOrganizationScope(organization.id) },
    );
    for (const failure of failures) {
      logger.error(
        { error: failure.error, fileId: failure.fileId, organizationId: organization.id },
        "Failed to delete S3 object during organization deletion",
      );
    }
  },
  sendResetPasswordEmail: async ({ email, locale }, token) => {
    const i18n = makeServerI18n(toLocale(locale));
    await mailer.send({
      to: email,
      subject: i18n._(emailMessages.resetPasswordSubject),
      html: await renderResetPasswordEmail(
        {
          email,
          token,
          appBaseUrl: appConfig.appBaseUrl,
        },
        i18n,
      ),
    });
  },
  sendVerificationOTP: async (email, otp) => {
    const user = await db
      .selectFrom("user")
      .select("locale")
      .where("email", "=", email)
      .executeTakeFirst();
    const i18n = makeServerI18n(toLocale(user?.locale));
    await mailer.send({
      to: email,
      subject: i18n._(emailMessages.verifyEmailSubject),
      html: await renderVerifyEmail({ otp }, i18n),
    });
  },
  hasSeatAvailable: async (organizationId, excludeInvitationId) =>
    hasSeatAvailable(
      { db, resolvePlanQuery, getOrganizationSeatUsageQuery },
      { scope: createSystemOrganizationScope(organizationId), excludeInvitationId },
    ),
  validateOrganizationCurrencyChange: async (organizationId, currency) =>
    checkCurrencyChange(
      { db, getOrganizationCurrencyQuery, hasLedgerEntriesQuery },
      { scope: createSystemOrganizationScope(organizationId), currency },
    ),
  sendOrganizationInvitation: async ({ invitation, organization, inviter }) => {
    const i18n = makeServerI18n(toLocale((inviter as { locale?: string }).locale));
    await mailer.send({
      to: invitation.email,
      subject: i18n._({
        ...emailMessages.invitationSubject,
        values: { orgName: organization.name },
      }),
      html: await renderInvitationEmail(
        {
          orgName: organization.name,
          invitationId: invitation.id,
          appBaseUrl: appConfig.appBaseUrl,
        },
        i18n,
      ),
    });
  },
});

export default auth;
