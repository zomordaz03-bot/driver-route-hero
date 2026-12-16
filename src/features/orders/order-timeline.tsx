import { Check, Clock, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/i18n-provider";
import type { Order, OrderStatus } from "@/data/types";

import { DELIVERY_FLOW } from "./order-flow";

const flow: OrderStatus[] = DELIVERY_FLOW;

export function OrderTimeline({ order }: { order: Order }) {
  const { t, locale } = useI18n();
  const cancelled = order.status === "cancelled";
  const currentIndex = cancelled ? -1 : flow.indexOf(order.status);
  const formatter = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const timeOf = (step: OrderStatus) => {
    const event = order.statusHistory?.find((entry) => entry.status === step);
    if (!event) return null;
    return formatter.format(new Date(event.at));
  };

  const steps = cancelled ? (["accepted", "cancelled"] as OrderStatus[]) : flow;

  return (
    <ol className="relative space-y-4 ps-7">
      <span className="absolute inset-y-2 start-[11px] w-px bg-border" aria-hidden />
      {steps.map((step, index) => {
        const done = !cancelled && index <= currentIndex;
        const active = !cancelled && index === currentIndex;
        const isCancel = step === "cancelled";
        return (
          <li key={step} className="relative animate-fade-up">
            <span
              className={cn(
                "absolute -start-7 flex size-6 items-center justify-center rounded-full border-2 bg-background",
                isCancel && "border-destructive text-destructive",
                !isCancel && done && "border-success bg-success text-success-foreground",
                !isCancel && !done && "border-border text-muted-foreground",
              )}
            >
              {isCancel ? (
                <X className="size-3.5" />
              ) : done ? (
                <Check className="size-3.5" />
              ) : (
                <Clock className="size-3" />
              )}
            </span>
            <p
              className={cn(
                "text-sm font-semibold",
                active && "text-primary",
                !done && !isCancel && "text-muted-foreground",
              )}
            >
              {t(`orderStatus.${step}`)}
            </p>
            {timeOf(step) ? (
              <p className="text-xs text-muted-foreground">{timeOf(step)}</p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
