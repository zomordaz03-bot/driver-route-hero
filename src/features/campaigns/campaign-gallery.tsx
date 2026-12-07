import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/i18n/i18n-provider";
import { getCampaigns } from "./campaign-config";
import { useDriverConfig } from "@/features/config/use-driver-config";
import { localizeText } from "@/i18n/localize-text";

export function CampaignGallery() {
  const { locale } = useI18n();
  useDriverConfig();
  const campaignArtwork = getCampaigns().map((item) => ({ ...item, title: locale === "en" ? item.titleEn ?? localizeText(item.title, locale) : item.title, alt: locale === "en" ? item.altEn ?? "AHO riders" : item.alt }));
  const [selected, setSelected] = useState<number | null>(null);
  const artwork = selected === null ? undefined : campaignArtwork[selected];
  if (campaignArtwork.length === 0) return null;

  return (
    <section className="mt-6" aria-label={locale === "ar" ? "طيارين أهو" : "AHO riders"}>
      <h2 className="mb-3 text-sm font-bold">{locale === "ar" ? "طيارين أهو" : "AHO riders"}</h2>
      <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2">
        {campaignArtwork.map((item, index) => (
          <Button
            key={item.id}
            variant="ghost"
            className="h-auto w-36 shrink-0 snap-start overflow-hidden rounded-lg p-0 sm:w-44"
            aria-label={item.alt}
            onClick={() => setSelected(index)}
          >
            <img src={item.url} alt={item.alt} width={768} height={1366} className="block h-auto w-full" loading="lazy" />
          </Button>
        ))}
      </div>
      <Dialog open={artwork !== undefined} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent aria-describedby={undefined} className="w-[calc(100%-2rem)] max-w-md gap-0 overflow-hidden rounded-lg p-0">
          <DialogTitle className="sr-only">{artwork?.title}</DialogTitle>
          {artwork ? <img src={artwork.url} alt={artwork.alt} width={768} height={1366} className="h-auto max-h-[85dvh] w-full object-contain" /> : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}