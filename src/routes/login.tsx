import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Truck } from "lucide-react";
import { AuthShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dataSource } from "@/data";
import { toAppError } from "@/data/api/client";
import { useI18n } from "@/i18n/i18n-provider";
import { useSession } from "@/features/session/session-context";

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
  const { signIn } = useSession();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const mutation = useMutation({
    mutationFn: () => dataSource.auth.login({ phone, password }),
    onSuccess: (session) => {
      signIn(session);
      navigate({ to: "/home", replace: true });
    },
    onError: (error) => toast.error(toAppError(error).message),
  });

  return (
    <AuthShell>
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <Truck className="size-8" />
        </div>
        <h1 className="text-2xl font-extrabold">{t("auth.login")}</h1>
        <p className="text-sm text-muted-foreground">{t("auth.loginDesc")}</p>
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
        <div className="space-y-1.5">
          <Label htmlFor="password">{t("auth.password")}</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <Button type="submit" className="h-12 w-full text-base" disabled={mutation.isPending}>
          {mutation.isPending ? t("common.loading") : t("auth.login")}
        </Button>
      </form>

      <div className="mt-4 flex flex-col items-center gap-3 text-sm">
        <Link to="/forgot-password" className="text-primary hover:underline">
          {t("auth.forgot")}
        </Link>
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
