import { savedLocale } from "@/i18n/locale-policy";
import { localizeText } from "@/i18n/localize-text";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { hasFixedPickup } from "@/features/orders/store-kind";
import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { Crosshair, LocateFixed, MapPin, Navigation, Phone, Play, Square, Store, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useOrder } from "@/features/data-hooks";
import {
  isValidPoint,
  requestLocationPermission,
  useDriverLocation,
  useLocationPermission,
  type RoutePath,
} from "@/features/navigation/geo";
import { isPickupPhase } from "@/features/orders/order-flow";
import type { TranslationKey } from "@/i18n/translations";
import { useCoarsePoint, useNavigationSession } from "@/features/navigation/use-navigation-session";
import { useLocationBroadcast } from "@/features/navigation/location-broadcast";
import { useOrderStatusChange, useUpdatedAgo } from "@/features/orders/use-live-order";
import { NAV_STOP_REASONS, ReasonDialog } from "@/features/orders/reason-dialog";
import { useOrderActions } from "@/features/data-hooks";
import { canTransition } from "@/features/orders/order-flow";
import { toAppError } from "@/data/api/client";
import { notifyLifecycle } from "@/features/notifications/lifecycle-alerts";

const DeliveryMap = lazy(() => import("@/components/map/delivery-map"));

