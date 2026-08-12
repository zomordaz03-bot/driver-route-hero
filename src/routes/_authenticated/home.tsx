import { createFileRoute, Link } from "@tanstack/react-router";
import { Star, Package, Wallet, TrendingUp, Power, LifeBuoy, History } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { StatsSkeleton, ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useSession } from "@/features/session/session-context";
import { useActiveOrder, useEarnings } from "@/features/data-hooks";
import { OrderCard } from "@/features/orders/order-card";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "لوحة المندوب — مندوب أهو" },
      { name: "description", content: "تابع حالتك، الطلب الجاري، وأرباح اليوم من مكان واحد." },
      { property: "og:title", content: "لوحة المندوب — مندوب أهو" },
      { property: "og:description", content: "كل ما تحتاجه لبدء يوم عمل ناجح." },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { t, formatMoney } = useI18n();
  const { driver, setAvailability } = useSession();
  const earnings = useEarnings("today");
  const active = useActiveOrder();

  const isOnline = driver?.availability !== "offline";
  const locked = driver?.availability === "on_delivery";

  return (
    <AppShell title={`${t("home.greeting")} ${driver?.fullName ?? ""}`}>
      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Power className="size-5" />
            </span>
            <div>
              <p className="text-sm font-bold">
                {isOnline ? t("status.goOffline") : t("status.goOnline")}
              </p>
              <p className="text-xs text-muted-foreground">
                {isOnline ? t("status.online") : t("home.offlineHint")}
              </p>
            </div>
          </div>
          <Switch
            checked={isOnline}
            disabled={locked}
            onCheckedChange={async (checked) => {
              await setAvailability(checked ? "online" : "offline");
              toast.success(checked ? t("status.online") : t("status.offline"));
            }}
          />
        </div>
      </section>

      <section className="mt-4">
        {earnings.isPending ? (
          <StatsSkeleton />
        ) : earnings.isError ? (
          <ErrorState onRetry={() => earnings.refetch()} />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              icon={<Wallet className="size-4" />}
              label={t("home.todayEarnings")}
              value={formatMoney(earnings.data.total)}
              highlight
            />
            <StatCard
              icon={<Package className="size-4" />}
              label={t("home.todayOrders")}
              value={String(earnings.data.deliveries)}
            />
            <StatCard
              icon={<Star className="size-4" />}
              label={t("home.rating")}
              value={driver ? driver.rating.toFixed(2) : "—"}
            />
            <StatCard
              icon={<TrendingUp className="size-4" />}
              label={t("home.acceptance")}
              value={driver ? `${Math.round(driver.acceptanceRate * 100)}%` : "—"}
            />
          </div>
        )}
      </section>

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-bold text-muted-foreground">{t("home.activeOrder")}</h2>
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
      </section>

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-bold text-muted-foreground">{t("home.quickActions")}</h2>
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
      </section>
    </AppShell>
  );
}

function StatCard({
  icon,
  label,
  value,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={
        highlight
          ? "rounded-2xl bg-primary p-4 text-primary-foreground"
          : "rounded-2xl border border-border bg-card p-4"
      }
    >
      <div className="flex items-center gap-1.5 text-xs opacity-80">
        {icon}
        {label}
      </div>
      <p className="mt-2 text-xl font-extrabold">{value}</p>
    </div>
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
