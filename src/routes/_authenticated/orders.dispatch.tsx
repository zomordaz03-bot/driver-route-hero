import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useAvailableOrders } from "@/features/data-hooks";
import { groupOrdersByHub } from "@/data/order-pricing";

export const Route = createFileRoute("/_authenticated/orders/dispatch")({
  head: () => ({
    meta: [
      { title: "التوزيع التلقائي للطلبات — مندوب أهو" },
      {
        name: "description",
        content: "توزيع الطلبات المتاحة على هابات الدقهلية حسب النطاق والمسافة والسعر.",
      },
      { property: "og:title", content: "التوزيع التلقائي للطلبات — مندوب أهو" },
      { property: "og:description", content: "طلبات كل هاب مرتبة حسب النطاق A/B/C/D." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DispatchPage,
});

function DispatchPage() {
  const { formatMoney } = useI18n();
  const query = useAvailableOrders();
  const orders = query.data?.pages.flatMap((p) => p.items) ?? [];
  const groups = groupOrdersByHub(orders);

  return (
    <AppShell title="التوزيع التلقائي" showBack>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState title="لا توجد طلبات للتوزيع الآن" />
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <section
              key={group.hub?.id ?? "unassigned"}
              className="space-y-3 rounded-2xl border border-border bg-card p-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">
                  هاب {group.hub?.name ?? "غير محدد"}
                </h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold">
                  {group.orders.length} طلب
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                نطاق الخدمة: {group.hub ? `${group.hub.radiusKm[0]}–${group.hub.radiusKm[1]} كم` : "—"}
              </p>

              <ul className="space-y-2">
                {group.orders.map(({ order, pricing }) => (
                  <li
                    key={order.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-bold" dir="ltr">
                        {order.code}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {pricing.zoneName ?? order.store.name} · {pricing.distanceKm} كم
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                        {pricing.tier.code}
                      </span>
                      <span className="text-sm font-extrabold">
                        {pricing.outOfRange ? "—" : formatMoney(pricing.total)}
                      </span>
                      <Button asChild size="sm" variant="outline" className="h-8">
                        <Link to="/orders/$orderId" params={{ orderId: order.id }}>
                          عرض
                        </Link>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </AppShell>
  );
}
