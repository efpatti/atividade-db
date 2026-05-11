import { Elysia, t } from "elysia";
import { nanoid } from "nanoid";
import { LINK_CACHE_TTL_SECONDS } from "@app/shared";
import { cache } from "../lib/memcached";
import { prisma } from "../lib/prisma";
import { requireAuth } from "./auth";
import { dirtyLinks } from "./cache-admin";

type CachedLink = { id: string; url: string; userId: string };

export const linkRoutes = new Elysia()
  .group("/api/links", (app) =>
    app
      .use(requireAuth)
      .get("/", async ({ userId }) => ({
        links: await prisma.link.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          select: { id: true, slug: true, url: true, clicks: true, createdAt: true },
        }),
      }))
      .post(
        "/",
        async ({ body, userId }) => ({
          link: await prisma.link.create({
            data: {
              slug: body.slug?.trim() || nanoid(7),
              url: body.url,
              userId,
            },
          }),
        }),
        {
          body: t.Object({
            url: t.String({ format: "uri" }),
            slug: t.Optional(t.String({ minLength: 3, maxLength: 32 })),
          }),
        },
      ),
  )
  .get("/r/:slug", async ({ params, set, redirect }) => {
    const t0 = performance.now();

    let link: CachedLink;
    let cacheStatus: "HIT" | "MISS";

    const cachedRaw = await cache.get(`link:${params.slug}`);
    if (cachedRaw) {
      link = JSON.parse(cachedRaw) as CachedLink;
      cacheStatus = "HIT";
    } else {
      const dbLink = await prisma.link.findUnique({ where: { slug: params.slug } });
      if (!dbLink) {
        set.status = 404;
        return { error: "Not found" };
      }
      link = { id: dbLink.id, url: dbLink.url, userId: dbLink.userId };
      await cache.set(`link:${params.slug}`, JSON.stringify(link), LINK_CACHE_TTL_SECONDS);
      cacheStatus = "MISS";
    }

    await cache.incr(`clicks:${link.id}`);
    dirtyLinks.add(link.id);
    await cache.incr(cacheStatus === "HIT" ? "metrics:hits" : "metrics:misses");

    const ms = (performance.now() - t0).toFixed(1);
    set.headers["x-cache"] = cacheStatus;
    set.headers["x-response-ms"] = ms;
    console.log(`[${cacheStatus}] /r/${params.slug} ${ms}ms`);

    return redirect(link.url, 302);
  });
