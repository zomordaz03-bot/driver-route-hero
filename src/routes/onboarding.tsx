import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AhoLogo } from "@/components/common/aho-logo";
import { useI18n } from "@/i18n/i18n-provider";
import { localStore } from "@/lib/storage";
import { BackButton } from "@/components/layout/back-button";
import { campaignArtwork } from "@/features/campaigns/campaign-artwork";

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

function OnboardingPage() {
  const { display } = useLocalizedText();
  const { t, locale, dir } = useI18n();
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const slide = campaignArtwork[index] ?? campaignArtwork[0];
  const last = index === campaignArtwork.length - 1;
  const NextIcon = dir === "rtl" ? ArrowLeft : ArrowRight;

  const finish = () => {
    localStore.set(ONBOARDED_KEY, true);
    void navigate({ to: "/login", replace: true });
  };

  return (
    <div className="app-screen campaign-screen flex h-dvh w-full flex-col bg-background">
      <div className="mx-auto flex w-full max-w-lg shrink-0 items-center justify-between px-4 pb-2">
        <BackButton onClick={() => index > 0 ? setIndex((value) => value - 1) : finish()} />
        <AhoLogo className="h-7" />
        <Button variant="ghost" size="sm" onClick={finish}>
          {t("common.skip")}
        </Button>
      </div>

      <div
        className="flex min-h-0 flex-1 justify-center overflow-hidden"
        onTouchStart={(event) => setTouchStart(event.changedTouches[0]?.clientX ?? null)}
        onTouchEnd={(event) => {
          const end = event.changedTouches[0]?.clientX;
          if (touchStart !== null && end !== undefined && Math.abs(end - touchStart) > 50) {
            const forward = dir === "rtl" ? end > touchStart : end < touchStart;
            setIndex((value) => Math.max(0, Math.min(campaignArtwork.length - 1, value + (forward ? 1 : -1))));
          }
          setTouchStart(null);
        }}
      >
        <h1 className="sr-only">{display(slide.title)}</h1>
        <img key={slide.url} src={slide.url} alt={locale === "en" ? "AHO riders" : slide.alt} width={768} height={1366} className="h-full min-h-0 w-full animate-pop object-contain" loading="eager" decoding="async" />
      </div>
      <div className="mx-auto w-full max-w-lg shrink-0 px-5 pb-3 pt-2">
        <div className="mb-2 flex justify-center gap-1" aria-label={locale === "ar" ? "صور أهو" : "AHO gallery"}>
          {campaignArtwork.map((item, i) => (
            <Button key={item.url} variant="ghost" size="icon" className="size-8" aria-label={`${locale === "ar" ? "صورة" : "Image"} ${i + 1}`} aria-current={i === index ? "step" : undefined} onClick={() => setIndex(i)}>
              <span className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/30"}`} />
            </Button>
          ))}
        </div>
        <Button className="h-12 w-full text-base" onClick={() => (last ? finish() : setIndex((i) => i + 1))}>
          {last ? t("common.start") : t("common.next")}<NextIcon />
        </Button>
      </div>
    </div>
  );
}
