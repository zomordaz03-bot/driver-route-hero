import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Navigation, Phone, RadioTower } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useActiveOrder, useOrderActions } from "@/features/data-hooks";
import { OrderCard } from "@/features/orders/order-card";
import { OrderTimeline } from "@/features/orders/order-timeline";
import { useOrderStatusChange, useUpdatedAgo } from "@/features/orders/use-live-order";
import { toAppError } from "@/data/api/client";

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
  const { t } = useI18n();
  const query = useActiveOrder();
  const { advance } = useOrderActions();
  const updatedAgo = useUpdatedAgo(query.dataUpdatedAt);

  useOrderStatusChange(query.data, (status) => {
    toast.success(`تحديث لحظي: ${t(`orderStatus.${status}`)}`);
  });

  return (
    <AppShell title={t("orders.active")}>
      {query.isPending ? (
        <ListSkeleton count={1} />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : !query.data ? (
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
              تتبع لحظي مفعّل
            </span>
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <RadioTower className="size-3.5" />
              {query.isFetching ? "جارٍ التحديث…" : `آخر تحديث ${updatedAgo}`}
            </span>
          </div>

          <OrderCard order={query.data} />

          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="mb-3 text-sm font-bold">{t("orders.timeline")}</p>
            <OrderTimeline order={query.data} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button asChild variant="outline" className="h-11">
              <Link to="/navigate/$orderId" params={{ orderId: query.data.id }}>
                <Navigation className="size-4" />
                {t("orders.navigate")}
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-11">
              <a href={`tel:${query.data.customer.phone}`}>
                <Phone className="size-4" />
                {t("orders.callCustomer")}
              </a>
            </Button>
          </div>

          <Button
            className="h-12 w-full text-base"
            disabled={advance.isPending}
            onClick={() =>
              advance.mutate(query.data!.id, {
                onError: (e) => toast.error(toAppError(e).message),
              })
            }
          >
            {query.data.status === "accepted"
              ? t("orders.markPicked")
              : query.data.status === "picked_up"
                ? t("orders.navigate")
                : t("orders.markDelivered")}
          </Button>
        </div>
      )}
    </AppShell>
  );
}
