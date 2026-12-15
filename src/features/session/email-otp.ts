import { isReviewEmail } from "@/lib/review-email";
import { api } from "@/data/api/http";
import { forgotPasswordBody, resetPasswordBody, type ResetTarget } from "@/lib/password-reset";

type Receipt = { resendAfterSeconds?: number };

function checkDestination(target: ResetTarget) {
  if (target.kind === "email" && isReviewEmail(target.email)) {
    throw new Error("تغيير كلمة المرور غير متاح لهذا الحساب");
  }
}

/** The official API issues the code and checks it on /auth/register. */
export function requestRegistrationCode(raw: string) {
  const email = raw.trim().toLowerCase();
  checkDestination({ kind: "email", email });
  return api<Receipt>("/auth/request-otp", {
    method: "POST", body: JSON.stringify({ email, purpose: "register" }),
  });
}

export function requestResetCode(target: ResetTarget) {
  checkDestination(target);
  return api<Receipt>("/auth/forgot-password", {
    method: "POST", body: JSON.stringify(forgotPasswordBody(target)),
  });
}

export function resetWithCode(target: ResetTarget, code: string, password: string) {
  checkDestination(target);
  return api("/auth/reset-password", {
    method: "POST", body: JSON.stringify(resetPasswordBody(target, code, password)),
  });
}
