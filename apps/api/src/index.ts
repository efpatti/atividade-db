import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { authRoutes } from "./features/auth";
import { linkRoutes } from "./features/links";
import { cacheAdminRoutes, startFlushJob } from "./features/cache-admin";

const port = Number(process.env.API_PORT ?? 3000);
const origin = process.env.WEB_ORIGIN ?? "http://localhost:5173";

export const app = new Elysia()
  .use(cors({ origin, credentials: true }))
  .get("/health", () => ({ ok: true }))
  .use(authRoutes)
  .use(linkRoutes)
  .use(cacheAdminRoutes)
  .listen(port);

startFlushJob();

console.log(`API ready at http://localhost:${port}`);
console.log(`CORS allowed origin: ${origin}`);

export type App = typeof app;
