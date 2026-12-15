import { normalizeResetCode } from "@/lib/password-reset";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestRegistrationCode } from "./email-otp";

/** Registration checks the code on the same request that creates the account. */
export function EmailOtpStep({
  email, onCode, onResent, onBack, busy, cooldown,
}: {
  email: string;
  onCode: (code: string) => void;
  onResent: (seconds?: number) => void;
  onBack: () => void;
  busy: boolean;
  cooldown: number;
}) {
  const { text, display } = useLocalizedText();
  const [code, setCode] = useState("");
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (pending) return;
    const clean = normalizeResetCode(code);
    if (!/^\d{6}$/.test(clean)) return setError(text("اكتب الكود المكوّن من 6 أرقام"));
    onCode(clean);
  };

  const resend = async () => {
    if (pending || cooldown) return;
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      const receipt = await requestRegistrationCode(email);
      setCode("");
      onResent(receipt?.resendAfterSeconds);
      setInfo(text("بعتنا كود جديد على بريدك"));
    } catch (err) {
      setError(err instanceof Error ? err.message : text("تعذر إرسال الكود"));
    } finally {
      setResending(false);
    }
  };

  const pending = busy || resending;
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <div className="flex justify-center">
        <div className="rounded-2xl bg-muted p-3">
          <MailCheck className="h-6 w-6 text-primary" />
        </div>
      </div>
      <h2 className="text-center text-lg font-bold">{text("تأكيد البريد الإلكتروني")}</h2>
      <p className="text-center text-sm text-muted-foreground">
        {text("بعتنا كود من 6 أرقام على")}{" "}<span dir="ltr" className="font-semibold">{display(email)}</span>
      </p>
      <Input
        aria-label={text("كود التحقق")}
        dir="ltr"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="______"
        value={code}
        onChange={(e) => setCode(normalizeResetCode(e.target.value))}
        className="h-14 text-center text-2xl tracking-[0.5em]"
      />
      {error && <p className="text-sm font-medium text-destructive" role="alert">{display(error)}</p>}
      {info && <p className="text-sm text-primary">{display(info)}</p>}
      <Button type="submit" className="h-12 w-full text-base" disabled={pending}>
        {pending ? text("جارٍ التأكيد...") : text("تأكيد الكود")}
      </Button>
      <div className="flex justify-between text-sm">
        <button type="button" disabled={pending} onClick={onBack} className="text-muted-foreground hover:underline">{text("تعديل البريد")}</button>
        <button type="button" onClick={resend} disabled={pending || cooldown > 0} className="font-semibold text-primary hover:underline">
          {resending ? text("جارٍ الإرسال...") : text("مجاش الكود؟ ابعت تاني")}{cooldown > 0 && " (" + cooldown + ")"}
        </button>
      </div>
    </form>
  );
}
