import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { DRIVER_PRIVACY_URL, DRIVER_TERMS_URL } from "@/lib/legal-links";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AhoLogo } from "@/components/common/aho-logo";
import { AuthShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toAppError } from "@/data/api/client";
import { useSession } from "@/features/session/session-context";
import { useI18n } from "@/i18n/i18n-provider";
import { ahoDataSource, IncompleteRiderError } from "@/data/api/aho-data-source";
import { ApiError } from "@/data/api/http";
import { localStore } from "@/lib/storage";


export const Route = createFileRoute("/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "تسجيل دخول المندوب — مندوب أهو" },
      { name: "description", content: "سجّل دخولك بحساب المندوب لبدء استقبال طلبات التوصيل." },
      { property: "og:title", content: "تسجيل دخول المندوب — مندوب أهو" },
      { property: "og:description", content: "ادخل ببريدك الإلكتروني وكلمة المرور لبدء العمل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { signIn } = useSession();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const mutation = useMutation({
    mutationFn: async () => {
      // Every account, including Google Play review, authenticates on the live service.
      const session = await ahoDataSource.auth.login({ email: email.trim().toLowerCase(), password });
      localStore.remove("driver.useMockData");
      return session;
    },
    onSuccess: (session) => {
      queryClient.clear();
      signIn(session);
      toast.success("تم تسجيل الدخول بنجاح");
      // Pending admin review never blocks the app; orders stay locked until activation.
      navigate({ to: "/home", replace: true });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.serverCode === "PASSWORD_NOT_SET") {
        toast.info("حسابك لسه ملوش كلمة مرور. استخدم نسيت كلمة المرور لتعيين كلمة جديدة.");
        void navigate({ to: "/forgot-password" });
        return;
      }
      if (error instanceof IncompleteRiderError) {
        toast.info(error.message, { duration: 10_000 });
        navigate({ to: "/register", replace: true });
        return;
      }
      toast.error(toAppError(error).message);
    },
  });

  return (
    <AuthShell>
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <AhoLogo className="h-14" />

        <h1 className="text-2xl font-extrabold">{t("auth.login")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("auth.loginDesc")}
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
          <Label htmlFor="email">{t("auth.email")}</Label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">{t("auth.password")}</Label>
          <Input
            id="password"
            type="password"
            dir="ltr"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
        </div>
        <Button type="submit" className="h-12 w-full text-base" disabled={mutation.isPending}>
          {mutation.isPending ? t("common.loading") : t("auth.login")}
        </Button>
      </form>

      <div className="mt-2 text-left">
        <Link to="/forgot-password" className="text-sm text-muted-foreground hover:underline">
          {t("auth.forgot")}
        </Link>
      </div>

      <div className="mt-4 flex flex-col items-center gap-3 text-sm">
        <p className="text-muted-foreground">
          {t("auth.noAccount")}{" "}
          <Link to="/register" className="font-semibold text-primary hover:underline">
            {t("auth.registerNow")}
          </Link>
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
          <a href={DRIVER_PRIVACY_URL} target="_blank" rel="noreferrer" className="hover:underline">
            سياسة الخصوصية
          </a>
          <span aria-hidden="true">·</span>
          <a href={DRIVER_TERMS_URL} target="_blank" rel="noreferrer" className="hover:underline">
            شروط الاستخدام
          </a>
        </div>
      </div>
    </AuthShell>
  );
}
