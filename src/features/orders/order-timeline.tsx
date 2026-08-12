import { Check, Clock, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/i18n-provider";
import type { Order, OrderStatus } from "@/data/types";

const flow: OrderStatus[] = ["pending", "accepted", "picked_up", "delivering", "delivered"];

export function OrderTimeline({ order }: { order: Order }) {
  const { t, locale } = useI18n();
  const cancelled = order.status === "cancelled";
  const currentIndex = cancelled ? -1 : flow.indexOf(order.status);
  const time = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(order.createdAt));

  const steps = cancelled ? (["pending", "cancelled"] as OrderStatus[]) : flow;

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
            {index === 0 ? <p className="text-xs text-muted-foreground">{time}</p> : null}
          </li>
        );
      })}
    </ol>
  );
}
