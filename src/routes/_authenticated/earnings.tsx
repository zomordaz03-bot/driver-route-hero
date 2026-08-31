import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Banknote, Coins, Gift, TrendingUp, Wallet as WalletIcon } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatsSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { Section, Surface, InfoRow } from "@/components/common/section";
import { StatTile } from "@/components/common/stat-tile";
import { useI18n } from "@/i18n/i18n-provider";
import { useBi } from "@/i18n/bilingual";
import { useEarnings, useOrderHistory, useActiveOrder } from "@/features/data-hooks";
import { settleOrders } from "@/data/dispatch-settlement";
import { readLedger } from "@/data/earnings-ledger";
import { payoutCycle } from "@/data/payout-cycle";
import { listHubTransfers, hubTransfersTotal } from "@/data/hub-transfers";
import { salaryBreakdown, isSalaryMode, dailyBonus } from "@/data/compensation-mode";
import type { EarningsRange } from "@/data/types";

export const Route = createFileRoute("/_authenticated/earnings")({
  head: () => ({
    meta: [
      { title: "الأرباح — مندوب أهو" },
      { name: "description", content: "لوحة أرباح المندوب: يومي وأسبوعي وشهري مع الحوافز والبقشيش." },
      { property: "og:title", content: "الأرباح — مندوب أهو" },
      { property: "og:description", content: "اعرف عائدك من كل توصيلة وحافز وبقشيش." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EarningsPage,
});

function EarningsPage() {
  const { t, formatMoney } = useI18n();
  const bi = useBi();
  const [range, setRange] = useState<EarningsRange>("today");
  const query = useEarnings(range);
  const today = useEarnings("today");
  const week = useEarnings("week");
  const month = useEarnings("month");

  const history = useOrderHistory();
  const active = useActiveOrder();
  const settlement = useMemo(() => {
    const orders = [
      ...(history.data?.pages.flatMap((p) => p.items) ?? []),
      ...(active.data ? [active.data] : []),
    ];
    return settleOrders(orders);
  }, [history.data, active.data]);

  const ledger = useMemo(() => readLedger(), []);
  const adjustments = useMemo(
    () =>
      ledger
        .filter((entry) => entry.type === "compensation" || entry.type === "cash_return")
        .reduce((total, entry) => total + entry.amount, 0),
    [ledger],
  );
  const perOrder = useMemo(() => {
    const map = new Map<string, { code: string; amount: number; at: string }>();
    for (const entry of ledger) {
      if (entry.type === "cash_collected" || entry.type === "cash_return") continue;
      const found = map.get(entry.orderId);
      if (found) found.amount = Math.round((found.amount + entry.amount) * 100) / 100;
      else map.set(entry.orderId, { code: entry.orderCode, amount: entry.amount, at: entry.createdAt });
    }
    return [...map.values()].slice(0, 12);
  }, [ledger]);

  const cycle = useMemo(() => payoutCycle(), []);
  const transfers = useMemo(() => listHubTransfers(), []);
  const transfersTotal = useMemo(() => hubTransfersTotal(), []);
  const salaryMode = useMemo(() => isSalaryMode(), []);
  const salary = useMemo(() => salaryBreakdown(), []);
  const bonusToday = dailyBonus(today.data?.deliveries ?? 0);


  const lifetime =
    (month.data?.total ?? 0) > 0 ? month.data!.total : (week.data?.total ?? 0);

  return (
    <AppShell title={t("earnings.title")}>
      <div className="grid grid-cols-2 gap-3">
        <StatTile
          tone="primary"
          icon={<TrendingUp className="size-4" />}
          label={t("earnings.today")}
          value={formatMoney(today.data?.total ?? 0)}
          hint={`${today.data?.deliveries ?? 0} ${t("earnings.deliveries")}`}
        />
        <StatTile
          icon={<Coins className="size-4" />}
          label={t("earnings.week")}
          value={formatMoney(week.data?.total ?? 0)}
          hint={`${week.data?.deliveries ?? 0} ${t("earnings.deliveries")}`}
        />
        <StatTile
          icon={<Banknote className="size-4" />}
          label={t("earnings.month")}
          value={formatMoney(month.data?.total ?? 0)}
          hint={`${month.data?.deliveries ?? 0} ${t("earnings.deliveries")}`}
        />
        <StatTile
          icon={<Gift className="size-4" />}
          label={bi("إجمالي الأرباح", "Total earnings")}
          value={formatMoney(lifetime)}
          hint={bi("آخر 30 يوم", "Last 30 days")}
        />
      </div>

      {salaryMode ? (
        <Section className="mt-4" title={bi("مرتبك الشهري الثابت", "Fixed monthly salary")}>
          <Surface>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold">
                {bi("المرتب الشهري", "Monthly salary")}
              </span>
              <span className="text-lg font-extrabold text-primary">
                {formatMoney(salary.monthlySalary)}
              </span>
            </div>
            <InfoRow
              label={bi("المستحق حتى اليوم (تقديري)", "Accrued to date")}
              value={formatMoney(salary.accruedThisMonth)}
              strong
            />
            <InfoRow
              label={bi("المتبقي حتى نهاية الشهر", "Remaining this month")}
              value={formatMoney(salary.remainingThisMonth)}
            />
            <InfoRow
              label={bi("متوسط اليوم", "Per day")}
              value={`${formatMoney(salary.perDay)} · ${salary.shiftHours} ${bi("ساعات", "hrs")}`}
            />
            <InfoRow
              label={bi("المستهدف اليومي", "Daily target")}
              value={`${salary.dailyOrdersTarget} ${bi("طلب", "orders")}`}
            />
            <InfoRow
              label={bi("حافز اليوم فوق المستهدف", "Today bonus")}
              value={formatMoney(bonusToday)}
            />
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${Math.round((salary.daysElapsed / salary.daysInMonth) * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {bi(
                `مرحلة الإطلاق: التوصيل مجاني للعميل، وأنت على مرتب شهري ثابت (${salary.daysElapsed}/${salary.daysInMonth} يوم). الحوافز تُضاف فوق المرتب.`,
                "Launch phase: free delivery for customers, fixed salary for you.",
              )}
            </p>
          </Surface>
        </Section>
      ) : null}

      <Tabs className="mt-5" value={range} onValueChange={(v) => setRange(v as EarningsRange)}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="today">{t("earnings.today")}</TabsTrigger>
          <TabsTrigger value="week">{t("earnings.week")}</TabsTrigger>
          <TabsTrigger value="month">{t("earnings.month")}</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="mt-4">
        {query.isPending ? (
          <StatsSkeleton />
        ) : query.isError ? (
          <ErrorState onRetry={() => query.refetch()} />
        ) : (
          <div className="space-y-4">
            <Surface>
              <p className="text-xs text-muted-foreground">{bi("منحنى الأرباح", "Earnings trend")}</p>
              <div className="mt-3 h-44" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={query.data.series}>
                    <defs>
                      <linearGradient id="earn" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--card)",
                        border: "1px solid var(--border)",
                        borderRadius: 12,
                        fontSize: 12,
                      }}
                      formatter={(value: number) => formatMoney(value)}
                    />
                    <Area
                      type="monotone"
                      dataKey="amount"
                      stroke="var(--primary)"
                      strokeWidth={2}
                      fill="url(#earn)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Surface>

            <Surface>
              <h2 className="mb-1 text-sm font-bold">{t("earnings.breakdown")}</h2>
              <InfoRow label={bi("رسوم التوصيل", "Delivery fees")} value={formatMoney(query.data.base)} />
              <InfoRow label={t("earnings.tips")} value={formatMoney(query.data.tips)} />
              <InfoRow label={t("earnings.bonus")} value={formatMoney(query.data.bonus)} />
              <InfoRow label={bi("تسويات", "Adjustments")} value={formatMoney(adjustments)} />
              <InfoRow label={bi("الإجمالي", "Total")} value={formatMoney(query.data.total)} strong />
            </Surface>

            <Surface>
              <p className="text-xs text-muted-foreground">
                {bi("التوصيلات لكل فترة", "Deliveries per period")}
              </p>
              <div className="mt-3 h-36" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={query.data.series}>
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} />
                    <Tooltip
                      cursor={{ fill: "var(--muted)" }}
                      contentStyle={{
                        background: "var(--card)",
                        border: "1px solid var(--border)",
                        borderRadius: 12,
                        fontSize: 12,
                      }}
                      formatter={(value: number) => formatMoney(value)}
                    />
                    <Bar dataKey="amount" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Surface>

            {perOrder.length ? (
              <Section title={bi("أرباح كل طلب", "Earnings per order")}>
                <Surface className="divide-y divide-border p-0">
                  {perOrder.map((row) => (
                    <div key={row.code} className="flex items-center justify-between px-4 py-3">
                      <div>
                        <p className="text-sm font-bold">#{row.code}</p>
                        <p className="text-[11px] text-muted-foreground" dir="ltr">
                          {new Date(row.at).toLocaleString("ar-EG")}
                        </p>
                      </div>
                      <span className="text-sm font-extrabold text-success">
                        {formatMoney(row.amount)}
                      </span>
                    </div>
                  ))}
                </Surface>
              </Section>
            ) : null}

            <Section title={bi("تسوية سعر التوزيع", "Dispatch settlement")}>
              <Surface>
                <InfoRow
                  label={bi("متبقٍ مُفرج عنه", "Released remainder")}
                  value={formatMoney(settlement.releasedTotal)}
                  strong
                />
                <InfoRow
                  label={bi("بانتظار الإثباتات", "Awaiting proofs")}
                  value={formatMoney(settlement.pendingTotal)}
                />
              </Surface>
              {settlement.rows.length ? (
                <Surface className="mt-3 divide-y divide-border p-0">
                  {settlement.rows.slice(0, 12).map((row) => (
                    <div key={row.orderId} className="flex items-center justify-between px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold" dir="ltr">
                          #{row.orderCode}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {row.hubName ? `هاب ${row.hubName} · ` : ""}
                          {row.released
                            ? "تم رفع الإثباتين — مُفرج عنه"
                            : `استلام: ${row.pickupProof ? "تم" : "بانتظار"} · تسليم: ${row.deliveryProof ? "تم" : "بانتظار"}`}
                        </p>
                      </div>
                      <span
                        className={
                          row.released
                            ? "text-sm font-extrabold text-success"
                            : "text-sm font-extrabold text-muted-foreground"
                        }
                      >
                        {formatMoney(row.remaining)}
                      </span>
                    </div>
                  ))}
                </Surface>
              ) : null}
            </Section>

            {salaryMode ? null : (
            <Section title={bi("الصرف الأسبوعي", "Weekly payout")}>
              <Surface>
                <InfoRow
                  label={bi("متاح للسحب الآن", "Available now")}
                  value={formatMoney(cycle.withdrawable)}
                  strong
                />
                <InfoRow
                  label={bi("أرباح الأسبوع الجاري (قيد التجميع)", "This week (accruing)")}
                  value={formatMoney(cycle.accruing)}
                />
                <InfoRow
                  label={bi("محجوز بطلبات سحب", "Locked by withdrawals")}
                  value={formatMoney(cycle.pendingWithdrawals)}
                />
                <InfoRow
                  label={bi("موعد الصرف القادم", "Next payout")}
                  value={`${new Date(cycle.nextPayoutAt).toLocaleDateString("ar-EG")} · ${cycle.daysUntilPayout} ${bi("يوم", "days")}`}
                />
              </Surface>
              <Button asChild className="mt-3 h-11 w-full" disabled={cycle.withdrawable <= 0}>
                <Link to="/wallet/withdraw">
                  <WalletIcon className="size-4" />
                  {bi("تحويل المستحق إلى حسابي", "Transfer to my account")}
                </Link>
              </Button>
              <Button asChild variant="outline" className="mt-2 h-11 w-full">
                <Link to="/hub-dues">{bi("مستحقات الهاب", "Hub dues")}</Link>
              </Button>
            </Section>
            )}

            {salaryMode ? (
              <Section title={bi("صرف المرتب", "Salary payout")}>
                <Surface>
                  <InfoRow
                    label={bi("موعد صرف المرتب", "Payout date")}
                    value={bi("أول 5 أيام من الشهر التالي", "First 5 days of next month")}
                  />
                  <InfoRow
                    label={bi("المستحق التقديري", "Estimated due")}
                    value={formatMoney(salary.accruedThisMonth + bonusToday)}
                    strong
                  />
                </Surface>
                <Button asChild variant="outline" className="mt-3 h-11 w-full">
                  <Link to="/hub-dues">{bi("توريد النقدية للهاب", "Cash due to hub")}</Link>
                </Button>
              </Section>
            ) : null}

            <Section title={bi("مدفوعات وصلت فعلًا", "Payments received")}>
              <Surface>
                <InfoRow
                  label={bi("إجمالي ما وصل لحسابك", "Total received")}
                  value={formatMoney(transfersTotal)}
                  strong
                />
              </Surface>
              {transfers.length ? (
                <Surface className="mt-3 divide-y divide-border p-0">
                  {transfers.slice(0, 12).map((tr) => (
                    <div key={tr.id} className="flex items-center justify-between px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold" dir="ltr">
                          #{tr.orderCode}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          هاب {tr.hubName} · {tr.method} ·{" "}
                          {new Date(tr.createdAt).toLocaleDateString("ar-EG")}
                        </p>
                      </div>
                      <span className="text-sm font-extrabold text-success">
                        {formatMoney(tr.amount)}
                      </span>
                    </div>
                  ))}
                </Surface>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  {bi(
                    "لم يصل أي مبلغ بعد — أكّد استلام الهاب ليُحوَّل مستحقك.",
                    "Nothing received yet.",
                  )}
                </p>
              )}
              <Button asChild variant="outline" className="mt-3 h-11 w-full">
                <Link to="/rider-summary">{bi("تفاصيل المندوب لكل هاب", "Rider per hub")}</Link>
              </Button>
              <Button asChild variant="outline" className="mt-2 h-11 w-full">
                <Link to="/hubs">{bi("تفاصيل الهابات", "Hub details")}</Link>
              </Button>
            </Section>


            <Button asChild variant="outline" className="h-11 w-full">
              <Link to="/wallet">
                <WalletIcon className="size-4" />
                {t("wallet.title")}
              </Link>
            </Button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
