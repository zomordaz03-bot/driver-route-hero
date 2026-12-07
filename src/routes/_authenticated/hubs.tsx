import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { Fuel } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useOrderHistory, useActiveOrder } from "@/features/data-hooks";
import { DAKAHLIA_HUBS } from "@/data/dakahlia-zones";
import { priceOrder } from "@/data/order-pricing";
import { getAssignment } from "@/data/dispatch-store";
import { fairPayout, COMPETITOR_BENCHMARK, marketAverageEgpPerKm } from "@/data/fair-pricing";
import { hubDueForOrder, hubPayment, PAYMENT_METHOD_LABEL } from "@/data/hub-payments";
import { hubTransfersTotal } from "@/data/hub-transfers";

export const Route = createFileRoute("/_authenticated/hubs")({
  head: () => ({
    meta: [
      { title: "تفاصيل الهابات — مندوب أهو" },
      {
        name: "description",
        content: "عدد الطلبات والمسافات والمستحقات لكل هاب ومقارنة سعر التوصيل بالمنافسين.",
      },
      { property: "og:title", content: "تفاصيل الهابات — مندوب أهو" },
      { property: "og:description", content: "أداء كل هاب ومقارنة الأسعار بالسوق." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HubsPage,
});

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

function HubsPage() {
  const { text, template, display } = useLocalizedText();
  const { formatMoney } = useI18n();
  const history = useOrderHistory();
  const active = useActiveOrder();

  const hubs = useMemo(() => {
    const orders = [
      ...(history.data?.pages.flatMap((p) => p.items) ?? []),
      ...(active.data ? [active.data] : []),
    ];
    return DAKAHLIA_HUBS.map((hub) => {
      const rows = orders
        .map((order) => {
          const assignment = getAssignment(order.id);
          const pricing = priceOrder(order);
          const hubId = assignment?.hubId ?? pricing.hub?.id ?? null;
          if (hubId !== hub.id) return null;
          const price = assignment?.price ?? pricing.total;
          return { order, price, fair: fairPayout(order, price), due: hubDueForOrder(order) };
        })
        .filter((r): r is NonNullable<typeof r> => r !== null);

      const distance = rows.reduce((s, r) => s + r.fair.distanceKm, 0);
      const price = rows.reduce((s, r) => s + r.price, 0);
      return {
        hub,
        payment: hubPayment(hub.id),
        count: rows.length,
        distance: round1(distance),
        roundTrip: round1(rows.reduce((s, r) => s + r.fair.effectiveKm, 0)),
        fuel: round2(rows.reduce((s, r) => s + r.fair.fuelCost, 0)),
        price: round2(price),
        pricePerKm: distance > 0 ? round2(price / distance) : 0,
        outstanding: round2(
          rows.filter((r) => !r.due.settled).reduce((s, r) => s + r.due.netDue, 0),
        ),
        settled: round2(rows.filter((r) => r.due.settled).reduce((s, r) => s + r.due.netDue, 0)),
        received: hubTransfersTotal(hub.id),
        profit: round2(rows.reduce((s, r) => s + r.fair.payout, 0)),
      };
    });
  }, [history.data, active.data]);

  return (
    <AppShell title={text("تفاصيل الهابات")} showBack>
      {history.isPending ? (
        <ListSkeleton />
      ) : history.isError ? (
        <ErrorState onRetry={() => history.refetch()} />
      ) : (
        <div className="space-y-4">
          {hubs.map((h) => (
            <section
              key={h.hub.id}
              className="space-y-3 rounded-2xl border border-border bg-card p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold">{text("هاب")}{" "}{display(h.hub.name)}</h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold">
                  {display(h.count)} {text("طلب")}</span>
              </div>
              <p className="text-xs text-muted-foreground">{h.hub.zones.join(" · ")}</p>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <Tile label={text("المسافة")} value={template("{{0}} كم", [h.distance])} />
                <Tile label={text("ذهاب وعودة")} value={template("{{0}} كم", [h.roundTrip])} />
                <Tile
                  label={text("متوسط المسافة")}
                  value={h.count ? template("{{0}} كم", [round1(h.distance / h.count)]) : "—"}
                />
              </div>

              <div className="space-y-1 rounded-xl bg-muted/50 p-3 text-sm">
                <Line label={text("إجمالي أسعار التوصيل")} value={formatMoney(h.price)} />
                <Line
                  label={
                    <span className="flex items-center gap-1">
                      <Fuel className="size-3.5" /> {text("تكلفة الوقود")}</span>
                  }
                  value={formatMoney(h.fuel)}
                />
                <Line label={text("مستحق للتوريد")} value={formatMoney(h.outstanding)} />
                <Line label={text("تم توريده")} value={formatMoney(h.settled)} />
                <Line label={text("وصل لحساب المندوب")} value={formatMoney(h.received)} />
                <div className="flex items-center justify-between border-t border-border pt-2">
                  <span className="font-semibold">{text("ربح المندوب من الهاب")}</span>
                  <span className="text-base font-extrabold text-success">
                    {formatMoney(h.profit)}
                  </span>
                </div>
              </div>

              <div className="space-y-1 rounded-xl border border-border p-3 text-xs">
                <p className="mb-1 font-bold">
                  {text("مقارنة سعر التوصيل بالمنافسين (متوسط السوق")}{" "}{display(marketAverageEgpPerKm)} {text("ج/كم)")}</p>
                <Line
                  label={text("سعر أهو لكل كم")}
                  value={h.pricePerKm ? template("{{0}} ج/كم", [h.pricePerKm]) : "—"}
                />
                {COMPETITOR_BENCHMARK.map((c) => {
                  const diff = h.pricePerKm ? round2(h.pricePerKm - c.egpPerKm) : 0;
                  return (
                    <div key={c.name} className="flex items-center justify-between">
                      <span className="text-muted-foreground">
                        {display(c.name)} ({display(c.egpPerKm)} {text("ج/كم)")}</span>
                      <span
                        className={
                          diff >= 0 ? "font-semibold text-success" : "font-semibold text-destructive"
                        }
                      >
                        {h.pricePerKm ? template("{{0}}{{1}} ج/كم", [diff >= 0 ? "+" : "", diff]) : "—"}
                      </span>
                    </div>
                  );
                })}
              </div>

              {h.payment ? (
                <p className="text-xs text-muted-foreground">
                  {text("نقطة التوريد:")}{" "}{display(h.payment.point.name)} {text("· طرق الدفع:")}{" "}
                  {h.payment.methods.map((m) => PAYMENT_METHOD_LABEL[m]).join(" · ")} {text("· آخر ميعاد")}{" "}
                  {display(h.payment.cutoff)}
                </p>
              ) : null}
            </section>
          ))}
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
