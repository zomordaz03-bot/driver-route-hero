import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Fuel, Route as RouteIcon } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useOrderHistory, useActiveOrder } from "@/features/data-hooks";
import { priceOrder } from "@/data/order-pricing";
import { getAssignment } from "@/data/dispatch-store";
import { fairPayout } from "@/data/fair-pricing";
import { hubDueForOrder } from "@/data/hub-payments";
import { hubTransfersTotal } from "@/data/hub-transfers";
import type { Order } from "@/data/types";

export const Route = createFileRoute("/_authenticated/rider-summary")({
  head: () => ({
    meta: [
      { title: "تفاصيل المندوب لكل هاب — مندوب أهو" },
      {
        name: "description",
        content: "عدد الطلبات والمسافة والسعر والربح والمستحق في الجمالية والمنزلة.",
      },
      { property: "og:title", content: "تفاصيل المندوب لكل هاب — مندوب أهو" },
      { property: "og:description", content: "ملخص أداء المندوب وأرباحه لكل هاب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RiderSummaryPage,
});

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

function rowFor(order: Order) {
  const assignment = getAssignment(order.id);
  const pricing = priceOrder(order);
  const price = assignment?.price ?? pricing.total;
  const fair = fairPayout(order, price);
  const due = hubDueForOrder(order);
  return {
    hubId: assignment?.hubId ?? pricing.hub?.id ?? "unassigned",
    hubName: assignment?.hubName ?? pricing.hub?.name ?? "غير محدد",
    order,
    price,
    fair,
    due,
  };
}

function RiderSummaryPage() {
  const { text, template, display } = useLocalizedText();
  const { formatMoney } = useI18n();
  const history = useOrderHistory();
  const active = useActiveOrder();

  const groups = useMemo(() => {
    const orders = [
      ...(history.data?.pages.flatMap((p) => p.items) ?? []),
      ...(active.data ? [active.data] : []),
    ];
    const map = new Map<string, ReturnType<typeof rowFor>[]>();
    for (const order of orders) {
      const row = rowFor(order);
      map.set(row.hubId, [...(map.get(row.hubId) ?? []), row]);
    }
    return [...map.entries()].map(([hubId, rows]) => ({
      hubId,
      hubName: rows[0]?.hubName ?? text("غير محدد"),
      count: rows.length,
      distance: round1(rows.reduce((s, r) => s + r.fair.distanceKm, 0)),
      roundTrip: round1(rows.reduce((s, r) => s + r.fair.effectiveKm, 0)),
      liters: round2(rows.reduce((s, r) => s + r.fair.litersUsed, 0)),
      fuel: round2(rows.reduce((s, r) => s + r.fair.fuelCost, 0)),
      price: round2(rows.reduce((s, r) => s + r.price, 0)),
      profit: round2(rows.reduce((s, r) => s + r.fair.payout, 0)),
      due: round2(rows.filter((r) => !r.due.settled).reduce((s, r) => s + r.due.netDue, 0)),
      received: hubTransfersTotal(hubId === "unassigned" ? null : hubId),
      rows,
    }));
  }, [history.data, active.data]);

  const isPending = history.isPending || active.isPending;

  return (
    <AppShell title={text("تفاصيل المندوب لكل هاب")} showBack>
      {isPending ? (
        <ListSkeleton />
      ) : history.isError ? (
        <ErrorState onRetry={() => history.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState title={text("لا توجد طلبات بعد")} />
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section
              key={g.hubId}
              className="space-y-3 rounded-2xl border border-border bg-card p-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">{text("هاب")}{" "}{display(g.hubName)}</h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold">
                  {display(g.count)} {text("طلب")}</span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <Tile label={text("المسافة")} value={template("{{0}} كم", [g.distance])} />
                <Tile label={text("ذهاب وعودة")} value={template("{{0}} كم", [g.roundTrip])} />
                <Tile label={text("الوقود")} value={template("{{0}} لتر", [g.liters])} />
              </div>

              <div className="space-y-1 rounded-xl bg-muted/50 p-3 text-sm">
                <Line label={text("إجمالي أسعار التوصيل")} value={formatMoney(g.price)} />
                <Line
                  label={
                    <span className="flex items-center gap-1">
                      <Fuel className="size-3.5" /> {text("تكلفة الوقود (ذهاب وعودة)")}</span>
                  }
                  value={formatMoney(g.fuel)}
                />
                <Line label={text("المستحق للتوريد للهاب")} value={formatMoney(g.due)} />
                <Line label={text("وصل لحسابك فعلًا")} value={formatMoney(g.received)} />
                <div className="flex items-center justify-between border-t border-border pt-2">
                  <span className="font-semibold">{text("صافي ربحك")}</span>
                  <span className="text-base font-extrabold text-success">
                    {formatMoney(g.profit)}
                  </span>
                </div>
              </div>

              <ul className="space-y-2">
                {g.rows.slice(0, 12).map((r) => (
                  <li
                    key={r.order.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold" dir="ltr">
                        #{display(r.order.code)}
                      </p>
                      <p className="flex items-center gap-1 truncate text-muted-foreground">
                        <RouteIcon className="size-3" />
                        {display(r.fair.distanceKm)} {text("كم · ذهاب وعودة")}{" "}{display(r.fair.effectiveKm)} {text("كم ·")}{" "}
                        {formatMoney(r.fair.fuelCost)} {text("وقود")}</p>
                    </div>
                    <div className="shrink-0 text-end">
                      <p className="text-sm font-extrabold text-success">
                        {formatMoney(r.fair.payout)}
                      </p>
                      <p className="text-muted-foreground">{text("سعر")}{" "}{formatMoney(r.price)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <Button asChild variant="outline" className="h-11 w-full">
            <Link to="/hubs">{text("تفاصيل الهابات ومقارنة المنافسين")}</Link>
          </Button>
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

function Line({ label, value }: { label: React.ReactNode; value: string }) {
  const { display } = useLocalizedText();
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{display(label)}</span>
      <span className="font-semibold">{display(value)}</span>
    </div>
  );
}
