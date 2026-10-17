import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AuthShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dataSource } from "@/data";
import { toAppError } from "@/data/api/client";
import { useI18n } from "@/i18n/i18n-provider";

export const Route = createFileRoute("/forgot-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "استعادة كلمة المرور — مندوب أهو" },
      { name: "description", content: "استعد كلمة مرور حساب المندوب عبر كود تحقق على هاتفك." },
      { property: "og:title", content: "استعادة كلمة المرور — مندوب أهو" },
      { property: "og:description", content: "أرسل كود التحقق واستعد الوصول لحسابك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");

  const mutation = useMutation({
    mutationFn: () => dataSource.auth.requestPasswordReset({ phone }),
    onSuccess: () => navigate({ to: "/otp", search: { phone } }),
    onError: (error) => toast.error(toAppError(error).message),
  });

  return (
    <AuthShell>
      <h1 className="text-2xl font-extrabold">{t("auth.forgotTitle")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("auth.forgotDesc")}</p>

      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="phone">{t("auth.phone")}</Label>
          <Input
            id="phone"
            dir="ltr"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
        </div>
        <Button type="submit" className="h-12 w-full text-base" disabled={mutation.isPending}>
          {mutation.isPending ? t("common.loading") : t("auth.send")}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm">
        <Link to="/login" className="text-primary hover:underline">
          {t("auth.login")}
        </Link>
      </p>
    </AuthShell>
  );
}
