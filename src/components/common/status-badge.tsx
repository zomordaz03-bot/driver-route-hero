import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/i18n-provider";
import type { DriverAvailability, OrderStatus } from "@/data/types";

const availabilityStyles: Record<DriverAvailability, string> = {
  offline: "bg-muted text-muted-foreground",
  online: "bg-success/15 text-success",
  busy: "bg-warning/20 text-warning",
  on_pickup: "bg-warning/15 text-warning",
  on_delivery: "bg-info/15 text-info",
};

const orderStatusStyles: Record<OrderStatus, string> = {
  pending: "bg-warning/20 text-warning",
  offered: "bg-warning/20 text-warning",
  accepted: "bg-info/15 text-info",
  rejected: "bg-muted text-muted-foreground",
  arriving_pickup: "bg-info/15 text-info",
  arrived_pickup: "bg-info/15 text-info",
  picked_up: "bg-primary/15 text-primary",
  on_the_way: "bg-primary/15 text-primary",
  arrived_customer: "bg-primary/15 text-primary",
  delivered: "bg-success/15 text-success",
  cancelled: "bg-destructive/10 text-destructive",
};

export function AvailabilityBadge({
  status,
  className,
}: {
  status: DriverAvailability;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
        availabilityStyles[status],
        className,
      )}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current" />
      {t(`status.${status}`)}
    </span>
  );
}

export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
        orderStatusStyles[status],
        className,
      )}
    >
      {t(`orderStatus.${status}`)}
    </span>
  );
}
