// Stateless email OTP (server-only). The code hash + expiry are signed with
// OTP_SECRET into a token the client returns on verify, so no database is needed.
export const OTP_TTL_MINUTES = 10;
export const REVIEW_EMAIL = "driver-review@aho-eg.com";
export type OtpPurpose = "register" | "reset";

const enc = new TextEncoder();

async function hmac(data: string) {
  const secret = process.env["OTP_SECRET"];
  if (!secret) throw new Error("OTP_SECRET is not configured");
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function generateCode() {
  const values = crypto.getRandomValues(new Uint32Array(1));
  const n = (values[0] ?? 0) % 1_000_000;
  return n.toString().padStart(6, "0");
}

/** token = `${purpose}.${expiresAtMs}.${hmac(email|purpose|exp|code)}` */
export async function issueOtpToken(email: string, purpose: OtpPurpose, code: string, now = Date.now()) {
  const exp = now + OTP_TTL_MINUTES * 60_000;
  const sig = await hmac(`${email.toLowerCase()}|${purpose}|${exp}|${code}`);
  return `${purpose}.${exp}.${sig}`;
}

export type VerifyResult = { ok: true } | { ok: false; error: string };

export async function checkOtpToken(email: string, purpose: OtpPurpose, code: string, token: string, now = Date.now()): Promise<VerifyResult> {
  const [p, expRaw, sig] = token.split(".");
  const exp = Number(expRaw);
  if (p !== purpose || !sig || !Number.isFinite(exp)) return { ok: false, error: "اطلب كود جديد الأول" };
  if (exp < now) return { ok: false, error: "الكود انتهت صلاحيته، اطلب كود جديد" };
  const expected = await hmac(`${email.toLowerCase()}|${purpose}|${exp}|${code}`);
  return safeEqual(expected, sig) ? { ok: true } : { ok: false, error: "الكود غير صحيح" };
}

/** Proof that the email was verified, valid 10 minutes, single use (used for password reset). */
export async function issueProof(email: string, purpose: OtpPurpose, now = Date.now()) {
  const exp = now + 10 * 60_000;
  return `${exp}.${await hmac(`proof|${email.toLowerCase()}|${purpose}|${exp}`)}`;
}

export async function checkProof(email: string, purpose: OtpPurpose, proof: string, now = Date.now()) {
  const [expRaw, sig] = proof.split(".");
  const exp = Number(expRaw);
  if (!sig || !Number.isFinite(exp) || exp < now) return false;
  return safeEqual(await hmac(`proof|${email.toLowerCase()}|${purpose}|${exp}`), sig);
}

// Proofs already spent, kept until they expire so a proof works only once.
const spentProofs = new Map<string, number>();

/** Validates a proof and marks it used; a second submission of the same proof fails. */
export async function consumeProof(email: string, purpose: OtpPurpose, proof: string, now = Date.now()) {
  for (const [k, exp] of spentProofs) if (exp < now) spentProofs.delete(k);
  if (spentProofs.has(proof)) return false;
  if (!(await checkProof(email, purpose, proof, now))) return false;
  spentProofs.set(proof, Number(proof.split(".")[0]));
  return true;
}

export function otpEmailHtml(code: string, minutes: number) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="margin:0;background:#ffffff;font-family:Tahoma,Arial,sans-serif;color:#0f172a;">
    <div style="max-width:480px;margin:0 auto;padding:32px 24px;">
      <h1 style="margin:0 0 4px;font-size:26px;color:#1D4ED8;">AHO</h1>
      <p style="margin:0 0 24px;font-size:12px;letter-spacing:3px;color:#F59E0B;font-weight:bold;">ALL HOME ORDERS</p>
      <h2 style="margin:0 0 8px;font-size:18px;">كود التحقق الخاص بك</h2>
      <p style="margin:0 0 20px;font-size:14px;color:#475569;">استخدم الكود ده لإكمال الدخول إلى حسابك.</p>
      <div style="font-size:34px;font-weight:bold;letter-spacing:10px;text-align:center;background:#f1f5f9;border-radius:14px;padding:18px 0;direction:ltr;">${code}</div>
      <p style="margin:20px 0 0;font-size:13px;color:#64748b;">الكود صالح لمدة ${minutes} دقائق. لو مش إنت اللي طلبته، تجاهل الرسالة دي.</p>
    </div>
  </body>
</html>`;
}

export class DeliveryError extends Error {
  constructor(readonly reason: "configuration" | "rejected" | "unavailable" | "unconfirmed", readonly status?: number) {
    super("OTP delivery " + reason);
  }
}

export async function sendOtpEmail(to: string, code: string) {
  // The connector key is NOT a Resend API token. Pick one transport before sending.
  const direct = process.env["RESEND_DIRECT_API_KEY"]?.trim();
  const gateway = process.env["LOVABLE_API_KEY"]?.trim();
  const connection = process.env["RESEND_API_KEY"]?.trim();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Idempotency-Key": "rider-otp-" + crypto.randomUUID(),
  };
  let url: string;
  if (direct) {
    url = "https://api.resend.com/emails";
    headers["Authorization"] = "Bearer " + direct;
  } else {
    if (!gateway || !connection) throw new DeliveryError("configuration");
    url = "https://connector-gateway.lovable.dev/resend/emails";
    headers["Authorization"] = "Bearer " + gateway;
    headers["X-Connection-Api-Key"] = connection;
  }
  const body = JSON.stringify({
    from: "AHO Driver <noreply@aho-eg.com>", to: [to],
    subject: "كود التحقق الخاص بك في أهو", html: otpEmailHtml(code, OTP_TTL_MINUTES),
    text: "كود التحقق الخاص بك في أهو " + code + " صالح لمدة " + OTP_TTL_MINUTES + " دقائق.",
  });
  // Only direct Resend guarantees idempotency. Never switch senders or retry
  // an ambiguous connector response that may have already delivered a code.
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(url, {
      method: "POST", headers, body, signal: AbortSignal.timeout(8000), redirect: "error",
    }).catch(() => null);
    if (!response || response.status >= 500) {
      if (direct && attempt === 0) {
        await new Promise(resolve => setTimeout(resolve, 350));
        continue;
      }
      throw new DeliveryError("unavailable", response?.status);
    }
    if (!response.ok) throw new DeliveryError("rejected", response.status);
    const result = await response.json().catch(() => null);
    const id = result?.id ?? result?.data?.id;
    if (result?.error || result?.success === false || result?.ok === false || typeof id !== "string" || !id.trim()) {
      throw new DeliveryError("unconfirmed", response.status);
    }
    return;
  }
}
