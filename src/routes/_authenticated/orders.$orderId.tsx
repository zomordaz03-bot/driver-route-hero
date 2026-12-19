import { createFileRoute, Link } from "@tanstack/react-router";
import { Navigation, Phone, Store, MapPin, MessageCircle } from "lucide-react";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { OrderStatusBadge } from "@/components/common/status-badge";
import { useI18n } from "@/i18n/i18n-provider";
import { useOrder } from "@/features/data-hooks";
import { computeOrderEarnings } from "@/data/earnings-ledger";
import { OrderTimeline } from "@/features/orders/order-timeline";
import { OrderProofStatus } from "@/features/orders/order-proof-status";
import { OrderPricingCard } from "@/features/orders/order-pricing-card";
import { SupervisorCallButton } from "@/features/orders/supervisor-call-button";
import { isTrackedStatus } from "@/features/navigation/background-tracking";

export const Route = createFileRoute("/_authenticated/orders/$orderId")({
  head: () => ({
    meta: [
      { title: "تفاصيل الطلب — مندوب أهو" },
      { name: "description", content: "كل تفاصيل الطلب: الأصناف، العناوين، العائد وطريقة الدفع." },
      { property: "og:title", content: "تفاصيل الطلب — مندوب أهو" },
      { property: "og:description", content: "تفاصيل كاملة قبل وأثناء التوصيل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrderDetailsPage,
});

function OrderDetailsPage() {
  const { orderId } = Route.useParams();
  const { t, formatMoney } = useI18n();
  const { text } = useLocalizedText();
  const query = useOrder(orderId);
  const money = query.data ? computeOrderEarnings(query.data) : null;


  return (
    <AppShell title={t("orders.details")} showBack>
      {query.isPending ? (
        <ListSkeleton count={2} />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-4">
            <span className="text-lg font-extrabold" dir="ltr">
              {query.data.code}
            </span>
            <OrderStatusBadge status={query.data.status} />
          </div>

          <OrderPricingCard order={query.data} />

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-3 text-sm font-bold">{t("orders.timeline")}</h2>
            <OrderTimeline order={query.data} />
          </section>

          {/* Handover proof is irrelevant once an order is cancelled. */}
          {query.data.status === "cancelled" ? null : <OrderProofStatus orderId={orderId} />}

          {/* Only while the driver is actually carrying the order. */}
          {isTrackedStatus(query.data.status) ? <SupervisorCallButton /> : null}

          {query.data.status !== "cancelled" && query.data.status !== "delivered" ? (
            <Button asChild variant="outline" className="h-12 w-full">
              <Link to="/orders/$orderId/chat" params={{ orderId }}><MessageCircle className="size-4" />{text("محادثة العميل")}</Link>
            </Button>
          ) : null}

          <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <Party
              icon={<Store className="size-4" />}
              label={t("orders.pickup")}
              name={query.data.store.name}
              address={query.data.store.address}
              note={query.data.store.note}
              phone={query.data.store.phone}
            />
            <Separator />
            <Party
              icon={<MapPin className="size-4" />}
              label={t("orders.dropoff")}
              name={query.data.customer.name}
              address={query.data.customer.address}
              note={query.data.customer.note}
              phone={query.data.customer.phone}
            />
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-3 text-sm font-bold">{t("orders.items")}</h2>
            <ul className="space-y-2 text-sm">
              {query.data.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2">
                  <span>
                    {item.qty} × {item.name}
                  </span>
                  <span className="text-muted-foreground">{formatMoney(item.price * item.qty)}</span>
                </li>
              ))}
            </ul>
            <Separator className="my-3" />
            <Row label={t("orders.total")} value={formatMoney(query.data.total)} />
            <Row
              label={t("orders.payment")}
              value={query.data.paymentMethod === "cash" ? t("orders.cash") : t("orders.card")}
            />
            <Row
              label={t("orders.distance")}
              value={`${query.data.distanceKm} ${t("common.km")}`}
            />
            <Row label={t("flow.deliveryFee")} value={formatMoney(money?.base ?? 0)} />
            {(money?.distanceBonus ?? 0) > 0 ? (
              <Row label={t("earnings.bonus")} value={formatMoney(money?.distanceBonus ?? 0)} />
            ) : null}
            {(money?.extra ?? 0) > 0 ? (
              <Row label={t("earnings.tips")} value={formatMoney(money?.extra ?? 0)} />
            ) : null}
            <Row label={t("orders.fee")} value={formatMoney(money?.total ?? 0)} emphasise />
          </section>

          <div className="grid grid-cols-2 gap-3">
            <Button asChild className="h-11">
              <Link to="/navigate/$orderId" params={{ orderId }}>
                <Navigation className="size-4" />
                {t("orders.navigate")}
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-11">
              <a href={`tel:${query.data.customer.phone}`}>
                <Phone className="size-4" />
                {t("orders.callCustomer")}
              </a>
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Party({
  icon,
  label,
  name,
  address,
  note,
  phone,
}: {
  icon: React.ReactNode;
  label: string;
  name: string;
  address: string;
  note?: string | undefined;
  phone: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <p className="font-bold">{name}</p>
        <p className="text-sm text-muted-foreground">{address}</p>
        {note ? <p className="mt-1 text-xs text-info">{note}</p> : null}
      </div>
      <a
        href={`tel:${phone}`}
        className="flex size-9 items-center justify-center rounded-lg border border-border text-primary"
        aria-label="call"
      >
        <Phone className="size-4" />
      </a>
    </div>
  );
}

function Row({
  label,
  value,
  emphasise,
}: {
  label: string;
  value: string;
  emphasise?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={emphasise ? "text-base font-extrabold text-primary" : "font-semibold"}>
        {value}
      </span>
    </div>
  );
}
