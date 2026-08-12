import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BadgeCheck, History, LogOut, Settings, Star, Wallet } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { AvailabilityBadge } from "@/components/common/status-badge";
import { useI18n } from "@/i18n/i18n-provider";
import { useSession } from "@/features/session/session-context";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "حساب المندوب — مندوب أهو" },
      { name: "description", content: "بيانات حسابك، مركبتك، ومستنداتك الموثقة." },
      { property: "og:title", content: "حساب المندوب — مندوب أهو" },
      { property: "og:description", content: "إدارة بياناتك ومستنداتك كمندوب توصيل." },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { t } = useI18n();
  const { driver, signOut } = useSession();
  const navigate = useNavigate();

  return (
    <AppShell title={t("profile.title")}>
      <section className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/12 text-xl font-extrabold text-primary">
          {driver?.fullName?.[0] ?? "?"}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-extrabold">{driver?.fullName}</p>
          <p className="text-sm text-muted-foreground" dir="ltr">
            {driver?.phone}
          </p>
          <div className="mt-2 flex items-center gap-2">
            {driver ? <AvailabilityBadge status={driver.availability} /> : null}
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning">
              <Star className="size-3.5" /> {driver?.rating.toFixed(2)}
            </span>
          </div>
        </div>
      </section>

      <section className="mt-4 space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
        <Row label={t("profile.vehicle")} value={`${driver?.vehicle} · ${driver?.plateNumber}`} />
        <Separator />
        <Row label={t("auth.city")} value={driver?.city ?? "—"} />
        <Separator />
        <Link to="/verification" className="flex items-center justify-between gap-2 py-1">
          <span className="text-muted-foreground">{t("profile.documents")}</span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            {driver?.documentsVerified ? <BadgeCheck className="size-4 text-success" /> : null}
            {driver?.documentsVerified ? t("profile.verified") : t("verify.pending")}
          </span>
        </Link>
        <Separator />
        <Row
          label={t("profile.joined")}
          value={driver ? new Date(driver.joinedAt).toLocaleDateString("ar-EG") : "—"}
        />
      </section>

      <section className="mt-4 grid grid-cols-3 gap-3">
        <Tile to="/wallet" label={t("wallet.title")} icon={<Wallet className="size-5" />} />
        <Tile to="/history" label={t("orders.history")} icon={<History className="size-5" />} />
        <Tile to="/settings" label={t("settings.title")} icon={<Settings className="size-5" />} />
      </section>

      <Button
        variant="outline"
        className="mt-6 h-11 w-full text-destructive"
        onClick={async () => {
          await signOut();
          navigate({ to: "/login", replace: true });
        }}
      >
        <LogOut className="size-4" />
        {t("auth.logout")}
      </Button>
    </AppShell>
  );
}

function Row({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="inline-flex items-center gap-1.5 font-semibold">
        {icon}
        {value}
      </span>
    </div>
  );
}

function Tile({
  to,
  label,
  icon,
}: {
  to: "/wallet" | "/history" | "/settings";
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-xs font-semibold transition-colors hover:bg-accent"
    >
      <span className="text-primary">{icon}</span>
      {label}
    </Link>
  );
}