export const Route = createFileRoute("/_authenticated/navigate/$orderId")({
  head: () => ({
    meta: [
      { title: "الملاحة — مندوب أهو" },
      { name: "description", content: "خريطة تفاعلية بموقعك الحالي ومسار التوصيل خطوة بخطوة." },
      { property: "og:title", content: "الملاحة — مندوب أهو" },
      { property: "og:description", content: "اتبع المسار الأسرع لتسليم الطلب في الوقت." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NavigationPage,
});

function MapFallback() {
  return <div className="h-72 w-full animate-pulse rounded-2xl bg-muted" />;
}

function NavigationPage() {
  const { text, template, display } = useLocalizedText();
  const { orderId } = Route.useParams();
  const { t } = useI18n();
  const query = useOrder(orderId, true);
  const [follow, setFollow] = useState(true);
  const [route, setRoute] = useState<RoutePath | null>(null);
  const [confirmStop, setConfirmStop] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const { setStatus } = useOrderActions();
  const nav = useNavigationSession(orderId);
  const permission = useLocationPermission();
  const location = useDriverLocation(true, nav.active ? "precise" : "economy");
  const driverPoint = useCoarsePoint(location.position);
  const updatedAgo = useUpdatedAgo(query.dataUpdatedAt);

  // Streams the live position + ETA the customer app tracks while navigating.
  useLocationBroadcast(orderId, location.position, {
    enabled: nav.active,
    heading: location.heading,
    accuracy: location.accuracy,
    etaMinutes: route?.durationMinutes ?? null,
    distanceKm: route?.distanceKm ?? null,
    leg: query.data && isPickupPhase(query.data.status) ? "pickup" : "dropoff",
  });


  useOrderStatusChange(query.data, (status) => {
    toast.success(template("تحديث لحظي: {{0}}", [t(`orderStatus.${status}` as TranslationKey)]));
    if (status === "delivered" || status === "cancelled") void nav.stop();
  });

  if (query.isPending) return <AppShellWrap><ListSkeleton count={2} /></AppShellWrap>;
  if (query.isError)
    return (
      <AppShellWrap>
        <ErrorState onRetry={() => query.refetch()} />
      </AppShellWrap>
    );

  const order = query.data;
  const toStore = isPickupPhase(order.status) && hasFixedPickup(order);
  const target = toStore && isValidPoint(order.store.location) ? order.store : order.customer;
  const distanceKm = route ? route.distanceKm : order.distanceKm;
  const etaMinutes = route && route.durationMinutes > 0 ? route.durationMinutes : order.etaMinutes;
  const canFinish = canTransition(order.status, "delivered");
  const arrival = new Date(Date.now() + etaMinutes * 60_000).toLocaleTimeString(savedLocale() === "en" ? "en-GB" : "ar-EG-u-nu-latn", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <AppShellWrap>
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2">
          <span
            className={`flex items-center gap-2 text-xs font-bold ${nav.active ? "text-success" : "text-muted-foreground"}`}
          >
            <span className="relative flex size-2">
              {nav.active ? (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-70" />
              ) : null}
              <span
                className={`relative inline-flex size-2 rounded-full ${nav.active ? "bg-success" : "bg-muted-foreground"}`}
              />
            </span>
            {nav.active ? text("التنقل جارٍ — الحالة: في التوصيل") : text("التنقل متوقف")}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {query.isFetching ? text("جارٍ التحديث…") : template("آخر تحديث {{0}}", [updatedAgo])}
          </span>
        </div>

        <div className="relative h-72 overflow-hidden rounded-2xl border border-border">
          <ClientOnly fallback={<MapFallback />}>
            <Suspense fallback={<MapFallback />}>
              <DeliveryMap
                store={isValidPoint(order.store.location) ? order.store.location : null}
                customer={order.customer.location}
                driver={driverPoint}
                toStore={toStore}
                followDriver={follow && nav.active}
                onRoute={setRoute}
              />
            </Suspense>
          </ClientOnly>
          <button
            type="button"
            onClick={() => setFollow((value) => !value)}
            className="absolute bottom-3 left-3 z-[500] flex items-center gap-1 rounded-full bg-card/95 px-3 py-2 text-xs font-bold shadow-lg"
          >
            {follow ? <LocateFixed className="size-4 text-primary" /> : <Crosshair className="size-4" />}
            {follow ? text("تتبّع موقعي") : text("تحريك حر")}
          </button>
        </div>

        {route?.notice ? (
          <p className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            {display(route.notice)}
          </p>
        ) : null}



        {location.error ? (
          <div className="space-y-2 rounded-xl bg-destructive/10 px-3 py-2">
            <p className="text-xs font-semibold text-destructive">{display(location.error)}</p>
            {permission !== "granted" ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void requestLocationPermission()}
              >
                {text("السماح بالوصول للموقع")}</Button>
            ) : null}
          </div>
        ) : null}

        <Button
          className="h-12 w-full text-base"
          variant={nav.active ? "outline" : "default"}
          onClick={() => {
            if (nav.active) {
              setConfirmStop(true);
            } else {
              void nav.start();
              toast.success(text("بدأ التنقل — حالتك الآن: في التوصيل"));
            }
          }}
        >
          {nav.active ? <Square className="size-4" /> : <Play className="size-4" />}
          {nav.active ? t("nav.stopConfirm") : text("بدء التنقل")}
        </Button>

        {canFinish ? (
          <Button
            className="h-12 w-full bg-success text-base text-success-foreground hover:bg-success/90"
            disabled={setStatus.isPending}
            onClick={() => setConfirmFinish(true)}
          >
            <CheckCircle2 className="size-4" />
            {t("nav.finish")}
          </Button>
        ) : null}

        <ReasonDialog
          open={confirmStop}
          onOpenChange={setConfirmStop}
          title={t("nav.stopTitle")}
          description={t("nav.stopBody")}
          reasons={NAV_STOP_REASONS}
          confirmLabel={t("nav.stopConfirm")}
          destructive
          onConfirm={(reason) => {
            setConfirmStop(false);
            void nav.stop();
            notifyLifecycle("nav_stopped", {
              orderId: order.id,
              orderCode: order.code,
              ...(reason ? { reason } : {}),
            });
          }}
        />

        <ReasonDialog
          open={confirmFinish}
          onOpenChange={setConfirmFinish}
          title={t("nav.finishTitle")}
          description={t("nav.finishBody")}
          confirmLabel={t("nav.finish")}
          pending={setStatus.isPending}
          onConfirm={(reason) => {
            setConfirmFinish(false);
            setStatus.mutate(
              { id: order.id, status: "delivered" },
              {
                onSuccess: () => {
                  void nav.stop();
                  notifyLifecycle("delivered", {
                    orderId: order.id,
                    orderCode: order.code,
                    reason: t("orderStatus.delivered"),
                    ...(reason ? { note: reason } : {}),
                  });
                },
                onError: (error) => toast.error(localizeText(toAppError(error).message)),
              },
            );
          }}
        />

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{text("المسافة المتبقية")}</p>
            <p className="mt-1 text-lg font-extrabold">
              {distanceKm.toFixed(1)} {t("common.km")}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{text("الوقت المتبقي")}</p>
            <p className="mt-1 text-lg font-extrabold">
              {display(etaMinutes)} {t("common.min")}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{text("وقت الوصول")}</p>
            <p className="mt-1 text-lg font-extrabold">{display(arrival)}</p>
          </div>
        </div>

        <ol className="space-y-2">
          <Step
            icon={<Store className="size-4" />}
            active={toStore}
            title={t("orders.pickup")}
            subtitle={order.store.address}
          />
          <Step
            icon={<MapPin className="size-4" />}
            active={!toStore}
            title={t("orders.dropoff")}
            subtitle={order.customer.address}
          />
        </ol>

        <div className="grid grid-cols-2 gap-3">
          <Button asChild className="h-11">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${target.location.lat},${target.location.lng}&travelmode=driving`}
              target="_blank"
              rel="noreferrer"
            >
              <Navigation className="size-4" />
              {t("orders.navigate")}
            </a>
          </Button>
          <Button asChild variant="outline" className="h-11">
            <a href={`tel:${target.phone}`}>
              <Phone className="size-4" />
              {toStore ? text("اتصال بالمتجر") : t("orders.callCustomer")}
            </a>
          </Button>
        </div>
      </div>
    </AppShellWrap>
  );
}

function AppShellWrap({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <AppShell title={t("nav.map")} showBack>
      {children}
    </AppShell>
  );
}

function Step({
  icon,
  title,
  subtitle,
  active,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  active: boolean;
}) {
  const { display } = useLocalizedText();
  return (
    <li
      className={`flex items-start gap-3 rounded-2xl border p-4 ${
        active ? "border-primary bg-primary/5" : "border-border bg-card"
      }`}
    >
      <span
        className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${
          active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
        }`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold">{display(title)}</p>
        <p className="text-xs text-muted-foreground">{display(subtitle)}</p>
      </div>
    </li>
  );
}
