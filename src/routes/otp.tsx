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
import { DEV_OTP_KEY } from "@/data/api/aho-data-source";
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
    ],
  }),
  component: OtpPage,
});

function OtpPage() {
  const { t } = useI18n();
  const { phone } = Route.useSearch();
  const { signIn } = useSession();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);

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
      navigate({ to: "/home", replace: true });
    },
    onError: (error) => toast.error(toAppError(error).message),
  });

  return (
    <AuthShell>
      <h1 className="text-2xl font-extrabold">{t("auth.otp")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("auth.otpDesc")}</p>
      {phone ? <p className="mt-1 text-sm font-semibold" dir="ltr">{phone}</p> : null}
      {devCode ? (
        <p className="mt-3 rounded-lg bg-accent/15 px-3 py-2 text-sm font-semibold text-accent-foreground">
          كود التحقق المؤقت من الخادم: <span dir="ltr">{devCode}</span>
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
        onClick={() => toast.success(t("auth.resend"))}
      >
        {t("auth.resend")}
      </Button>
      <Button
        variant="outline"
        className="mt-4 w-full"
        onClick={async () => {
          const { enterDemoMode } = await import("@/features/demo/demo-account");
          signIn(enterDemoMode());
          toast.success("تم الدخول بحساب تجريبي جاهز بالبيانات");
          navigate({ to: "/home", replace: true });
        }}
      >
        تخطي مؤقتًا (وضع تجربة)
      </Button>
    </AuthShell>
  );
}
