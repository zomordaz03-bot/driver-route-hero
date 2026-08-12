import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { AhoLogo } from "@/components/common/aho-logo";
import { localStore, secureStorage } from "@/lib/storage";
import { useI18n } from "@/i18n/i18n-provider";
import { useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "مندوب أهو — تطبيق مندوبي التوصيل" },
      {
        name: "description",
        content: "تطبيق المندوب لاستقبال الطلبات، الملاحة، ومتابعة الأرباح لحظة بلحظة.",
      },
      { property: "og:title", content: "مندوب أهو — تطبيق مندوبي التوصيل" },
      {
        property: "og:description",
        content: "استقبل الطلبات، تابع مسار التوصيل، واعرف أرباحك أول بأول.",
      },
    ],
  }),
  beforeLoad: () => {
    if (secureStorage.getToken()) throw redirect({ to: "/home" });
  },
  component: Splash,
});

function Splash() {
  const { t } = useI18n();
  const navigate = useNavigate();

  useEffect(() => {
    const onboarded = localStore.get<boolean>("driver.onboarded");
    const timer = setTimeout(
      () => navigate({ to: onboarded ? "/login" : "/onboarding", replace: true }),
      1200,
    );
    return () => clearTimeout(timer);
  }, [navigate]);


  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-primary px-6 text-center">
      <div className="flex items-center justify-center rounded-3xl bg-primary-foreground px-6 py-5 shadow-lg">
        <AhoLogo className="h-16" />
      </div>
      <h1 className="text-2xl font-extrabold text-primary-foreground">{t("app.name")}</h1>
      <p className="text-sm text-primary-foreground/80">{t("app.tagline")}</p>
      <div className="mt-6 h-1 w-28 overflow-hidden rounded-full bg-primary-foreground/20">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-primary-foreground" />
      </div>
    </div>
  );
}
