import { useLocalizedText } from "@/i18n/use-localized-text";
import { KioskFundingNotice } from "./kiosk-funding-notice";
import { StoreKindBadge } from "./store-kind-badge";
import { Link } from "@tanstack/react-router";
import { Bike, MapPin, Store, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderStatusBadge } from "@/components/common/status-badge";
import { useI18n } from "@/i18n/i18n-provider";
import type { Order } from "@/data/types";
import { computeOrderEarnings } from "@/data/earnings-ledger";
import { fairPayout } from "@/data/fair-pricing";

export function OrderCard({
  order,
  onAccept,
  onReject,
  onNoFunds,
  busy,
}: {
  order: Order;
  onAccept?: () => void;
  onReject?: () => void;
  onNoFunds?: (() => void) | undefined;
  busy?: boolean;
}) {
  const { text, display } = useLocalizedText();
  const { t, formatMoney } = useI18n();
  const money = computeOrderEarnings(order);
  const fair = fairPayout(order);

  return (
    <article className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold" dir="ltr">
            {display(order.code)}
          </span>
          <OrderStatusBadge status={order.status} />
        </div>
        {fair.salaryMode ? (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
            {text("ضمن المرتب الشهري")}</span>
        ) : (
          <span className="text-base font-extrabold text-primary">
            {formatMoney(Math.max(money.total, fair.payout))}
          </span>
        )}

      </div>

      <StoreKindBadge order={order} />
      <KioskFundingNotice order={order} {...(onNoFunds ? { onNoFunds } : {})} busy={busy} />

      <div className="space-y-2 text-sm">
        <div className="flex items-start gap-2">
          <Store className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="font-semibold">{display(order.store.name)}</p>
            <p className="truncate text-xs text-muted-foreground">{display(order.store.address)}</p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="font-semibold">{display(order.customer.name)}</p>
            <p className="truncate text-xs text-muted-foreground">{display(order.customer.address)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/50 p-2 text-xs">
        <div>
          <p className="text-muted-foreground">{t("flow.orderValue")}</p>
          <p className="font-bold">{formatMoney(order.total)}</p>
        </div>
        <div>
          <p className="text-muted-foreground">{t("flow.deliveryFee")}</p>
          {fair.salaryMode ? (
            <p className="font-bold text-success">{text("مجاني — عرض الإطلاق")}</p>
          ) : (
            <p className="font-bold">{formatMoney(fair.orderPrice || order.deliveryFee)}</p>
          )}
        </div>
        <div>
          <p className="text-muted-foreground">{fair.salaryMode ? text("نظام الأجر") : text("ربحك من الطلب")}</p>
          <p className="font-bold text-success">
            {fair.salaryMode ? text("مرتب شهري ثابت") : formatMoney(fair.payout)}
          </p>
        </div>

        <div>
          <p className="text-muted-foreground">{text("المسافة / الوقت")}</p>
          <p className="font-bold">
            {display(order.distanceKm)} {t("common.km")} · {display(fair.minutes)} {t("common.min")}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4 border-t border-border pt-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Bike className="size-3.5" /> {display(order.distanceKm)} {t("common.km")}
        </span>
        <span className="inline-flex items-center gap-1">
          <Timer className="size-3.5" /> {display(order.etaMinutes)} {t("common.min")}
        </span>
        <span className="ms-auto font-medium">
          {order.paymentMethod === "cash" ? t("orders.cash") : t("orders.card")}
        </span>
      </div>

      <div className="flex gap-2">
        {onAccept ? (
          <Button className="h-10 flex-1" onClick={onAccept} disabled={busy}>
            {t("orders.accept")}
          </Button>
        ) : (
          <Button asChild className="h-10 flex-1">
            <Link to="/orders/$orderId" params={{ orderId: order.id }}>
              {t("orders.details")}
            </Link>
          </Button>
        )}
        {onReject ? (
          <Button variant="outline" className="h-10" onClick={onReject} disabled={busy}>
            {t("orders.reject")}
          </Button>
        ) : null}
      </div>
    </article>
  );
}
