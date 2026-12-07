import type { IncomingHttpHeaders } from "node:http";
import type { CreateFastifyContextOptions } from "@trpc/server/adapters/fastify";
import type { ServerAuth } from "@echo/auth";
import { makeDbAdapter } from "@echo/db";
import { appConfig } from "./adapters/config/index";
import { makeLogger } from "@echo/logger";
import type { Context } from "./trpc";
import {
  userHasPermissionCheckFactory,
  userHasPermissionInOrganizationCheckFactory,
} from "@echo/modules/user/infrastructure";
import { makeMailer } from "@echo/adapters/mailer";
import { makeS3Storage } from "@echo/adapters/s3-storage";
import { makeGeocoding } from "@echo/adapters/geocoding";

// Singletons — created once at startup
const { db, pool } = makeDbAdapter(appConfig.db);
const logger = makeLogger();
const mailer = makeMailer(appConfig.mailer);
const geocoding = makeGeocoding(appConfig.mapbox);

export const makeCreateContext = (auth: ServerAuth) => {
  const createRequestContext = makeCreateRequestContext(auth);
  return ({ req }: CreateFastifyContextOptions) => createRequestContext(req.headers);
};

export const makeCreateRequestContext =
  (auth: ServerAuth) =>
  async (requestHeaders: IncomingHttpHeaders): Promise<Context> => {
    const headers = new Headers();
    Object.entries(requestHeaders).forEach(([key, value]) => {
      if (value) headers.append(key, Array.isArray(value) ? value[0] : value.toString());
    });
    const session = await auth.api.getSession({ headers });

    const s3Storage = makeS3Storage(appConfig.s3);

    return {
      session,
      db,
      pool,
      headers,
      logger,
      mailer,
      userHasPermission: userHasPermissionCheckFactory({ auth, userId: session?.user.id }),
      userHasPermissionInOrganization: userHasPermissionInOrganizationCheckFactory({
        auth,
        userId: session?.user.id,
        headers,
      }),
      s3Storage,
      geocoding,
      auth,
    };
  };
