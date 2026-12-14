// Sets a new password after the email OTP was verified. Forwards to the AHO backend
// endpoint described in docs/BACKEND_EMAIL_AUTH.md, authenticated with AHO_INTERNAL_KEY.
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

const schema = z.object({
  email: z.string().trim().email().max(254),
  proof: z.string().min(10).max(300),
  newPassword: z.string().min(8).max(128),
});

export const Route = createFileRoute("/api/auth/reset-password")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = schema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json({ ok: false, error: "بيانات غير صحيحة" }, 400);
        const email = parsed.data.email.toLowerCase();
        const { consumeProof, REVIEW_EMAIL } = await import("@/features/session/email-otp.server");
        if (email === REVIEW_EMAIL) return json({ ok: false, error: "تغيير كلمة المرور غير متاح لهذا الحساب" }, 403);
        if (!(await consumeProof(email, "reset", parsed.data.proof)))
          return json({ ok: false, error: "انتهت صلاحية التحقق، اطلب كود جديد" }, 400);
        const key = process.env["AHO_INTERNAL_KEY"];
        if (!key) return json({ ok: false, error: "خدمة تغيير كلمة المرور بتتفعّل حاليًا — حاول بعد شوية" }, 503);
        const res = await fetch("https://www.aho-eg.com/api/auth/password/reset-verified", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Internal-Key": key },
          body: JSON.stringify({ email, newPassword: parsed.data.newPassword, role: "rider" }),
        });
        const body = (await res.json().catch(() => null)) as { ok?: boolean; success?: boolean; code?: string; message?: string; error?: { code?: string; message?: string } | string } | null;
        if (res.status !== 204 && (!res.ok || !body || typeof body !== "object" || Array.isArray(body) || !Object.keys(body).length || body.ok === false || body.success === false)) {
          const nested = typeof body?.error === "object" ? body.error : null;
          const code = body?.code ?? nested?.code;
          if (code === "USER_NOT_FOUND") return json({ ok: false, code, error: "مفيش حساب مندوب بالإيميل ده. راجع البريد الإلكتروني" }, 404);
          if (res.status === 404 || res.status === 401) return json({ ok: false, error: "خدمة تغيير كلمة المرور بتتفعّل حاليًا — حاول بعد شوية" }, 503);
          return json({ ok: false, code, error: body?.message || nested?.message || (typeof body?.error === "string" ? body.error : "تعذر تغيير كلمة المرور") }, res.ok ? 400 : res.status);
        }
        return json({ ok: true });
      },
    },
  },
});
