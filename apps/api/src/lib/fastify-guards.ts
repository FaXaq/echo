import type { FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import type { ServerAuth, ServerSession } from "@echo/auth";
import { makeCreateRequestContext } from "../context";
import type { Context } from "../trpc";

declare module "fastify" {
  interface FastifyRequest {
    // Set by requireSession; only read it in routes that run that preHandler.
    context: Context & { session: ServerSession };
  }
}

export const requireSession = (auth: ServerAuth) => {
  const createRequestContext = makeCreateRequestContext(auth);

  return async (request: FastifyRequest, reply: FastifyReply) => {
    const context = await createRequestContext(request.headers);
    if (!context.session) return reply.status(401).send({ error: "Unauthorized" });
    request.context = { ...context, session: context.session };
  };
};

// Pair with the route's Querystring generic (z.infer of the same schema) to type request.query.
export const parseQuery =
  (schema: z.ZodType) => async (request: FastifyRequest, reply: FastifyReply) => {
    const result = schema.safeParse(request.query);
    if (!result.success) return reply.status(400).send({ error: "Invalid query" });
    request.query = result.data;
  };
