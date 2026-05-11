import { Elysia } from "elysia";
import { FLUSH_INTERVAL_MS, TOP10_CACHE_TTL_SECONDS } from "@app/shared";
import { cache } from "../lib/memcached";
import { prisma } from "../lib/prisma";

const TOP10_KEY = "top10";

export const dirtyLinks = new Set<string>();

async function flushOnce() {
  const ids = [...dirtyLinks];
  dirtyLinks.clear();
  if (ids.length === 0) return { flushed: 0, totalDelta: 0 };

  let totalDelta = 0;
  for (const id of ids) {
    const raw = await cache.get(`clicks:${id}`);
    const delta = Number(raw);
    if (!Number.isFinite(delta) || delta <= 0) continue;
    try {
      await prisma.link.update({
        where: { id },
        data: { clicks: { increment: delta } },
      });
      await cache.del(`clicks:${id}`);
      totalDelta += delta;
    } catch (e) {
      console.error(`[flush] failed for link ${id}:`, e);
      dirtyLinks.add(id);
    }
  }
  await cache.del(TOP10_KEY);
  return { flushed: ids.length, totalDelta };
}

export function startFlushJob() {
  setInterval(async () => {
    const r = await flushOnce().catch((e) => {
      console.error("[flush] error:", e);
      return { flushed: 0, totalDelta: 0 };
    });
    if (r.flushed > 0) {
      console.log(`[flush] persisted clicks for ${r.flushed} link(s), total +${r.totalDelta}`);
    }
  }, FLUSH_INTERVAL_MS);
  console.log(`[flush] job started (every ${FLUSH_INTERVAL_MS}ms)`);
}

export const cacheAdminRoutes = new Elysia({ prefix: "/api/admin" })
  .get("/cache", async () => {
    const stats = await cache.stats();
    const hits = Number((await cache.get("metrics:hits")) ?? 0);
    const misses = Number((await cache.get("metrics:misses")) ?? 0);
    const total = hits + misses;

    const cachedTop10 = await cache.get(TOP10_KEY);
    let top10: { slug: string; url: string; clicks: number }[];
    let top10Source: "HIT" | "MISS";
    if (cachedTop10) {
      top10 = JSON.parse(cachedTop10);
      top10Source = "HIT";
    } else {
      top10 = await prisma.link.findMany({
        orderBy: { clicks: "desc" },
        take: 10,
        select: { slug: true, url: true, clicks: true },
      });
      await cache.set(TOP10_KEY, JSON.stringify(top10), TOP10_CACHE_TTL_SECONDS);
      top10Source = "MISS";
    }

    return {
      app: {
        hits,
        misses,
        total,
        hitRate: total > 0 ? Number(((hits / total) * 100).toFixed(1)) : 0,
      },
      top10,
      top10Source,
      memcached: {
        curr_items: stats.curr_items,
        total_items: stats.total_items,
        bytes: stats.bytes,
        get_hits: stats.get_hits,
        get_misses: stats.get_misses,
        cmd_get: stats.cmd_get,
        cmd_set: stats.cmd_set,
        uptime: stats.uptime,
        version: stats.version,
      },
    };
  })
  .post("/cache/flush-now", async () => ({ ok: true, ...(await flushOnce()) }))
  .post("/cache/reset-metrics", async () => {
    await cache.del("metrics:hits");
    await cache.del("metrics:misses");
    return { ok: true };
  });
