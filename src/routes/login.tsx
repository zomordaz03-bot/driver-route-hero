import { localizeText } from "@/i18n/localize-text";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, KeyRound, Mail, ShieldCheck } from "lucide-react";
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
import { SocialLoginButtons } from "@/features/session/social-login-buttons";
import type { Session } from "@/data/types";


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
  const { text } = useLocalizedText();
  const { t, dir } = useI18n();
  const navigate = useNavigate();
  const { signIn } = useSession();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const openApp = (session: Session) => {
    queryClient.clear();
    signIn(session);
    toast.success(text("تم تسجيل الدخول بنجاح"));
    // Pending admin review never blocks the app; orders stay locked until activation.
    navigate({ to: "/home", replace: true });
  };

  const mutation = useMutation({
    mutationFn: async () => {
      // Every account, including Google Play review, authenticates on the live service.
      const session = await ahoDataSource.auth.login({ identifier: email, password });
      localStore.remove("driver.useMockData");
      return session;
    },
    onSuccess: (session) => openApp(session),
    onError: (error) => {
      if (error instanceof ApiError && error.serverCode === "PASSWORD_NOT_SET") {
        toast.info(text("حسابك لسه ملوش كلمة مرور. استخدم نسيت كلمة المرور لتعيين كلمة جديدة."));
        void navigate({ to: "/forgot-password" });
        return;
      }
      if (error instanceof IncompleteRiderError) {
        toast.info(localizeText(error.message), { duration: 10_000 });
        navigate({ to: "/register", replace: true });
        return;
      }
      toast.error(localizeText(toAppError(error).message));
    },
  });

  return (
    <AuthShell logo={false}>
      <div className="auth-tech-bg" aria-hidden="true">
        <div className="auth-tech-grid" />
        <div className="auth-tech-orb auth-tech-orb-a" />
        <div className="auth-tech-orb auth-tech-orb-b" />
      </div>

      <div className="relative mb-6 flex flex-col items-center gap-3 text-center">
        <div className="auth-tech-logo-ring">
          <AhoLogo className="h-12" />
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/5 px-3 py-1 text-[11px] font-semibold tracking-wide text-primary" dir={dir}>
          <span className="auth-tech-pulse" />
          {text("دايما جمبك .. دايما في خدمتك")}</span>
        <h1 className="text-3xl font-black tracking-tight">{t("auth.login")}</h1>
        <p className="text-sm text-muted-foreground">{t("auth.loginDesc")}</p>
      </div>

      <div className="auth-tech-card relative">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="email" className="flex items-center gap-1.5">
              <Mail className="size-3.5 text-primary" aria-hidden="true" />
              {t("auth.emailOrPhone")}
            </Label>
            <Input
              id="email"
              type="text"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              dir="ltr"
              className="auth-tech-input h-12"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com / 01xxxxxxxxx"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password" className="flex items-center gap-1.5">
              <KeyRound className="size-3.5 text-primary" aria-hidden="true" />
              {t("auth.password")}
            </Label>
            <Input
              id="password"
              minLength={6}
              autoComplete="current-password"
              type="password"
              dir="ltr"
              className="auth-tech-input h-12"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>
          <div className="-mt-1 flex justify-end">
            <Link to="/forgot-password" className="inline-flex min-h-10 items-center text-sm font-semibold text-primary hover:underline">
              {t("auth.forgot")}
            </Link>
          </div>
          <Button type="submit" className="auth-tech-button h-12 w-full text-base font-bold" disabled={mutation.isPending}>
            {mutation.isPending ? t("common.loading") : t("auth.login")}
            {mutation.isPending ? null : <ArrowLeft className="size-4" aria-hidden="true" />}
          </Button>
        </form>
        <SocialLoginButtons
          disabled={mutation.isPending}
          onResult={(result) => {
            if (result.kind === "session") {
              openApp(result.session);
              return;
            }
            // New Google/Apple account: finish the driver details on the sign-up screen.
            toast.info(text("كمّل بيانات المندوب عشان نفعّل حسابك"), { duration: 8_000 });
            navigate({ to: "/register", replace: true });
          }}
        />
        <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
          <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
          {text("اتصال مشفّر ومحمي بالكامل")}</p>
      </div>

      <div className="relative mt-6 flex flex-col items-center gap-3 text-sm">
        <p className="text-muted-foreground">
          {t("auth.noAccount")}{" "}
          <Link to="/register" className="font-bold text-primary hover:underline">
            {t("auth.registerNow")}
          </Link>
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
          <Link to="/privacy" className="hover:underline">{text("سياسة الخصوصية")}</Link>
          <span aria-hidden="true">·</span>
          <Link to="/terms" className="hover:underline">{text("شروط الاستخدام")}</Link>
          <span aria-hidden="true">·</span>
          <Link to="/delete-account" className="hover:underline">{text("حذف الحساب")}</Link>
        </div>
      </div>
    </AuthShell>
  );
}
