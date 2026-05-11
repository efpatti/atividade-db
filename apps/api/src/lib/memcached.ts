import memjs from "memjs";

const host = process.env.MEMCACHED_HOST ?? "localhost:11211";

const g = globalThis as unknown as { mc?: memjs.Client };
const mc = g.mc ?? memjs.Client.create(host, { retries: 1, timeout: 1 });
if (process.env.NODE_ENV !== "production") g.mc = mc;

type StatsCb = (cb: (err: Error | null, server: unknown, stats: Record<string, string>) => void) => void;

export const cache = {
  async get(key: string): Promise<string | null> {
    const { value } = await mc.get(key);
    return value ? value.toString("utf-8") : null;
  },
  async set(key: string, value: string, ttl = 0): Promise<void> {
    await mc.set(key, value, { expires: ttl });
  },
  async del(key: string): Promise<void> {
    await mc.delete(key);
  },
  async incr(key: string, ttl = 0): Promise<number> {
    const { value } = await mc.increment(key, 1, { initial: 1, expires: ttl });
    return Number(value ?? 1);
  },
  stats(): Promise<Record<string, string>> {
    return new Promise((resolve) => {
      const merged: Record<string, string> = {};
      const timer = setTimeout(() => resolve(merged), 500);
      (mc.stats as unknown as StatsCb)((err, _server, stats) => {
        clearTimeout(timer);
        if (!err && stats) {
          for (const [k, v] of Object.entries(stats)) merged[k] = String(v);
        }
        resolve(merged);
      });
    });
  },
};
