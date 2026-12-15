// Email OTP: POST sends a code through Resend, PUT verifies it.
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

const email = z.string().trim().email().max(254);
const purpose = z.enum(["register", "reset"]);
const sendSchema = z.object({ email, purpose });
const verifySchema = z.object({ email, purpose, code: z.string().trim().regex(/^\d{6}$/), token: z.string().min(10).max(300) });

// Wrong guesses per issued code; after the limit the code is dead and a new one must be requested.
const MAX_ATTEMPTS = 5;
const attempts = new Map<string, { count: number; exp: number }>();
function tokenKey(token: string) {
  const [, exp, sig] = token.split(".");
  return { key: sig ?? token, exp: Number(exp) || Date.now() + 600_000 };
}

export const Route = createFileRoute("/api/auth/otp")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = sendSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json({ ok: false, error: "البريد الإلكتروني غير صحيح" }, 400);
        const to = parsed.data.email.toLowerCase();
        const otp = await import("@/features/session/email-otp.server");
        // The store review account has fixed credentials; its password can never be reset publicly.
        if (to === otp.REVIEW_EMAIL) return json({ ok: false, error: "تغيير كلمة المرور غير متاح لهذا الحساب" }, 403);
        const code = otp.generateCode();
        const token = await otp.issueOtpToken(to, parsed.data.purpose, code);
        try {
          await otp.sendOtpEmail(to, code);
        } catch (e) {
          console.error("OTP email failed", e instanceof otp.DeliveryError ? { reason: e.reason, status: e.status } : { reason: "unknown" });
          return json({ ok: false, error: "تعذر إرسال كود التحقق على البريد" }, 502);
        }
        return json({ ok: true, data: { token, expiresInMinutes: otp.OTP_TTL_MINUTES } });
      },
      PUT: async ({ request }) => {
        const parsed = verifySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json({ ok: false, error: "الكود غير صحيح" }, 400);
        const { code, token } = parsed.data;
        const to = parsed.data.email.toLowerCase();
        const otp = await import("@/features/session/email-otp.server");
        const now = Date.now();
        for (const [k, v] of attempts) if (v.exp < now) attempts.delete(k);
        const { key, exp } = tokenKey(token);
        const entry = attempts.get(key) ?? { count: 0, exp };
        if (entry.count >= MAX_ATTEMPTS) {
          return json({ ok: false, error: "محاولات كتير غلط، اطلب كود جديد" }, 429);
        }
        const result = await otp.checkOtpToken(to, parsed.data.purpose, code, token);
        if (!result.ok) {
          entry.count += 1;
          attempts.set(key, entry);
          return json({ ok: false, error: result.error }, 400);
        }
        // A correct code can be used only once.
        attempts.set(key, { count: MAX_ATTEMPTS, exp });
        return json({ ok: true, data: { verified: true, proof: await otp.issueProof(to, parsed.data.purpose) } });
      },
    },
  },
});
