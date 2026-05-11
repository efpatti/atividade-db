import { randomBytes } from "node:crypto";
import { Elysia, t } from "elysia";
import {
  OTP_MAX_ATTEMPTS,
  OTP_RATE_LIMIT_TTL_SECONDS,
  OTP_TTL_SECONDS,
} from "@app/shared";
import { cache } from "../lib/memcached";
import { sendOtpEmail } from "../lib/mailer";
import { prisma } from "../lib/prisma";

const SESSION_COOKIE = "sid";
const SESSION_TTL_DAYS = 7;

const otpKey = (email: string) => `otp:${email.toLowerCase()}`;
const attemptsKey = (email: string) => `otp:attempts:${email.toLowerCase()}`;

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function findSession(token: string | undefined) {
  if (!token) return null;
  const s = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });
  return s && s.expiresAt > new Date() ? s : null;
}

export const authRoutes = new Elysia({ prefix: "/auth" })
  .post(
    "/send-otp",
    async ({ body, set }) => {
      const attempts = await cache.incr(
        attemptsKey(body.email),
        OTP_RATE_LIMIT_TTL_SECONDS,
      );
      if (attempts > OTP_MAX_ATTEMPTS) {
        set.status = 429;
        return { ok: false, error: "Too many OTP requests. Try again in 15 minutes." };
      }
      const code = generateOtp();
      await cache.set(otpKey(body.email), code, OTP_TTL_SECONDS);

      const mailer = process.env.MAILER ?? "console";
      if (mailer === "smtp") {
        try {
          await sendOtpEmail(body.email, code);
        } catch (err) {
          console.error(`[OTP] SMTP send failed for ${body.email}:`, err);
          set.status = 502;
          return { ok: false, error: "Failed to send code. Try again." };
        }
        console.log(`[OTP] sent via SMTP to ${body.email} (TTL ${OTP_TTL_SECONDS}s)`);
        return { ok: true };
      }

      console.log(`\n[OTP] code for ${body.email}: ${code} (TTL ${OTP_TTL_SECONDS}s)\n`);
      return { ok: true, devCode: code };
    },
    { body: t.Object({ email: t.String({ format: "email" }) }) },
  )
  .post(
    "/verify-otp",
    async ({ body, cookie, set }) => {
      const stored = await cache.get(otpKey(body.email));
      if (!stored || stored !== body.code) {
        await cache.incr(attemptsKey(body.email), OTP_RATE_LIMIT_TTL_SECONDS);
        set.status = 401;
        return { ok: false, error: "Invalid or expired code." };
      }
      await cache.del(otpKey(body.email));
      await cache.del(attemptsKey(body.email));

      const user = await prisma.user.upsert({
        where: { email: body.email.toLowerCase() },
        update: { emailVerified: true },
        create: { email: body.email.toLowerCase(), emailVerified: true },
      });
      const token = randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
      await prisma.session.create({ data: { userId: user.id, token, expiresAt } });

      cookie[SESSION_COOKIE]!.set({
        value: token,
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        expires: expiresAt,
      });
      return { ok: true, userId: user.id };
    },
    {
      body: t.Object({
        email: t.String({ format: "email" }),
        code: t.String({ minLength: 6, maxLength: 6 }),
      }),
    },
  )
  .get("/me", async ({ cookie, set }) => {
    const s = await findSession(cookie[SESSION_COOKIE]?.value as string | undefined);
    if (!s) {
      set.status = 401;
      return { authenticated: false as const };
    }
    return {
      authenticated: true as const,
      user: { id: s.user.id, email: s.user.email },
    };
  })
  .post("/logout", async ({ cookie }) => {
    const token = cookie[SESSION_COOKIE]?.value as string | undefined;
    if (token) await prisma.session.deleteMany({ where: { token } });
    cookie[SESSION_COOKIE]?.remove();
    return { ok: true };
  });

export const requireAuth = new Elysia({ name: "requireAuth" })
  .derive({ as: "scoped" }, async ({ cookie, set }) => {
    const s = await findSession(cookie[SESSION_COOKIE]?.value as string | undefined);
    if (!s) {
      set.status = 401;
      throw new Error("Unauthorized");
    }
    return { userId: s.userId, userEmail: s.user.email };
  });
