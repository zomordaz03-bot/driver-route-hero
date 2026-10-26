// Email OTP: POST sends a code through Resend, PUT verifies it.
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

const email = z.string().trim().email().max(254);
const purpose = z.enum(["register", "reset"]);
const sendSchema = z.object({ email, purpose });
const verifySchema = z.object({ email, purpose, code: z.string().trim().regex(/^\d{6}$/), token: z.string().min(10).max(300) });

export const Route = createFileRoute("/api/auth/otp")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = sendSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json({ ok: false, error: "البريد الإلكتروني غير صحيح" }, 400);
        const to = parsed.data.email.toLowerCase();
        const otp = await import("@/features/session/email-otp.server");
        // Google Play review account: fixed code, auto-filled in the app, no email sent (reset only).
        const isReview = parsed.data.purpose === "reset" && to === otp.REVIEW_EMAIL;
        const code = isReview ? otp.REVIEW_OTP : otp.generateCode();
        const token = await otp.issueOtpToken(to, parsed.data.purpose, code);
        if (isReview) return json({ ok: true, data: { token, expiresInMinutes: otp.OTP_TTL_MINUTES, autofillCode: code } });
        try {
          await otp.sendOtpEmail(to, code);
        } catch (e) {
          console.error("OTP email failed", e);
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
        const result = await otp.checkOtpToken(to, parsed.data.purpose, code, token);
        if (!result.ok) return json({ ok: false, error: result.error }, 400);
        return json({ ok: true, data: { verified: true, proof: await otp.issueProof(to, parsed.data.purpose) } });
      },
    },
  },
});
