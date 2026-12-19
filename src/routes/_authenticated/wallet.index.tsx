import { savedLocale } from "@/i18n/locale-policy";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ShiftFinanceSummary } from "@/features/wallet/shift-finance-summary";
import { WeeklyInsightsCard } from "@/features/wallet/weekly-insights-card";
import { useCashBlock } from "@/features/wallet/use-cash-block";
import { EXPANDED_CASH_LIMIT, NEW_RIDER_CASH_LIMIT } from "@/features/wallet/cash-limit";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Clock,
  Gift,
  History,
  RotateCcw,
  ShieldCheck,
  Package,
  Wallet as WalletIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { StatsSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useWallet, useWithdrawals } from "@/features/data-hooks";
import { WithdrawalStatusBadge } from "@/features/wallet/withdrawal-status-badge";
import type { WalletTransaction } from "@/data/types";

export const Route = createFileRoute("/_authenticated/wallet/")({
  head: () => ({
    meta: [
      { title: "المحفظة — مندوب أهو" },
      { name: "description", content: "رصيدك، النقدية بحوزتك، طلبات السحب وكل حركاتك المالية." },
      { property: "og:title", content: "المحفظة — مندوب أهو" },
      { property: "og:description", content: "تابع رصيدك واطلب السحب في أي وقت." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WalletPage,
});


type Filter = "all" | "in" | "out";

const TX_ICON: Record<WalletTransaction["type"], typeof Package> = {
  delivery: Package,
  bonus: Gift,
  payout: ArrowUpRight,
  cash_collected: Banknote,
  compensation: ShieldCheck,
  cash_return: RotateCcw,
  adjustment: ShieldCheck,
};

function WalletPage() {
  const { text, template, display } = useLocalizedText();
  const { t, formatMoney } = useI18n();
  const wallet = useWallet();
  const cash = useCashBlock();
  const withdrawals = useWithdrawals();
  const [filter, setFilter] = useState<Filter>("all");

  const pending = useMemo(
    () =>
      (withdrawals.data ?? [])
        .filter((item) => item.status === "pending" || item.status === "approved")
        .reduce((total, item) => total + item.amount, 0),
    [withdrawals.data],
  );

  const transactions = useMemo(() => {
    const items = wallet.data?.transactions ?? [];
    if (filter === "in") return items.filter((tx) => tx.amount >= 0);
    if (filter === "out") return items.filter((tx) => tx.amount < 0);
    return items;
  }, [wallet.data, filter]);

  return (
    <AppShell title={t("wallet.title")}>
      {wallet.isPending ? (
        <StatsSkeleton />
      ) : wallet.isError ? (
        <ErrorState onRetry={() => wallet.refetch()} />
      ) : (
        <div className="space-y-5">
          {/* Balance — delivery-app style */}
          <section className="-mx-4 border-b-8 border-muted px-4 pb-6">
            <p className="text-sm font-semibold text-muted-foreground">{text("الرصيد الحالي")}</p>
            <p className="mt-1 text-4xl font-extrabold tracking-tight">
              {formatMoney(Math.max(0, (wallet.data.balance ?? 0) - pending))}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {text("الرصيد بما في ذلك الموجود في قائمة الانتظار:")}{" "}{formatMoney(wallet.data.balance ?? 0)}
            </p>

            {/* Cash in hand vs limit */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{text("نقدية معاك:")}{" "}{formatMoney(wallet.data.cashInHand)}</span>
                <span className="text-muted-foreground">{text("حدّك")}{" "}{formatMoney(cash.limit)}</span>
              </div>
              <div className="relative mt-2 h-3 rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${cash.blocked ? "bg-destructive" : "bg-primary"}`}
                  style={{ width: `${Math.min(100, (wallet.data.cashInHand / cash.limit) * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {cash.limit === NEW_RIDER_CASH_LIMIT
                  ? template("مندوب جديد: الحد {{0}} — بيتوسع لـ {{1}} بعد أسبوعين شغل", [formatMoney(NEW_RIDER_CASH_LIMIT), formatMoney(EXPANDED_CASH_LIMIT)])
                  : template("الحد الموسّع {{0}}", [formatMoney(EXPANDED_CASH_LIMIT)])}
              </p>
              {cash.blocked && (
                <p className="mt-2 rounded-lg bg-destructive/10 p-2 text-xs font-semibold text-destructive">
                  {text("كاش بلوك: مش هتستلم طلبات الدفع عند الاستلام لحد ما تورّد النقدية. الطلبات المدفوعة أونلاين شغالة عادي.")}</p>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button asChild className="h-12 rounded-full bg-foreground text-base font-bold text-background hover:bg-foreground/90">
                <Link to="/hub-dues">{text("الدفع")}</Link>
              </Button>
              <Button asChild variant="outline" className="h-12 rounded-full text-base font-bold">
                <Link to="/wallet/withdraw">
                  <ArrowUpRight className="size-4" />
                  {t("wallet.withdraw")}
                </Link>
              </Button>
            </div>
          </section>

          <WeeklyInsightsCard />

          <ShiftFinanceSummary finance={wallet.data.shiftFinance} />

          <nav className="-mx-4 border-b-8 border-muted">
            <Link to="/payments" className="flex items-center gap-3 px-4 py-4 font-bold">
              <History className="size-5" />
              <span className="flex-1">{text("المعاملات والدفعات")}</span>
              <ArrowDownLeft className="size-4 rotate-45 text-muted-foreground" />
            </Link>
            <a href="#withdrawals" className="flex items-center gap-3 px-4 py-4 font-bold">
              <Clock className="size-5" />
              <span className="flex-1">{text("المعاملات المدرجة في قائمة الانتظار (")}{" "}{formatMoney(pending)})</span>
              <ArrowDownLeft className="size-4 rotate-45 text-muted-foreground" />
            </a>
          </nav>


          {/* Withdrawal requests */}
          <section id="withdrawals">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-bold">{text("طلبات السحب")}</h2>
              <Clock className="size-4 text-muted-foreground" />
            </div>
            {(withdrawals.data ?? []).length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                {text("لا توجد طلبات سحب بعد — اطلب أول تحويل لأرباحك.")}</p>
            ) : (
              <ul className="space-y-2">
                {(withdrawals.data ?? []).slice(0, 4).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold">{formatMoney(item.amount)}</p>
                      <p className="truncate text-xs text-muted-foreground" dir="ltr">
                        {display(item.destination)}
                      </p>
                    </div>
                    <WithdrawalStatusBadge status={item.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Transactions */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <History className="size-4 text-muted-foreground" />
                {t("wallet.transactions")}
              </h2>
              <div className="flex rounded-full bg-muted p-1 text-xs font-semibold">
                {(
                  [
                    ["all", "الكل"],
                    ["in", "وارد"],
                    ["out", "صادر"],
                  ] as [Filter, string][]
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFilter(value)}
                    className={`rounded-full px-3 py-1 transition ${
                      filter === value ? "bg-card shadow-sm" : "text-muted-foreground"
                    }`}
                  >
                    {display(label)}
                  </button>
                ))}
              </div>
            </div>

            {transactions.length === 0 ? (
              <EmptyState title={t("wallet.noTransactions")} />
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                {transactions.map((tx) => {
                  const Icon = TX_ICON[tx.type] ?? Package;
                  const positive = tx.amount >= 0;
                  return (
                    <li key={tx.id} className="flex items-center gap-3 p-4">
                      <span
                        className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
                          positive ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                        }`}
                      >
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{display(tx.description)}</p>
                        <p className="text-xs text-muted-foreground" dir="ltr">
                          {new Date(tx.createdAt).toLocaleString(savedLocale() === "en" ? "en-GB" : "ar-EG-u-nu-latn")}
                        </p>
                      </div>
                      <span
                        className={`flex items-center gap-1 text-sm font-extrabold ${
                          positive ? "text-success" : "text-destructive"
                        }`}
                      >
                        {positive ? (
                          <ArrowDownLeft className="size-3.5" />
                        ) : (
                          <ArrowUpRight className="size-3.5" />
                        )}
                        {formatMoney(Math.abs(tx.amount))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
