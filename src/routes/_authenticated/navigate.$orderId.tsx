import { createFileRoute } from "@tanstack/react-router";
import { Map as MapIcon, Navigation, Phone } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useOrder } from "@/features/data-hooks";

export const Route = createFileRoute("/_authenticated/navigate/$orderId")({
  head: () => ({
    meta: [
      { title: "الملاحة — مندوب أهو" },
      { name: "description", content: "مسار التوصيل من المتجر إلى العميل خطوة بخطوة." },
      { property: "og:title", content: "الملاحة — مندوب أهو" },
      { property: "og:description", content: "اتبع المسار الأسرع لتسليم الطلب في الوقت." },
    ],
  }),
  component: NavigationPage,
});

function NavigationPage() {
  const { orderId } = Route.useParams();
  const { t } = useI18n();
  const query = useOrder(orderId);

  return (
    <AppShell title={t("nav.map")} showBack>
      {query.isPending ? (
        <ListSkeleton count={2} />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : (
        <div className="space-y-4">
          {/* Phase 3 mounts the interactive map here (client-only Leaflet/Mapbox). */}
          <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/50 text-muted-foreground">
            <MapIcon className="size-8" />
            <p className="text-sm font-semibold">الخريطة التفاعلية تُضاف في المرحلة 3</p>
            <p className="text-xs" dir="ltr">
              {query.data.customer.location.lat.toFixed(4)},{" "}
              {query.data.customer.location.lng.toFixed(4)}
            </p>
          </div>

          <div className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
            <p className="font-bold">{t("orders.dropoff")}</p>
            <p className="text-muted-foreground">{query.data.customer.address}</p>
            <p className="text-xs text-muted-foreground">
              {query.data.distanceKm} {t("common.km")} · {query.data.etaMinutes} {t("common.min")}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button asChild className="h-11">
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${query.data.customer.location.lat},${query.data.customer.location.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                <Navigation className="size-4" />
                {t("orders.navigate")}
              </a>
            </Button>
            <Button asChild variant="outline" className="h-11">
              <a href={`tel:${query.data.customer.phone}`}>
                <Phone className="size-4" />
                {t("orders.callCustomer")}
              </a>
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
