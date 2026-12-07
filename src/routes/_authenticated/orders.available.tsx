import { localizeText } from "@/i18n/localize-text";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { DemandNudgeCard } from "@/features/demand/demand-nudge-card";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useActiveOrder, useAvailableOrders, useOrderActions } from "@/features/data-hooks";
import { Link } from "@tanstack/react-router";
import { OrderCard } from "@/features/orders/order-card";
import { useSession } from "@/features/session/session-context";
import { toAppError } from "@/data/api/client";
import { NO_LIQUIDITY_REASON } from "@/features/orders/purchase-policy";
import { OrderRequestModal } from "@/features/orders/order-request-modal";
import type { Order } from "@/data/types";
import { canReceiveOffers, isOpenOffer } from "@/features/orders/offer-policy";
import { allowedUnderCashBlock } from "@/features/wallet/cash-limit";
import { useCashBlock } from "@/features/wallet/use-cash-block";
import { DRIVER_REVIEW_NOTICE, isDriverActivated } from "@/features/session/driver-review-policy";
import { useDeliveryCoverage } from "@/features/config/use-delivery-coverage";
import { orderIsDeliverable } from "@/data/delivery-coverage";

export const Route = createFileRoute("/_authenticated/orders/available")({
  head: () => ({
    meta: [
      { title: "الطلبات المتاحة — مندوب أهو" },
      { name: "description", content: "استعرض الطلبات القريبة منك واقبل ما يناسب مسارك." },
      { property: "og:title", content: "الطلبات المتاحة — مندوب أهو" },
      { property: "og:description", content: "طلبات قريبة منك بعائد واضح قبل القبول." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AvailableOrdersPage,
});

function AvailableOrdersPage() {
  const { text } = useLocalizedText();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { driver, setAvailability } = useSession();
  const query = useAvailableOrders();
  const active = useActiveOrder();
  const { accept, reject } = useOrderActions();

  const cash = useCashBlock();
  const coverage = useDeliveryCoverage();
  const orders = query.data?.pages.flatMap((p) => p.items)
    .filter((order) => isOpenOffer(order) && orderIsDeliverable(order, coverage) && allowedUnderCashBlock(order, cash.blocked)) ?? [];
  const [request, setRequest] = useState<Order | null>(null);
  const busy = accept.isPending || reject.isPending;

  const acceptOrder = (order: Order) => {
    setRequest(null);
    accept.mutate(order.id, {
      onSuccess: () => {
        toast.success(t("orderStatus.accepted"));
        void navigate({ to: "/orders/active" });
      },
      onError: (e) => toast.error(localizeText(toAppError(e).message)),
    });
  };

  const rejectOrder = (order: Order, reason?: string) => {
    setRequest(null);
    reject.mutate(reason ? { id: order.id, reason } : order.id, { onError: (error) => toast.error(localizeText(toAppError(error).message)) });
  };
  const offline = driver?.availability === "offline";
  // A driver may only carry one order at a time, and must not be marked busy.
  const hasActive = Boolean(active.data);
  const ineligible = !canReceiveOffers(driver?.availability, hasActive, driver?.documentsVerified);

  return (
    <AppShell title={t("orders.available")}>
      <DemandNudgeCard />
      {!isDriverActivated(driver) ? (
        <EmptyState title={text("حسابك تحت المراجعة")} description={DRIVER_REVIEW_NOTICE} action={<Button asChild size="sm" variant="outline"><Link to="/verification">{text("متابعة مراجعة البيانات")}</Link></Button>} />
      ) : offline ? (
        <EmptyState
          title={t("status.offline")}
          description={t("home.offlineHint")}
          action={
            <Button size="sm" onClick={() => setAvailability("online")}>
              {t("status.goOnline")}
            </Button>
          }
        />
      ) : query.isPending || active.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : ineligible ? (
        <EmptyState
          title={hasActive ? t("orders.active") : t("status.busy")}
          description={
            hasActive
              ? text("لديك طلب جارٍ بالفعل، أكمله أولًا لاستقبال طلبات جديدة.")
              : text("حالتك مشغول الآن، ارجع لحالة متصل لاستقبال الطلبات.")
          }
          action={
            hasActive ? (
              <Button asChild size="sm">
                <Link to="/orders/active">{t("orders.active")}</Link>
              </Button>
            ) : (
              <Button size="sm" onClick={() => setAvailability("online")}>
                {t("status.goOnline")}
              </Button>
            )
          }
        />
      ) : orders.length === 0 ? (
        <EmptyState title={t("orders.noAvailable")} />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              busy={busy}
              onAccept={() => setRequest(order)}
              onNoFunds={() => rejectOrder(order, NO_LIQUIDITY_REASON)}
              onReject={() => rejectOrder(order)}
            />
          ))}
          {query.hasNextPage ? (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
            >
              {query.isFetchingNextPage ? t("common.loading") : t("common.more")}
            </Button>
          ) : null}
        </div>
      )}
      <OrderRequestModal
        order={request}
        open={request !== null}
        busy={busy}
        onAccept={acceptOrder}
        onDecline={rejectOrder}
        onNoFunds={(order) => rejectOrder(order, NO_LIQUIDITY_REASON)}
        onDismiss={() => setRequest(null)}
      />
    </AppShell>
  );
}
