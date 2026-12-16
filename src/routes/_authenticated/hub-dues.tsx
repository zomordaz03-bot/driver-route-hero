import { savedLocale } from "@/i18n/locale-policy";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { ArrowLeftRight, BadgeCheck, Banknote, MapPin, Phone } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useOrderHistory, useActiveOrder } from "@/features/data-hooks";
import { fairPayout, type FairPayout } from "@/data/fair-pricing";
import { transferHubDue, transferredForOrder } from "@/data/hub-transfers";
import { priceOrder } from "@/data/order-pricing";
import { getAssignment } from "@/data/dispatch-store";
import type { Order } from "@/data/types";
import {
  confirmHubReceipt,
  groupDuesByHub,
  PAYMENT_METHOD_LABEL,
  subscribeHubDues,
} from "@/data/hub-payments";


export const Route = createFileRoute("/_authenticated/hub-dues")({
  head: () => ({
    meta: [
      { title: "مستحقات الهاب — مندوب أهو" },
      {
        name: "description",
        content: "المبلغ المستحق لكل هاب قبل التسليم، طرق الدفع المقبولة وتأكيد الاستلام.",
      },
      { property: "og:title", content: "مستحقات الهاب — مندوب أهو" },
      { property: "og:description", content: "توريد النقدية لكل هاب مع تأكيد الاستلام." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HubDuesPage,
});

function useDuesVersion() {
  return useSyncExternalStore(
    useCallback((cb: () => void) => subscribeHubDues(cb), []),
    () => localStorageStamp(),
    () => "0",
  );
}

function localStorageStamp() {
  if (typeof window === "undefined") return "0";
  return window.localStorage.getItem("driver.hubDues.settled") ?? "0";
}

function HubDuesPage() {
  const { text, template, display } = useLocalizedText();
  const { formatMoney } = useI18n();
  const history = useOrderHistory();
  const active = useActiveOrder();
  const version = useDuesVersion();

  const orders = useMemo(
    () => [
      ...(history.data?.pages.flatMap((p) => p.items) ?? []),
      ...(active.data ? [active.data] : []),
    ],
    [history.data, active.data],
  );

  const groups = useMemo(() => {
    void version;
    return groupDuesByHub(orders);
  }, [orders, version]);

  const fairById = useMemo(() => {
    const map = new Map<string, FairPayout>();
    for (const order of orders as Order[]) {
      const assignment = getAssignment(order.id);
      map.set(order.id, fairPayout(order, assignment?.price ?? priceOrder(order).total));
    }
    return map;
  }, [orders]);
  const fairPayoutForOrderId = (id: string) => fairById.get(id) ?? null;


  const isPending = history.isPending || active.isPending;

  return (
    <AppShell title={text("مستحقات الهاب")} showBack>
      {isPending ? (
        <ListSkeleton />
      ) : history.isError ? (
        <ErrorState onRetry={() => history.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState title={text("لا توجد مبالغ مستحقة للتوريد")} />
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <section
              key={group.profile?.hubId ?? group.hubName}
              className="space-y-3 rounded-2xl border border-border bg-card p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold">{text("هاب")}{" "}{display(group.hubName)}</h2>
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-extrabold text-primary">
                  {text("مستحق:")}{" "}{formatMoney(group.outstanding)}
                </span>
              </div>

              {group.profile ? (
                <div className="space-y-1 rounded-xl bg-muted/50 p-3 text-xs">
                  <p className="flex items-center gap-1 font-semibold">
                    <MapPin className="size-3.5" />
                    {display(group.profile.point.name)} — {display(group.profile.point.address)}
                  </p>
                  <p className="flex items-center gap-1 text-muted-foreground" dir="ltr">
                    <Phone className="size-3.5" />
                    {display(group.profile.point.phone)}
                  </p>
                  <p className="text-muted-foreground">
                    {text("طرق الدفع المقبولة:")}{" "}
                    {group.profile.methods.map((m) => PAYMENT_METHOD_LABEL[m]).join(" · ")}
                  </p>
                  <p className="text-muted-foreground">
                    {text("العملات:")}{" "}{group.profile.currencies.join(" / ")} {text("· إنستاباي:")}{" "}
                    <span dir="ltr">{display(group.profile.instapay)}</span> {text("· آخر ميعاد توريد:")}{" "}
                    {display(group.profile.cutoff)}
                  </p>
                </div>
              ) : null}

              <ul className="space-y-2">
                {group.rows.map((row) => {
                  const fair = fairPayoutForOrderId(row.orderId);
                  const transfer = transferredForOrder(row.orderId);
                  return (
                    <li key={row.orderId} className="rounded-xl border border-border p-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold" dir="ltr">
                          #{display(row.orderCode)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {display(PAYMENT_METHOD_LABEL[row.paymentMethod])} ·{" "}
                          {row.delivered ? text("تم التسليم") : text("قبل التسليم")}
                        </span>
                      </div>
                      {row.zoneName ? (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {text("المنطقة:")}{" "}{display(row.zoneName)}
                          {row.zoneCode ? (
                            <>
                              {" — "}
                              <span dir="ltr">{display(row.zoneCode)}</span>
                            </>
                          ) : null}
                        </p>
                      ) : null}

                      <div className="mt-2 space-y-1 text-xs">
                        {fair ? (
                          <>
                            <Line
                              label={text("مسافة الذهاب والعودة")}
                              value={template("{{0}} كم × {{1}} = {{2}} كم", [fair.distanceKm, fair.returnTripFactor, fair.effectiveKm])}
                            />
                            <Line
                              label={template("بنزين {{0}} ج/لتر ({{1}} لتر)", [fair.fuelPricePerLiter, fair.litersUsed])}
                              value={formatMoney(fair.fuelCost)}
                            />
                          </>
                        ) : null}
                        <Line label={text("محصَّل من العميل")} value={formatMoney(row.cashCollected)} />
                        <Line label={text("عائد المندوب (يُخصم)")} value={formatMoney(row.riderPayout)} />
                        <div className="flex items-center justify-between border-t border-border pt-1">
                          <span className="font-semibold">{text("المستحق للهاب")}</span>
                          <span className="font-extrabold text-primary">
                            {formatMoney(row.netDue)}
                          </span>
                        </div>
                      </div>
                      {row.settled ? (
                        <p className="mt-2 flex items-center gap-1 text-xs font-bold text-success">
                          <BadgeCheck className="size-3.5" /> {text("تم تأكيد استلام الهاب")}</p>
                      ) : (
                        <Button
                          className="mt-2 h-9 w-full"
                          onClick={() => {
                            confirmHubReceipt(row.orderId);
                            const done = transferHubDue(
                              row,
                              group.profile?.methods.includes("instapay") ? "instapay" : "cash",
                            );
                            toast.success(
                              done
                                ? template("تم التوريد ({{0}}) وتحويل {{1}} لحسابك", [formatMoney(row.netDue), formatMoney(done.amount)])
                                : template("تم تأكيد توريد {{0}} لهاب {{1}}", [formatMoney(row.netDue), group.hubName]),
                            );
                          }}
                        >
                          <Banknote className="size-4" />
                          {text("تأكيد الاستلام وتحويل مستحقي")}</Button>
                      )}
                      {transfer ? (
                        <p className="mt-2 flex items-center gap-1 text-xs font-bold text-success">
                          <ArrowLeftRight className="size-3.5" /> {text("وصل لحسابك")}{" "}
                          {formatMoney(transfer.amount)} ·{" "}
                          {new Date(transfer.createdAt).toLocaleDateString(savedLocale() === "en" ? "en-GB" : "ar-EG-u-nu-latn")}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>


              {group.settledTotal > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {text("تم توريده:")}{" "}{formatMoney(group.settledTotal)}
                </p>
              ) : null}
            </section>
          ))}
        </div>
      )}
    </AppShell>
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
