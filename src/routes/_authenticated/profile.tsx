import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  BadgeCheck,
  History,
  LifeBuoy,
  LogOut,
  Mail,
  Pencil,
  Settings,
  Scale,
  ShieldCheck,
  Star,
  Wallet,
  ClipboardCheck,
  ChevronLeft,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { listRiderVerifications } from "@/data/api/admin-api";
import { isDemoMode } from "@/features/demo/demo-account";
import { AppShell } from "@/components/layout/app-shell";
import { operationalCity } from "@/data/operational-hubs";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { AvailabilityBadge } from "@/components/common/status-badge";
import { useI18n } from "@/i18n/i18n-provider";
import { useBi } from "@/i18n/bilingual";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { useSession } from "@/features/session/session-context";
import { maskValue } from "@/features/session/security";
import { PAYOUT_WALLET_LABELS, readPayoutWallet } from "@/features/wallet/payout-wallet";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "حساب المندوب — مندوب أهو" },
      { name: "description", content: "بيانات حسابك، مركبتك، ومستنداتك الموثقة." },
      { property: "og:title", content: "حساب المندوب — مندوب أهو" },
      { property: "og:description", content: "إدارة بياناتك ومستنداتك كمندوب توصيل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { text } = useLocalizedText();
  const { t, locale } = useI18n();
  const bi = useBi();
  // The review desk only shows for accounts the backend recognises as operators.
  // Demo mode has no backend, so skip the probe instead of logging a 404.
  const operatorProbe = useQuery({
    queryKey: ["admin", "probe"],
    queryFn: () => listRiderVerifications("pending"),
    enabled: !isDemoMode(),
    staleTime: 10 * 60_000,
    retry: false,
  });
  const isOperator = Array.isArray(operatorProbe.data);
  const { driver, signOut } = useSession();
  const navigate = useNavigate();
  const wallet = readPayoutWallet(driver?.id);
  const email = (driver as { email?: string } | null)?.email;

  return (
    <AppShell title={t("profile.title")}>
      <section className="flex flex-col items-center pt-4 text-center">
        <div className="flex size-28 items-center justify-center overflow-hidden rounded-full bg-primary/12 text-4xl font-extrabold text-primary">
          {driver?.avatarUrl ? (
            <img src={driver.avatarUrl} alt={driver.fullName} className="size-full object-cover" />
          ) : (
            (driver?.fullName?.[0] ?? "?")
          )}
        </div>
        <Button asChild variant="secondary" className="mt-4 h-11 rounded-full px-6 font-bold">
          <Link to="/profile/edit">
            <Pencil className="size-4" />
            {bi("تعديل الصورة", "Edit picture")}
          </Link>
        </Button>
        <p className="mt-4 text-xl font-extrabold">{driver?.fullName}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          ID <span className="font-bold text-foreground" dir="ltr">{driver?.id.slice(-7).toUpperCase()}</span>
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {driver ? <AvailabilityBadge status={driver.availability} /> : null}
          {driver?.rated === false ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
              <Star className="size-3.5" /> {bi("لا توجد تقييمات بعد", "No ratings yet")}
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 text-xs font-bold text-foreground"
              aria-label={bi(`تقييمك ${driver?.rating.toFixed(1)} من 5`, `Your rating is ${driver?.rating.toFixed(1)} out of 5`)}
            >
              <Star className="size-3.5 fill-warning text-warning" /> <span dir="ltr">{driver?.rating.toFixed(1)}</span>
              {typeof driver?.ratingCount === "number" && driver.ratingCount > 0 ? (
                <span className="font-medium text-muted-foreground">({driver.ratingCount} {bi("تقييم", driver.ratingCount === 1 ? "rating" : "ratings")})</span>
              ) : null}
            </span>
          )}
          {driver?.documentsVerified ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
              <BadgeCheck className="size-3.5" /> {t("profile.verified")}
            </span>
          ) : null}
        </div>
      </section>

      <nav className="mt-6 divide-y divide-border">
        <ListRow to="/profile/edit" label={bi("الحساب", "Account")} hint={email || maskValue(driver?.phone ?? "")} />
        <ListRow
          to="/profile/edit"
          label={bi("محفظة استلام الفلوس", "Payout wallet")}
          hint={wallet ? `${bi(PAYOUT_WALLET_LABELS[wallet.type].ar, PAYOUT_WALLET_LABELS[wallet.type].en)} · ${wallet.account}` : bi("لم تُضف بعد — أضفها لاستلام التحويلات", "Not added — add it to receive transfers")}
        />
        <ListRow to="/verification" label={bi("المركبة والمستندات", "Vehicle & documents")} hint={driver?.documentsVerified ? t("profile.verified") : t("verify.pending")} />
        <ListRow to="/security" label={bi("الأمان وكلمة المرور", "Security")} />
        <ListRow to="/history" label={t("orders.history")} />
        <ListRow to="/support" label={t("support.title")} />
        <ListRow to="/privacy" label={bi("سياسة الخصوصية", "Privacy policy")} />
        <ListRow to="/terms" label={bi("شروط الاستخدام", "Terms of service")} />
        {isOperator ? <ListRow to="/admin/verification" label={bi("مراجعة التوثيق", "Verification review")} /> : null}
        <div className="flex items-center justify-between py-4 text-sm">
          <span className="text-muted-foreground">{t("auth.city")} · {t("profile.joined")}</span>
          <span className="font-semibold">
            {text(operationalCity(driver?.city) ?? bi("لم تحدد الإدارة مدينة التشغيل", "Operating city not assigned"))} · {driver ? new Date(driver.joinedAt).toLocaleDateString(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB") : "—"}
          </span>
        </div>
      </nav>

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
  to:
    | "/wallet"
    | "/history"
    | "/settings"
    | "/security"
    | "/support"
    | "/verification"
    | "/admin/verification";
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-center text-xs font-semibold transition-colors hover:bg-accent"
    >
      <span className="text-primary">{icon}</span>
      {label}
    </Link>
  );
}

function ListRow({
  to,
  label,
  hint,
}: {
  to: "/profile/edit" | "/verification" | "/security" | "/history" | "/support" | "/admin/verification" | "/privacy" | "/terms";
  label: string;
  hint?: string | undefined;
}) {
  return (
    <Link to={to} className="flex items-center gap-3 py-4">
      <span className="flex-1 text-base font-bold">{label}</span>
      {hint ? <span className="max-w-[45%] truncate text-xs text-muted-foreground">{hint}</span> : null}
      <ChevronLeft className="size-5 text-muted-foreground" />
    </Link>
  );
}
