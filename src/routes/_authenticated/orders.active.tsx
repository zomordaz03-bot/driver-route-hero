import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Navigation, Phone } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useActiveOrder, useOrderActions } from "@/features/data-hooks";
import { OrderCard } from "@/features/orders/order-card";
import { toAppError } from "@/data/api/client";

export const Route = createFileRoute("/_authenticated/orders/active")({
  head: () => ({
    meta: [
      { title: "الطلب الجاري — مندوب أهو" },
      { name: "description", content: "تابع خطوات الطلب الجاري من الاستلام حتى التسليم." },
      { property: "og:title", content: "الطلب الجاري — مندوب أهو" },
      { property: "og:description", content: "خطوات واضحة حتى تسليم الطلب للعميل." },
    ],
  }),
  component: ActiveOrderPage,
});

function ActiveOrderPage() {
  const { t } = useI18n();
  const query = useActiveOrder();
  const { advance } = useOrderActions();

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
          <OrderCard order={query.data} />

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
                onSuccess: (o) => toast.success(t(`orderStatus.${o.status}`)),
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
