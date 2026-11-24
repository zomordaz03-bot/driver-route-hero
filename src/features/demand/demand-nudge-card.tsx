import { MapPin, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/i18n-provider";
import { useSession } from "@/features/session/session-context";
import { useActiveOrder, useAvailableOrders } from "@/features/data-hooks";
import { useDriverLocation } from "@/features/navigation/geo";
import { useDeliveryCoverage } from "@/features/config/use-delivery-coverage";
import { isOpenOffer } from "@/features/orders/offer-policy";
import { computeDemandNudge, FALLBACK_HUBS, hubsFromCoverage } from "./demand-nudge";

/** كارت يوجّه المندوب المتاح لمنطقة الطلبات أو لأقرب هاب مفتوح. */
export function DemandNudgeCard() {
  const { locale } = useI18n();
  const { driver } = useSession();
  const active = useActiveOrder();
  const online = driver?.availability === "online";
  const { position } = useDriverLocation(online && !active.data, "economy");
  const orders = useAvailableOrders();
  const coverage = useDeliveryCoverage();
  if (!online || active.data) return null;

  const open = orders.data?.pages.flatMap((p) => p.items).filter(isOpenOffer) ?? [];
  const fromServer = hubsFromCoverage(coverage);
  const nudge = computeDemandNudge(position, open, fromServer.length ? fromServer : FALLBACK_HUBS, coverage);
  if (!nudge) return null;

  const ar = locale === "ar";
  const name = ar ? nudge.hub.nameAr : nudge.hub.nameEn;
  const km = nudge.distanceKm.toFixed(1);
  const title = nudge.kind === "orders"
    ? ar ? `في ${nudge.count} طلب جديد ناحية ${name}` : `${nudge.count} new orders near ${name}`
    : ar ? `أنت بعيد عن منطقة الطلبات` : "You're far from the order area";
  const body = nudge.kind === "orders"
    ? ar ? `أقرب طلب على بعد ${km} كم — قرّب عشان تلحق العروض.` : `Nearest order is ${km} km away — move closer to catch offers.`
    : ar ? `قرّب ناحية ${name} (${km} كم) — هناك عملاء وطلبات أكتر.` : `Head toward ${name} (${km} km) for more customers and orders.`;
  const url = `https://www.google.com/maps/dir/?api=1&destination=${nudge.target.lat},${nudge.target.lng}&travelmode=driving`;

  return (
    <section className="mt-4 animate-fade-up rounded-2xl border border-accent/50 bg-accent/15 p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <MapPin className="size-5" />
        </span>
        <div className="flex-1">
          <p className="text-sm font-bold">{title}</p>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">{body}</p>
        </div>
      </div>
      <Button asChild size="sm" className="mt-3 w-full">
        <a href={url} target="_blank" rel="noopener noreferrer">
          <Navigation className="size-4" />
          {ar ? `الملاحة إلى ${name}` : `Navigate to ${name}`}
        </a>
      </Button>
    </section>
  );
}
