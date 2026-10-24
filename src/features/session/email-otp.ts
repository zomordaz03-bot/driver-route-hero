// Client helpers for the email OTP step (code is sent by email via Resend).
export type OtpPurpose = "register" | "reset";

async function call<T>(url: string, method: "POST" | "PUT", body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; data?: T } | null;
  if (!res.ok || !data?.ok) throw new Error(data?.error || "حصلت مشكلة، حاول تاني");
  return data.data as T;
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export function sendEmailOtp(email: string, purpose: OtpPurpose) {
  return call<{ token: string }>("/api/auth/otp", "POST", { email: email.trim().toLowerCase(), purpose });
}

export function verifyEmailOtp(email: string, purpose: OtpPurpose, code: string, token: string) {
  return call<{ proof: string }>("/api/auth/otp", "PUT", { email: email.trim().toLowerCase(), purpose, code, token });
}

export function resetPasswordWithProof(email: string, proof: string, newPassword: string) {
  return call<unknown>("/api/auth/reset-password", "POST", { email: email.trim().toLowerCase(), proof, newPassword });
}
