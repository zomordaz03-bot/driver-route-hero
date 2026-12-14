import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Star,
  Package,
  Wallet,
  TrendingUp,
  Power,
  LifeBuoy,
  History,
  ShieldAlert,
  Phone,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { DemandNudgeCard } from "@/features/demand/demand-nudge-card";
import { AvailabilityBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { StatsSkeleton, ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useSession } from "@/features/session/session-context";
import { useActiveOrder, useEarnings } from "@/features/data-hooks";
import { OrderCard } from "@/features/orders/order-card";
import { Section, Surface } from "@/components/common/section";
import { StatTile, ProgressStat } from "@/components/common/stat-tile";
import { CampaignGallery } from "@/features/campaigns/campaign-gallery";
import { DRIVER_REVIEW_NOTICE, DRIVER_REVIEW_NOTICE_EN, isDriverActivated } from "@/features/session/driver-review-policy";
import { AhoLogo } from "@/components/common/aho-logo";
import { supportTel } from "@/lib/support-contact";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "لوحة المندوب — مندوب أهو" },
      { name: "description", content: "تابع حالتك، الطلب الجاري، وأرباح اليوم من مكان واحد." },
      { property: "og:title", content: "لوحة المندوب — مندوب أهو" },
      { property: "og:description", content: "كل ما تحتاجه لبدء يوم عمل ناجح." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { t, formatMoney, locale } = useI18n();
  const { driver, setAvailability } = useSession();
  const earnings = useEarnings("today");
  const active = useActiveOrder();

  const isOnline = driver?.availability !== "offline";
  const locked =
    driver?.availability === "on_delivery" || driver?.availability === "on_pickup";

  return (
    <AppShell title={`${t("home.greeting")} ${driver?.fullName ?? ""}`}>
      <div className="mb-4 flex items-center justify-between border-b border-primary/20 pb-4"><AhoLogo className="h-14" /><Button asChild variant="outline" className="h-11"><a href={supportTel()}><Phone className="size-4" />{t("support.call")}</a></Button></div>
      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Power className="size-5" />
            </span>
            <div>
              <p className="text-sm font-bold">{t("home.status")}</p>
              <p className="text-xs text-muted-foreground">
                {locked ? t("orders.active") : isOnline ? t("status.online") : t("home.offlineHint")}
              </p>
            </div>
          </div>
          {driver ? <AvailabilityBadge status={driver.availability} /> : null}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {(["offline", "online", "busy"] as const).map((status) => (
            <Button
              key={status}
              size="sm"
              variant={driver?.availability === status ? "default" : "outline"}
              disabled={locked || (!isDriverActivated(driver) && status !== "offline")}
              onClick={async () => {
                if (driver?.availability === status) return;
                toast.success(t(`status.${status}`));
                try {
                  await setAvailability(status);
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : t(`status.${status}`));
                }
              }}
            >
              {t(`status.${status}`)}
            </Button>
          ))}
        </div>
        {locked ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {locale === "ar" ? "لا يمكن تغيير حالتك أثناء تنفيذ طلب جارٍ." : "Availability cannot change during an active delivery."}
          </p>
        ) : null}
      </section>

      <DemandNudgeCard />
      {driver && !driver.documentsVerified ? (
        <Link
          to="/verification"
          className="mt-4 flex animate-fade-up items-center gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3"
        >
          <ShieldAlert className="size-5 shrink-0 text-warning" />
          <span className="flex-1 text-xs">
            <span className="block text-sm font-bold">{t("verify.pending")}</span>
            <span className="block leading-6 text-muted-foreground">{locale === "ar" ? DRIVER_REVIEW_NOTICE : DRIVER_REVIEW_NOTICE_EN}</span>
          </span>
        </Link>
      ) : null}

      <Section>
        {earnings.isPending ? (
          <StatsSkeleton />
        ) : earnings.isError ? (
          <ErrorState onRetry={() => earnings.refetch()} />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              icon={<Wallet className="size-4" />}
              label={t("home.todayEarnings")}
              value={formatMoney(earnings.data.total)}
              tone="primary"
            />
            <StatTile
              icon={<Package className="size-4" />}
              label={t("home.todayOrders")}
              value={String(earnings.data.deliveries)}
            />
            <StatTile
              icon={<Star className="size-4" />}
              label={t("home.rating")}
              value={driver ? driver.rating.toFixed(2) : "—"}
            />
            <StatTile
              icon={<TrendingUp className="size-4" />}
              label={t("home.acceptance")}
              value={driver ? `${Math.round(driver.acceptanceRate * 100)}%` : "—"}
            />
          </div>
        )}
      </Section>

      {driver ? (
        <Section title={t("home.performance")}>
          <Surface className="space-y-4">
            <ProgressStat
              label={t("home.acceptance")}
              value={`${Math.round(driver.acceptanceRate * 100)}%`}
              percent={driver.acceptanceRate * 100}
            />
            <ProgressStat
              label={t("home.completion")}
              value={`${Math.round((driver.completionRate ?? driver.acceptanceRate) * 100)}%`}
              percent={(driver.completionRate ?? driver.acceptanceRate) * 100}
            />
            <ProgressStat
              label={t("home.rating")}
              value={driver.rating.toFixed(2)}
              percent={(driver.rating / 5) * 100}
            />
          </Surface>
        </Section>
      ) : null}

      <Section title={t("home.activeOrder")}>
        {active.isPending ? (
          <ListSkeleton count={1} />
        ) : active.isError ? (
          <ErrorState onRetry={() => active.refetch()} />
        ) : active.data ? (
          <OrderCard order={active.data} />
        ) : (
          <EmptyState
            title={t("orders.noActive")}
            description={t("orders.noAvailable")}
            action={
              <Button asChild size="sm" variant="outline">
                <Link to="/orders/available">{t("orders.available")}</Link>
              </Button>
            }
          />
        )}
      </Section>

      <Section title={t("home.quickActions")}>
        <div className="grid grid-cols-3 gap-3">
          <QuickAction to="/wallet" label={t("wallet.title")} icon={<Wallet className="size-5" />} />
          <QuickAction
            to="/history"
            label={t("orders.history")}
            icon={<History className="size-5" />}
          />
          <QuickAction
            to="/support"
            label={t("support.title")}
            icon={<LifeBuoy className="size-5" />}
          />
        </div>
      </Section>
      <CampaignGallery />
    </AppShell>
  );
}




function QuickAction({
  to,
  label,
  icon,
}: {
  to: "/wallet" | "/history" | "/support";
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
    >
      <span className="text-primary">{icon}</span>
      {label}
    </Link>
  );
}
