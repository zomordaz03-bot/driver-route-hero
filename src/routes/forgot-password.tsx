import { useResetCooldown } from "@/lib/use-reset-cooldown";
import { normalizeResetCode } from "@/lib/password-reset";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { AuthHero, AuthShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n/i18n-provider";
import { requestResetCode, resetWithCode } from "@/features/session/email-otp";
import { ApiError } from "@/data/api/http";
import { parseResetTarget, resetErrorText, resetSentText, RESET_FIELD, type ResetTarget } from "@/lib/password-reset";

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
  const [step, setStep] = useState<"email" | "code">("email");
  const [target, setTarget] = useState<ResetTarget | null>(null);
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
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
    await sendCode(to);
  };

  const fail = (err: unknown, to: ResetTarget | null) => {
    const status = err instanceof ApiError ? err.status : 0;
    const reason = err instanceof ApiError ? err.serverCode ?? undefined : undefined;
    setError(text(resetErrorText(to, status, reason, err instanceof Error ? err.message : undefined)));
  };

  async function sendCode(to: ResetTarget) {
    if (busy || cooldown) return;
    setBusy(true);
    setError(null);
    try {
      const result = await requestResetCode(to);
      startCooldown(result?.resendAfterSeconds);
      setCode("");
      setStep("code");
    } catch (err) {
      fail(err, to);
    } finally {
      setBusy(false);
    }
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (busy) return;
    if (!target) return setStep("email");
    if (!/^\d{6}$/.test(code)) return setError(text("اكتب الكود المكوّن من 6 أرقام"));
    if (pass.length < 8) return setError(text("كلمة المرور لازم تكون 8 حروف أو أرقام على الأقل"));
    if (pass.length > 128) return setError(text("كلمة المرور لازم تكون 128 حرفًا أو أقل"));
    if (pass !== pass2) return setError(text("كلمتا المرور غير متطابقتين"));
    setBusy(true);
    try {
      await resetWithCode(target, code, pass);
      toast.success(text("تم تغيير كلمة المرور، سجّل دخولك بالكلمة الجديدة"));
      void navigate({ to: "/login", replace: true });
    } catch (err) {
      fail(err, target);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <AuthHero icon={<KeyRound className="size-6" />} title={t("auth.forgotTitle")} subtitle={text(RESET_FIELD.intro)} />

      {step === "email" && (
        <form className="auth-tech-card space-y-4" onSubmit={send}>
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

      {step === "code" && target && (
        <form className="auth-tech-card space-y-4" onSubmit={save}>
          <p className="text-sm text-muted-foreground">{text(resetSentText(target))}</p>
          <div className="space-y-1.5">
            <Label htmlFor="code">{text(target.kind === "phone" ? "كود واتساب" : "كود التحقق")}</Label>
            <Input id="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="text-center tracking-widest" value={code} onChange={(e) => setCode(normalizeResetCode(e.target.value))} required />
          </div>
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
          <div className="flex flex-wrap justify-between gap-2">
            <Button type="button" variant="link" disabled={busy || cooldown > 0} onClick={() => void sendCode(target)}>{text("ابعت الكود تاني")}{cooldown > 0 && " (" + cooldown + ")"}</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => { setStep("email"); setError(null); setPass(""); setPass2(""); setCode(""); }}>{text("تعديل الإيميل أو الرقم")}</Button>
          </div>
        </form>
      )}

      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="font-semibold text-primary hover:underline">
          {t("auth.login")}
        </Link>
      </p>
    </AuthShell>
  );
}
