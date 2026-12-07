import { localizeText } from "@/i18n/localize-text";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { AuthShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { dataSource } from "@/data";
import { toAppError } from "@/data/api/client";
import { DEV_OTP_KEY, getOtpRequestMeta } from "@/data/api/aho-data-source";
import { localStore } from "@/lib/storage";
import { useI18n } from "@/i18n/i18n-provider";
import { useSession } from "@/features/session/session-context";

const searchSchema = z.object({ phone: z.string().optional() });

export const Route = createFileRoute("/otp")({
  ssr: false,
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "تأكيد رقم الهاتف — مندوب أهو" },
      { name: "description", content: "أدخل كود التحقق المرسل إلى هاتفك لتفعيل حساب المندوب." },
      { property: "og:title", content: "تأكيد رقم الهاتف — مندوب أهو" },
      { property: "og:description", content: "خطوة أخيرة لتفعيل حسابك كمندوب توصيل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OtpPage,
});

function OtpPage() {
  const { text, display } = useLocalizedText();
  const { t } = useI18n();
  const { phone } = Route.useSearch();
  const { signIn } = useSession();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const meta = getOtpRequestMeta();
  const maskedPhone = meta && (!phone || meta.phone === phone) ? meta.phoneMasked : undefined;

  // v4 resend hint: 60 seconds between OTP requests.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const resend = useMutation({
    mutationFn: () => dataSource.auth.requestOtp({ phone: phone ?? "" }),
    onSuccess: () => {
      setCooldown(getOtpRequestMeta()?.resendAfterSeconds ?? 60);
      toast.success(text("تم إرسال كود جديد"));
    },
    onError: (error) => toast.error(localizeText(toAppError(error).message)),
  });

  // Dev bypass: the backend echoes the code until an SMS provider is live.
  useEffect(() => {
    const saved = localStore.get<{ phone?: string; code?: string }>(DEV_OTP_KEY);
    if (!saved?.code) return;
    if (saved.phone && phone && saved.phone !== phone) return;
    setDevCode(saved.code);
    setCode(saved.code);
  }, [phone]);

  const mutation = useMutation({
    mutationFn: () => dataSource.auth.verifyOtp({ phone: phone ?? "", code }),
    onSuccess: (session) => {
      signIn(session);
      // A rider who is not verified yet must finish selfie + documents first.
      navigate({
        to: session.driver.documentsVerified ? "/home" : "/verification",
        replace: true,
      });
    },
    onError: (error) => toast.error(localizeText(toAppError(error).message)),
  });

  return (
    <AuthShell>
      <h1 className="text-2xl font-extrabold">{t("auth.otp")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("auth.otpDesc")}</p>
      {phone || maskedPhone ? (
        <p className="mt-1 text-sm font-semibold" dir="ltr">{maskedPhone ?? phone}</p>
      ) : null}
      {devCode ? (
        <p className="mt-3 rounded-lg bg-accent/15 px-3 py-2 text-sm font-semibold text-accent-foreground">
          {text("كود التحقق المؤقت من الخادم:")}{" "}<span dir="ltr">{display(devCode)}</span>
        </p>
      ) : null}



      <div className="mt-8 flex justify-center" dir="ltr">
        <InputOTP maxLength={6} value={code} onChange={setCode}>
          <InputOTPGroup>
            {Array.from({ length: 6 }, (_, i) => (
              <InputOTPSlot key={i} index={i} />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </div>

      <Button
        className="mt-8 h-12 w-full text-base"
        disabled={code.length !== 6 || mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        {mutation.isPending ? t("common.loading") : t("auth.verify")}
      </Button>
      <Button
        variant="ghost"
        className="mt-2 w-full"
        disabled={cooldown > 0 || resend.isPending || !phone}
        onClick={() => resend.mutate()}
      >
        {cooldown > 0 ? `${t("auth.resend")} (${cooldown})` : t("auth.resend")}
      </Button>
    </AuthShell>
  );
}
