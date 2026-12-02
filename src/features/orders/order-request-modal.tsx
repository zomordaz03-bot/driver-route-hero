import { useEffect, useState } from "react";
import { Bike, MapPin, Store, Timer } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/i18n-provider";
import type { Order } from "@/data/types";
import { KioskFundingNotice } from "./kiosk-funding-notice";
import { offerSecondsRemaining } from "./offer-policy";

export function OrderRequestModal({
  order,
  open,
  busy,
  onAccept,
  onDecline,
  onNoFunds,
  onDismiss,
}: {
  order: Order | null;
  open: boolean;
  busy?: boolean;
  onAccept: (order: Order) => void;
  onDecline: (order: Order) => void;
  onNoFunds: (order: Order) => void;
  onDismiss?: (order: Order) => void;
}) {
  const { t, formatMoney } = useI18n();
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (!open || !order) return;
    setSeconds(offerSecondsRemaining(order.offerExpiresAt));
    const id = setInterval(() => setSeconds(offerSecondsRemaining(order.offerExpiresAt)), 1000);
    return () => clearInterval(id);
  }, [open, order]);

  useEffect(() => {
    if (open && order && seconds === 0 && !busy) (onDismiss ?? onDecline)(order);
  }, [seconds, open, order, onDecline, onDismiss, busy]);

  if (!order) return null;
  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (!next && !busy) (onDismiss ?? onDecline)(order);
    }}>
      <DialogContent className="max-w-md gap-0 overflow-hidden rounded-3xl p-0">

        <div className="bg-primary px-5 py-4 text-primary-foreground">
          <DialogDescription className="text-xs text-primary-foreground/80">{t("orders.requestHint")}</DialogDescription>
          <div className="flex items-end justify-between">
            <DialogTitle className="text-lg font-extrabold">{t("orders.request")}</DialogTitle>
            {seconds !== null ? <span className="text-2xl font-extrabold tabular-nums">{seconds}s</span> : null}
          </div>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold" dir="ltr">
              {order.code}
            </span>
            <span className="text-xl font-extrabold text-primary">
              {formatMoney(order.driverPayout)}
            </span>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-2">
              <Store className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p className="font-semibold">{order.store.name}</p>
                <p className="text-xs text-muted-foreground">{order.store.address}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p className="font-semibold">{order.customer.name}</p>
                <p className="text-xs text-muted-foreground">{order.customer.address}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Bike className="size-3.5" /> {order.distanceKm} {t("common.km")}
            </span>
            <span className="inline-flex items-center gap-1">
              <Timer className="size-3.5" /> {order.etaMinutes} {t("common.min")}
            </span>
            <span className="ms-auto font-semibold text-foreground">
              {order.paymentMethod === "cash" ? t("orders.cash") : t("orders.card")}
            </span>
          </div>

          <KioskFundingNotice order={order} onNoFunds={() => onNoFunds(order)} busy={busy || seconds === 0} />

          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-12 flex-1 text-base"
              disabled={busy || seconds === 0}
              onClick={() => onDecline(order)}
            >
              {t("orders.reject")}
            </Button>
            <Button
              className="h-12 flex-[2] text-base"
              disabled={busy || seconds === 0}
              onClick={() => onAccept(order)}
            >
              {t("orders.accept")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
