import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AhoLogo } from "@/components/common/aho-logo";
import { AuthShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dataSource } from "@/data";
import { toAppError } from "@/data/api/client";
import { useSession } from "@/features/session/session-context";
import { useI18n } from "@/i18n/i18n-provider";


export const Route = createFileRoute("/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "تسجيل دخول المندوب — مندوب أهو" },
      { name: "description", content: "سجّل دخولك بحساب المندوب لبدء استقبال طلبات التوصيل." },
      { property: "og:title", content: "تسجيل دخول المندوب — مندوب أهو" },
      { property: "og:description", content: "ادخل برقم هاتفك وكلمة المرور لبدء العمل." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { signIn } = useSession();
  const [phone, setPhone] = useState("");

  const mutation = useMutation({
    mutationFn: () => dataSource.auth.requestOtp({ phone }),
    onSuccess: () => {
      toast.success("تم إرسال كود التحقق إلى هاتفك");
      navigate({ to: "/otp", search: { phone }, replace: true });
    },
    onError: (error) => toast.error(toAppError(error).message),
  });

  return (
    <AuthShell>
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <AhoLogo className="h-14" />

        <h1 className="text-2xl font-extrabold">{t("auth.login")}</h1>
        <p className="text-sm text-muted-foreground">
          أدخل رقم هاتف المندوب المسجّل وسنرسل لك كود تحقق.
        </p>
      </div>

      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="phone">{t("auth.phone")}</Label>
          <Input
            id="phone"
            inputMode="tel"
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01xxxxxxxxx"
            required
          />
        </div>
        <Button type="submit" className="h-12 w-full text-base" disabled={mutation.isPending}>
          {mutation.isPending ? t("common.loading") : "إرسال كود التحقق"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full text-base"
          onClick={async () => {
            const { mockDataSource } = await import("@/data/mock/mock-data-source");
            const session = await mockDataSource.auth.verifyOtp({ phone, code: "000000" });
            signIn(session);
            toast.success("تم الدخول بوضع التجربة");
            navigate({ to: "/home", replace: true });
          }}
        >
          تخطي مؤقتًا (وضع تجربة)
        </Button>
      </form>

      <div className="mt-4 flex flex-col items-center gap-3 text-sm">
        <p className="text-muted-foreground">
          {t("auth.noAccount")}{" "}
          <Link to="/register" className="font-semibold text-primary hover:underline">
            {t("auth.register")}
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
