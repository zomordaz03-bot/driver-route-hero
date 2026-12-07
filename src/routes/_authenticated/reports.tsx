import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/app-shell";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useOrderHistory } from "@/features/data-hooks";
import { deliveryDurationMinutes, groupOrdersByHub } from "@/data/order-pricing";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({
    meta: [
      { title: "تقارير التوصيل — مندوب أهو" },
      {
        name: "description",
        content: "تقرير الطلبات المُسلَّمة حسب الهاب والنطاق مع زمن التسليم وسعر الطلب.",
      },
      { property: "og:title", content: "تقارير التوصيل — مندوب أهو" },
      { property: "og:description", content: "أداء التوصيل في مناطق الجمالية والمنزلة المفتوحة من الإدارة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const { text, template, display } = useLocalizedText();
  const { formatMoney } = useI18n();
  const query = useOrderHistory();
  const delivered = (query.data?.pages.flatMap((p) => p.items) ?? []).filter(
    (o) => o.status === "delivered",
  );
  const groups = groupOrdersByHub(delivered);

  return (
    <AppShell title={text("تقارير التوصيل")} showBack>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : delivered.length === 0 ? (
        <EmptyState title={text("لا توجد طلبات مُسلَّمة بعد")} />
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const totalValue = group.orders.reduce((s, x) => s + x.pricing.total, 0);
            const durations = group.orders
              .map((x) => deliveryDurationMinutes(x.order))
              .filter((d): d is number => d !== null);
            const avg = durations.length
              ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length)
              : null;

            return (
              <section
                key={group.hub?.id ?? "unassigned"}
                className="space-y-3 rounded-2xl border border-border bg-card p-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold">{text("هاب")}{" "}{group.hub?.name ?? text("غير محدد")}</h2>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold">
                    {display(group.orders.length)} {text("طلب")}</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-muted/50 p-2">
                    <p className="text-muted-foreground">{text("إجمالي قيمة التوصيل")}</p>
                    <p className="mt-1 font-extrabold text-primary">{formatMoney(totalValue)}</p>
                  </div>
                  <div className="rounded-xl bg-muted/50 p-2">
                    <p className="text-muted-foreground">{text("متوسط زمن التسليم")}</p>
                    <p className="mt-1 font-extrabold">{avg ? template("{{0}} دقيقة", [avg]) : "—"}</p>
                  </div>
                </div>

                <ul className="space-y-2">
                  {group.orders.map(({ order, pricing }) => {
                    const minutes = deliveryDurationMinutes(order);
                    return (
                      <li
                        key={order.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-bold" dir="ltr">
                            {display(order.code)}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {pricing.zoneName ?? order.customer.name} · {display(pricing.distanceKm)} {text("كم")}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 text-xs">
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 font-bold text-primary">
                            {display(pricing.tier.code)}
                          </span>
                          <span>{minutes ? template("{{0}} د", [minutes]) : "—"}</span>
                          <span className="text-sm font-extrabold">
                            {pricing.outOfRange ? "—" : formatMoney(pricing.total)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
