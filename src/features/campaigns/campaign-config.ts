import { localStore } from "@/lib/storage";
import { campaignArtwork } from "./campaign-artwork";
export type Campaign = { id: string; url: string; title: string; alt: string; titleEn?: string | undefined; altEn?: string | undefined };
const KEY = "driver.remote.campaigns";
export function applyCampaigns(raw: unknown) {
  if (!Array.isArray(raw)) return;
  const items = raw.flatMap((item): Campaign[] => {
    if (!item || typeof item !== "object") return [];
    const r = item as Record<string, unknown>;
    if (r["enabled"] === false || typeof r["url"] !== "string" || !/^https:\/\//.test(r["url"])) return [];
    const title = typeof r["title"] === "string" ? r["title"] : "AHO";
    return [{ id: String(r["id"] ?? r["url"]), url: r["url"], title, alt: String(r["alt"] ?? title), titleEn: typeof r["titleEn"] === "string" ? r["titleEn"] : undefined, altEn: typeof r["altEn"] === "string" ? r["altEn"] : undefined }];
  });
  localStore.set(KEY, items);
}
export function getCampaigns(): Campaign[] { return localStore.get<Campaign[]>(KEY) ?? campaignArtwork.map((v, i) => ({ ...v, id: String(i) })); }