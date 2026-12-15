import cors from "@fastify/cors";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { z } from "zod";
import { runWithRequestSignal } from "./requestSignal.js";
import { RiotApiError } from "./riot/client.js";
import { isAbortError } from "./riot/rateLimiter.js";
import { isPlatform } from "./riot/regions.js";
import type { ProfileService } from "./services/profile.js";

const paramsSchema = z.object({
  region: z.string().refine(isPlatform, "Unknown region"),
  name: z.string().min(3).max(16),
  tag: z.string().min(2).max(5),
});

async function withDisconnectAbort<T>(
  request: FastifyRequest,
  reply: FastifyReply,
  fn: () => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  if (request.raw.aborted || reply.raw.destroyed) {
    controller.abort();
  }
  const onClose = () => {
    if (!reply.raw.writableEnded) controller.abort();
  };
  reply.raw.once("close", onClose);
  try {
    return await runWithRequestSignal(controller.signal, fn);
  } finally {
    reply.raw.off("close", onClose);
  }
}

export function buildApp(profiles: Pick<ProfileService, "getProfile" | "getMatchPage">): FastifyInstance {
  const app = Fastify({ logger: false });
  void app.register(cors, { origin: true });

  app.get("/api/health", async () => ({ ok: true }));

  app.get("/api/profile/:region/:name/:tag", async (request, reply) => {
    const parsed = paramsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid region, name or tag" });
    }
    const { region, name, tag } = parsed.data;

    return withDisconnectAbort(request, reply, () =>
      profiles.getProfile(region as Parameters<ProfileService["getProfile"]>[0], name, tag),
    );
  });

  app.get("/api/matches/:region/:puuid", async (request, reply) => {
    const params = z.object({
      region: z.string().refine(isPlatform),
      puuid: z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/),
    }).safeParse(request.params);
    const query = z
      .object({
        start: z.string().regex(/^(?:0|[1-9]0)$/).transform(Number),
        queue: z
          .string()
          .regex(/^[1-9]\d{0,4}(?:,[1-9]\d{0,4}){0,4}$/)
          .transform((value) => [...new Set(value.split(",").map(Number))])
          .optional(),
      })
      .safeParse(request.query);
    if (!params.success || !query.success) {
      return reply.code(400).send({ error: "Invalid region, player, match offset or queue" });
    }
    const region = params.data.region as Parameters<ProfileService["getMatchPage"]>[0];
    const queues = query.data.queue;
    return withDisconnectAbort(request, reply, () =>
      !queues
        ? profiles.getMatchPage(region, params.data.puuid, query.data.start)
        : profiles.getMatchPage(
            region,
            params.data.puuid,
            query.data.start,
            queues.length === 1 ? queues[0]! : queues,
          ),
    );
  });

  app.setErrorHandler((err, _request, reply) => {
    if (isAbortError(err)) {
      if (reply.raw.destroyed || reply.raw.writableEnded) return;
      return reply.code(499).send({ error: "Request cancelled" });
    }
    if (err instanceof RiotApiError) {
      if (err.status === 404) return reply.code(404).send({ error: "Player not found" });
      if (err.status === 429) return reply.code(429).send({ error: "Riot rate limit hit, try again shortly" });
      return reply.code(502).send({ error: err.status === 401 || err.status === 403 ? "Riot API key is invalid or expired" : "Riot API error" });
    }
    return reply.send(err);
  });

  return app;
}
