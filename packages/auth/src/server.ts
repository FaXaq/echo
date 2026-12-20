import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import type { OrganizationOptions } from "better-auth/plugins";
import { admin as adminPlugin, emailOTP, organization, username } from "better-auth/plugins";
import type { Pool } from "pg";
import { ac as adminAc, roles as adminRoles } from "./plugins/admin/permissions";
import {
  ac as organizationsAc,
  roles as organizationsRoles,
} from "./plugins/organization/permissions";
import { organizationAdditionalFields, userAdditionalFields } from "./additional-fields";
import { makeOrganizationSeatHooks } from "./organization-seat-hooks";
import { makeOrganizationCurrencyHooks } from "./organization-currency-hooks";

export type ServerAuthConfig = {
  secret: string;
  pool: Pool;
  baseUrl: string;
  trustedOrigins?: string[];
  sendOrganizationInvitation?: OrganizationOptions["sendInvitationEmail"];
  getInitialOrganizationId?: (userId: string) => Promise<string | undefined>;
  onUserCreated?: (user: { id: string; name: string }) => Promise<void>;
  onUserDeleted?: () => Promise<void>;
  sendResetPasswordEmail?: (
    user: { email: string; locale: string },
    token: string,
  ) => Promise<void>;
  sendVerificationOTP?: (email: string, otp: string) => Promise<void>;
  onOrganizationCreated?: (organization: { id: string }) => Promise<void>;
  onOrganizationDeleted?: (organization: { id: string }) => Promise<void>;
  hasSeatAvailable?: (organizationId: string, excludeInvitationId?: string) => Promise<boolean>;
  validateOrganizationCurrencyChange?: (
    organizationId: string,
    currency: string,
  ) => Promise<"ok" | "unsupported" | "locked">;
};

export const makeServerAuth = (config: ServerAuthConfig) => {
  return betterAuth({
    user: {
      additionalFields: userAdditionalFields,
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await config.onUserCreated?.(user);
          },
        },
        delete: {
          after: async () => {
            await config.onUserDeleted?.();
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            try {
              const organizationId =
                (await config.getInitialOrganizationId?.(session.userId)) ?? undefined;

              return {
                data: {
                  ...session,
                  activeOrganizationId: organizationId,
                },
              };
            } catch {
              return { data: session };
            }
          },
        },
      },
    },
    secret: config.secret,
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      revokeSessionsOnPasswordReset: true,
      requireEmailVerification: true,
      sendResetPassword: async ({ user, token }) => {
        return await config.sendResetPasswordEmail?.(
          {
            email: user.email,
            locale: (user as { locale?: string }).locale ?? "en",
          },
          token,
        );
      },
    },
    emailVerification: {
      autoSignInAfterVerification: true,
    },
    advanced: {
      ipAddress: {
        disableIpTracking: false,
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-in/username") {
          throw new APIError("NOT_FOUND");
        }
      }),
    },
    database: config.pool,
    baseURL: config.baseUrl,
    trustedOrigins: config.trustedOrigins,
    rateLimit: {
      storage: "database",
      customRules: {
        "/sign-up/email": { window: 3600, max: 5 },
      },
    },
    plugins: [
      adminPlugin({
        ac: adminAc,
        roles: adminRoles,
        defaultRole: "client",
      }),
      organization({
        ac: organizationsAc,
        roles: organizationsRoles,
        schema: {
          organization: {
            additionalFields: organizationAdditionalFields,
          },
        },
        sendInvitationEmail: config.sendOrganizationInvitation,
        cancelPendingInvitationsOnReInvite: true,
        organizationHooks: {
          afterCreateOrganization: async ({ organization }) => {
            await config.onOrganizationCreated?.(organization);
          },
          beforeDeleteOrganization: async ({ organization }) => {
            if (organization.isPersonal) {
              throw new APIError("FORBIDDEN", {
                message: "Personal organizations cannot be deleted.",
              });
            }
            await config.onOrganizationDeleted?.(organization);
          },
          ...makeOrganizationSeatHooks(config.hasSeatAvailable),
          ...makeOrganizationCurrencyHooks(config.validateOrganizationCurrencyChange),
        },
      }),
      username(),
      emailOTP({
        overrideDefaultEmailVerification: true,
        sendVerificationOnSignUp: true,
        resendStrategy: "rotate",
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type === "email-verification") {
            await config.sendVerificationOTP?.(email, otp);
          }
        },
      }),
    ],
  });
};

export type ServerAuth = ReturnType<typeof makeServerAuth>;
export type ServerSession = ReturnType<typeof makeServerAuth>["$Infer"]["Session"];
export type ServerOrganization = ReturnType<typeof makeServerAuth>["$Infer"]["Organization"];
export type ServerOrganizationMember = ReturnType<typeof makeServerAuth>["$Infer"]["Member"];
export type ServerOrganizationInvitation = ReturnType<
  typeof makeServerAuth
>["$Infer"]["Invitation"];
