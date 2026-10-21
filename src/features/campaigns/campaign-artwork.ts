import journey from "@/assets/aho-journey.jpg.asset.json";
import rider from "@/assets/aho-rider.jpg.asset.json";
import team from "@/assets/aho-team.jpg.asset.json";
import delivery from "@/assets/aho-delivery.jpg.asset.json";

export const campaignArtwork = [
  { url: journey.url, title: "مشوارك يبدأ من هنا", alt: "أهو — مشوارك يبدأ من هنا، سجّل كطيار" },
  { url: rider.url, title: "مكانك مع أهو", alt: "عندك موتوسيكل؟ مكانك مع أهو" },
  { url: team.url, title: "طيارين أهو", alt: "خليك واحد من طيارين أهو" },
  { url: delivery.url, title: "إنت بطلها", alt: "كل توصيلة إنت بطلها — انضم لطيارين أهو" },
] as const;