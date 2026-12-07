import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/app-shell";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useOrderHistory } from "@/features/data-hooks";
import { groupOrdersByHub } from "@/data/order-pricing";
import { orderSettlement } from "@/data/dispatch-settlement";

export const Route = createFileRoute("/_authenticated/hub-payout")({
  head: () => ({
    meta: [
      { title: "عائد المندوب لكل هاب — مندوب أهو" },
      {
        name: "description",
        content: "عدد الطلبات والمسافة والسعر في الجمالية والمنزلة مقارنة بالمعدل المخطط.",
      },
      { property: "og:title", content: "عائد المندوب لكل هاب — مندوب أهو" },
      { property: "og:description", content: "مقارنة العائد الفعلي بالمعدل المخطط لكل هاب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HubPayoutPage,
});

/** المعدل المخطط = منتصف شريحة رسوم النطاق المقررة في خطة الدقهلية */
function plannedFee(tier: { feeEgp: readonly [number, number] | null }) {
  return tier.feeEgp ? (tier.feeEgp[0] + tier.feeEgp[1]) / 2 : 0;
}

function HubPayoutPage() {
  const { text, template, display } = useLocalizedText();
  const { formatMoney } = useI18n();
  const query = useOrderHistory();
  const delivered = (query.data?.pages.flatMap((p) => p.items) ?? []).filter(
    (o) => o.status === "delivered",
  );
  const groups = groupOrdersByHub(delivered);

  return (
    <AppShell title={text("عائد المندوب لكل هاب")} showBack>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : delivered.length === 0 ? (
        <EmptyState title={text("لا يوجد عائد بعد")} />
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const count = group.orders.length;
            const distance =
              Math.round(group.orders.reduce((s, x) => s + x.pricing.distanceKm, 0) * 10) / 10;
            const actual = group.orders.reduce((s, x) => s + x.pricing.total, 0);
            const planned = group.orders.reduce((s, x) => s + plannedFee(x.pricing.tier), 0);
            const diff = Math.round((actual - planned) * 10) / 10;
            const pct = planned > 0 ? Math.round((actual / planned) * 100) : 0;
            const settled = group.orders.reduce(
              (s, x) => s + (orderSettlement(x.order).released ? x.pricing.total : 0),
              0,
            );

            return (
              <section
                key={group.hub?.id ?? "unassigned"}
                className="space-y-3 rounded-2xl border border-border bg-card p-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold">{text("هاب")}{" "}{group.hub?.name ?? text("غير محدد")}</h2>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold">
                    {display(count)} {text("طلب")}</span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <Tile label={text("إجمالي المسافة")} value={template("{{0}} كم", [distance])} />
                  <Tile label={text("متوسط المسافة")} value={template("{{0}} كم", [Math.round((distance / count) * 10) / 10])} />
                  <Tile label={text("العائد الفعلي")} value={formatMoney(actual)} />
                </div>

                <div className="space-y-1 rounded-xl bg-muted/50 p-3 text-sm">
                  <Line label={text("المعدل المخطط")} value={formatMoney(planned)} />
                  <Line label={text("المصروف فعليًا (بعد الإثباتات)")} value={formatMoney(settled)} />
                  <div className="flex items-center justify-between border-t border-border pt-2">
                    <span className="font-semibold">{text("الفرق عن المخطط")}</span>
                    <span
                      className={
                        diff >= 0
                          ? "text-base font-extrabold text-success"
                          : "text-base font-extrabold text-destructive"
                      }
                    >
                      {diff >= 0 ? "+" : ""}
                      {formatMoney(diff)} ({display(pct)}%)
                    </span>
                  </div>
                </div>

                <ul className="space-y-2">
                  {group.orders.map(({ order, pricing }) => (
                    <li
                      key={order.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold" dir="ltr">
                          {display(order.code)}
                        </p>
                        <p className="truncate text-muted-foreground">
                          {pricing.zoneName ?? order.customer.name} · {display(pricing.distanceKm)} {text("كم ·")}{" "}
                          {display(pricing.tier.code)}
                        </p>
                      </div>
                      <div className="shrink-0 text-end">
                        <p className="text-sm font-extrabold">{formatMoney(pricing.total)}</p>
                        <p className="text-muted-foreground">
                          {text("مخطط")}{" "}{formatMoney(plannedFee(pricing.tier))}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  const { display } = useLocalizedText();
  return (
    <div className="rounded-xl border border-border p-2">
      <p className="text-muted-foreground">{display(label)}</p>
      <p className="mt-1 font-bold">{display(value)}</p>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const { display } = useLocalizedText();
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{display(label)}</span>
      <span className="font-semibold">{display(value)}</span>
    </div>
  );
}
