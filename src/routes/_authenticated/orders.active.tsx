import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Navigation, Phone, RadioTower } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useActiveOrder } from "@/features/data-hooks";
import { OrderCard } from "@/features/orders/order-card";
import { OrderTimeline } from "@/features/orders/order-timeline";
import { StoreKindBadge } from "@/features/orders/store-kind-badge";
import { hasFixedPickup } from "@/features/orders/store-kind";
import { OrderStepActions } from "@/features/orders/order-step-actions";
import { useOrderStatusChange, useUpdatedAgo } from "@/features/orders/use-live-order";
import { isPickupPhase } from "@/features/orders/order-flow";
import { useDriverLocation, useLocationPermission } from "@/features/navigation/geo";
import type { TranslationKey } from "@/i18n/translations";

export const Route = createFileRoute("/_authenticated/orders/active")({
  head: () => ({
    meta: [
      { title: "الطلب الجاري — مندوب أهو" },
      { name: "description", content: "تابع خطوات الطلب الجاري لحظة بلحظة من الاستلام حتى التسليم." },
      { property: "og:title", content: "الطلب الجاري — مندوب أهو" },
      { property: "og:description", content: "تتبع لحظي لحالة الطلب وخطوات التسليم." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ActiveOrderPage,
});

function ActiveOrderPage() {
  const { text, template } = useLocalizedText();
  const { t, formatMoney } = useI18n();
  const query = useActiveOrder();
  const updatedAgo = useUpdatedAgo(query.dataUpdatedAt);
  const order = query.data ?? null;
  const permission = useLocationPermission();
  // Precise GPS only while carrying an order; economy mode otherwise.
  const location = useDriverLocation(order !== null, order ? "precise" : "economy");

  useOrderStatusChange(order, (status) => {
    toast.success(`${t("flow.title")}: ${t(`orderStatus.${status}` as TranslationKey)}`);
  });

  return (
    <AppShell title={t("orders.active")}>
      <Button asChild variant="outline" className="mb-3 w-full">
        <Link to="/orders/dispatch">{text("التوزيع التلقائي للطلبات حسب الهاب")}</Link>
      </Button>
      {query.isPending ? (
        <ListSkeleton count={1} />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : !order ? (
        <EmptyState
          title={t("orders.noActive")}
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/orders/available">{t("orders.available")}</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2">
            <span className="flex items-center gap-2 text-xs font-bold text-success">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-70" />
                <span className="relative inline-flex size-2 rounded-full bg-success" />
              </span>
              {text("تتبع لحظي مفعّل")}</span>
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <RadioTower className="size-3.5" />
              {query.isFetching ? text("جارٍ التحديث…") : template("آخر تحديث {{0}}", [updatedAgo])}
            </span>
          </div>

          <OrderCard order={order} />

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">{t("flow.orderValue")}</p>
              <p className="mt-1 text-lg font-extrabold">{formatMoney(order.total)}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">{t("flow.deliveryFee")}</p>
              <p className="mt-1 text-lg font-extrabold">{formatMoney(order.deliveryFee)}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="mb-3 text-sm font-bold">{t("orders.timeline")}</p>
            <OrderTimeline order={order} />
          </div>

          <StoreKindBadge order={order} />

          <div className="grid grid-cols-2 gap-3">
            <Button asChild variant="outline" className="h-11">
              <Link to="/navigate/$orderId" params={{ orderId: order.id }}>
                <Navigation className="size-4" />
                {t("orders.navigate")}
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-11">
              <a href={`tel:${isPickupPhase(order.status) && hasFixedPickup(order) ? order.store.phone : order.customer.phone}`}>
                <Phone className="size-4" />
                {isPickupPhase(order.status) && hasFixedPickup(order) ? t("orders.callStore") : t("orders.callCustomer")}
              </a>
            </Button>
          </div>

          <OrderStepActions
            key={order.id}
            order={order}
            driverPosition={location.position}
            locationEnabled={permission !== "denied" && location.error === null}
          />
        </div>
      )}
    </AppShell>
  );
}
