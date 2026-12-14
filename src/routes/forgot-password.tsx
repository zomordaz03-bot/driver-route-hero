import { useResetCooldown } from "@/lib/use-reset-cooldown";
import { normalizeResetCode } from "@/lib/password-reset";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AuthShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n/i18n-provider";
import { resetPasswordWithProof, sendEmailOtp } from "@/features/session/email-otp";
import { EmailOtpStep } from "@/features/session/email-otp-step";
import { api, ApiError } from "@/data/api/http";
import { forgotPasswordBody, parseResetTarget, resetErrorText, resetPasswordBody, resetSentText, RESET_FIELD, type ResetTarget } from "@/lib/password-reset";

export const Route = createFileRoute("/forgot-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "استعادة كلمة المرور — مندوب أهو" },
      { name: "description", content: "استعد كلمة مرور حساب المندوب بكود تحقق يوصلك على بريدك الإلكتروني." },
      { property: "og:title", content: "استعادة كلمة المرور — مندوب أهو" },
      { property: "og:description", content: "اكتب بريدك، أكّد الكود، وعيّن كلمة مرور جديدة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { text, display } = useLocalizedText();
  const { t } = useI18n();
  const navigate = useNavigate();
  // Email keeps the rider email-OTP flow; a mobile number gets the code on WhatsApp (official /auth/forgot-password).
  const [step, setStep] = useState<"email" | "code" | "password" | "phone-code">("email");
  const [target, setTarget] = useState<ResetTarget | null>(null);
  const [phoneCode, setPhoneCode] = useState("");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [proof, setProof] = useState("");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const { cooldown, startCooldown } = useResetCooldown(email);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (busy || cooldown) return;
    const to = parseResetTarget(email);
    if (!to) return setError(text(RESET_FIELD.invalid));
    setTarget(to);
    if (to.kind === "phone") return void sendPhoneCode(to);
    setEmail(to.email);
    setBusy(true);
    try {
      const { token: next } = await sendEmailOtp(to.email, "reset");
      startCooldown();
      setToken(next);
      setStep("code");
    } catch (err) {
      setError(err instanceof Error ? err.message : text("تعذر إرسال الكود"));
    } finally {
      setBusy(false);
    }
  };

  const fail = (err: unknown, to: ResetTarget | null) => {
    const status = err instanceof ApiError ? err.status : 0;
    const reason = err instanceof ApiError ? err.serverCode ?? undefined : undefined;
    setError(text(resetErrorText(to, status, reason, err instanceof Error ? err.message : undefined)));
  };

  async function sendPhoneCode(to: ResetTarget) {
    if (busy || cooldown) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ resendAfterSeconds?: number }>("/auth/forgot-password", { method: "POST", body: JSON.stringify(forgotPasswordBody(to)) });
      startCooldown(result?.resendAfterSeconds);
      setPhoneCode("");
      setStep("phone-code");
    } catch (err) {
      fail(err, to);
    } finally {
      setBusy(false);
    }
  }

  const savePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!target) return setStep("email");
    if (!/^\d{6}$/.test(phoneCode)) return setError(text("اكتب الكود اللي وصلك على واتساب (6 أرقام)"));
    if (pass.length < 8) return setError(text("كلمة المرور لازم تكون 8 حروف أو أرقام على الأقل"));
    if (pass.length > 128) return setError(text("كلمة المرور لازم تكون 128 حرفًا أو أقل"));
    if (pass !== pass2) return setError(text("كلمتا المرور غير متطابقتين"));
    setBusy(true);
    try {
      await api("/auth/reset-password", { method: "POST", body: JSON.stringify(resetPasswordBody(target, phoneCode, pass)) });
      toast.success(text("تم تغيير كلمة المرور، سجّل دخولك بالكلمة الجديدة"));
      void navigate({ to: "/login", replace: true });
    } catch (err) {
      fail(err, target);
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (pass.length < 8) return setError(text("كلمة المرور لازم تكون 8 حروف أو أرقام على الأقل"));
    if (pass.length > 128) return setError(text("كلمة المرور لازم تكون 128 حرفًا أو أقل"));
    if (pass !== pass2) return setError(text("كلمتا المرور غير متطابقتين"));
    setBusy(true);
    try {
      await resetPasswordWithProof(email, proof, pass);
      toast.success(text("تم تغيير كلمة المرور، سجّل دخولك بالكلمة الجديدة"));
      void navigate({ to: "/login", replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : text("تعذر تغيير كلمة المرور"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h1 className="text-2xl font-extrabold">{t("auth.forgotTitle")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{text(RESET_FIELD.intro)}</p>

      {step === "email" && (
        <form className="mt-6 space-y-4" onSubmit={send}>
          <div className="space-y-1.5">
            <Label htmlFor="email">{t("auth.emailOrPhone")}</Label>
            <Input id="email" type="text" dir="ltr" inputMode="email" autoComplete="username" autoCapitalize="none" placeholder={RESET_FIELD.placeholder} disabled={busy} value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {error && <p className="text-sm font-medium text-destructive" role="alert">{display(error)}</p>}
          <Button type="submit" className="h-12 w-full text-base" disabled={busy || cooldown > 0}>
            {busy ? t("common.loading") : cooldown ? t("auth.send") + " (" + cooldown + ")" : t("auth.send")}
          </Button>
        </form>
      )}

      {step === "code" && (
        <EmailOtpStep
          email={email}
          purpose="reset"
          token={token}
          cooldown={cooldown}
          onToken={(next) => { setToken(next); startCooldown(); }}
          onBack={() => setStep("email")}
          onVerified={(p) => {
            setProof(p);
            setStep("password");
          }}
        />
      )}

      {step === "phone-code" && target && (
        <form className="mt-6 space-y-4" onSubmit={savePhone}>
          <p className="text-sm text-muted-foreground">{text(resetSentText(target))}</p>
          <div className="space-y-1.5">
            <Label htmlFor="phone-code">{text("كود واتساب")}</Label>
            <Input id="phone-code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="text-center tracking-widest" value={phoneCode} onChange={(e) => setPhoneCode(normalizeResetCode(e.target.value))} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone-new-password">{text("كلمة المرور الجديدة")}</Label>
            <Input id="phone-new-password" type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={128} value={pass} onChange={(e) => setPass(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone-new-password-2">{text("أكّد كلمة المرور")}</Label>
            <Input id="phone-new-password-2" type="password" dir="ltr" autoComplete="new-password" value={pass2} onChange={(e) => setPass2(e.target.value)} required />
          </div>
          {error && <p className="text-sm font-medium text-destructive" role="alert">{display(error)}</p>}
          <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
            {busy ? t("common.loading") : text("غيّر كلمة المرور")}
          </Button>
          <div className="flex flex-wrap justify-between gap-2">
            <Button type="button" variant="link" disabled={busy || cooldown > 0} onClick={() => void sendPhoneCode(target)}>{text("ابعت الكود تاني")}{cooldown > 0 && " (" + cooldown + ")"}</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => { setStep("email"); setError(null); setPass(""); setPass2(""); setPhoneCode(""); }}>{text("تعديل الإيميل أو الرقم")}</Button>
          </div>
        </form>
      )}

      {step === "password" && (
        <form className="mt-6 space-y-4" onSubmit={save}>
          <div className="space-y-1.5">
            <Label htmlFor="new-password">{text("كلمة المرور الجديدة")}</Label>
            <Input id="new-password" type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={128} value={pass} onChange={(e) => setPass(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-password-2">{text("أكّد كلمة المرور")}</Label>
            <Input id="new-password-2" type="password" dir="ltr" autoComplete="new-password" value={pass2} onChange={(e) => setPass2(e.target.value)} required />
          </div>
          {error && <p className="text-sm font-medium text-destructive" role="alert">{display(error)}</p>}
          <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
            {busy ? t("common.loading") : text("غيّر كلمة المرور")}
          </Button>
        </form>
      )}

      <p className="mt-4 text-center text-sm">
        <Link to="/login" className="text-primary hover:underline">
          {t("auth.login")}
        </Link>
      </p>
    </AuthShell>
  );
}
