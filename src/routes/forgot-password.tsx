import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AuthShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n/i18n-provider";
import { isEmail, resetPasswordWithProof, sendEmailOtp } from "@/features/session/email-otp";
import { EmailOtpStep } from "@/features/session/email-otp-step";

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
  const [step, setStep] = useState<"email" | "code" | "password">("email");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [proof, setProof] = useState("");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isEmail(email)) return setError(text("البريد الإلكتروني غير صحيح. مثال: name@example.com"));
    setBusy(true);
    try {
      const { token: next } = await sendEmailOtp(email, "reset");
      setToken(next);
      setStep("code");
    } catch (err) {
      setError(err instanceof Error ? err.message : text("تعذر إرسال الكود"));
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (pass.length < 6) return setError(text("كلمة المرور لازم تكون 6 حروف أو أرقام على الأقل"));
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
      <p className="mt-1 text-sm text-muted-foreground">{t("auth.forgotDesc")}</p>

      {step === "email" && (
        <form className="mt-6 space-y-4" onSubmit={send}>
          <div className="space-y-1.5">
            <Label htmlFor="email">{t("auth.email")}</Label>
            <Input id="email" type="email" dir="ltr" inputMode="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {error && <p className="text-sm font-medium text-destructive" role="alert">{display(error)}</p>}
          <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
            {busy ? t("common.loading") : t("auth.send")}
          </Button>
        </form>
      )}

      {step === "code" && (
        <EmailOtpStep
          email={email}
          purpose="reset"
          token={token}
          onToken={setToken}
          onBack={() => setStep("email")}
          onVerified={(p) => {
            setProof(p);
            setStep("password");
          }}
        />
      )}

      {step === "password" && (
        <form className="mt-6 space-y-4" onSubmit={save}>
          <div className="space-y-1.5">
            <Label htmlFor="new-password">{text("كلمة المرور الجديدة")}</Label>
            <Input id="new-password" type="password" dir="ltr" autoComplete="new-password" minLength={6} maxLength={128} value={pass} onChange={(e) => setPass(e.target.value)} required />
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
