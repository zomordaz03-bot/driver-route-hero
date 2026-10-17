import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Bike, Map, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AhoLogo } from "@/components/common/aho-logo";
import { useI18n } from "@/i18n/i18n-provider";
import { localStore } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { BackButton } from "@/components/layout/back-button";

export const Route = createFileRoute("/onboarding")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "ابدأ كمندوب — مندوب أهو" },
      {
        name: "description",
        content: "تعرّف على مزايا تطبيق المندوب: طلبات قريبة، ملاحة ذكية، وأرباح واضحة.",
      },
      { property: "og:title", content: "ابدأ كمندوب — مندوب أهو" },
      { property: "og:description", content: "ثلاث خطوات وتكون جاهز لاستقبال أول طلب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OnboardingPage,
});

const ONBOARDED_KEY = "driver.onboarded";

const slides = [
  { icon: Bike, title: "onboarding.t1", desc: "onboarding.d1" },
  { icon: Map, title: "onboarding.t2", desc: "onboarding.d2" },
  { icon: Wallet, title: "onboarding.t3", desc: "onboarding.d3" },
] as const;

function OnboardingPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const slide = slides[index] ?? slides[0];
  const Icon = slide.icon;
  const last = index === slides.length - 1;

  const finish = () => {
    localStore.set(ONBOARDED_KEY, true);
    void navigate({ to: "/login", replace: true });
  };

  return (
    <div className="app-screen auth-screen mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background px-6 pb-10 pt-4">
      <div className="flex items-center justify-between">
        <BackButton onClick={() => index > 0 ? setIndex((value) => value - 1) : finish()} />
        <AhoLogo className="h-7" />
        <Button variant="ghost" size="sm" onClick={finish}>
          {t("common.skip")}
        </Button>
      </div>

      <div key={index} className="flex flex-1 animate-fade-up flex-col items-center justify-center text-center">
        <div className="flex size-28 items-center justify-center rounded-[2rem] bg-primary/12 text-primary">
          <Icon className="size-12" />
        </div>
        <h1 className="mt-8 text-2xl font-extrabold text-foreground">{t(slide.title)}</h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
          {t(slide.desc)}
        </p>
      </div>

      <div className="mb-6 flex items-center justify-center gap-2">
        {slides.map((s, i) => (
          <span
            key={s.title}
            className={cn(
              "h-2 rounded-full transition-all",
              i === index ? "w-6 bg-primary" : "w-2 bg-muted",
            )}
          />
        ))}
      </div>

      <Button
        className="h-13 w-full text-base"
        onClick={() => (last ? finish() : setIndex((i) => i + 1))}
      >
        {last ? t("common.start") : t("common.next")}
      </Button>
    </div>
  );
}
