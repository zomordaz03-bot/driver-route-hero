import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Wallet } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatsSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useEarnings } from "@/features/data-hooks";
import type { EarningsRange } from "@/data/types";

export const Route = createFileRoute("/_authenticated/earnings")({
  head: () => ({
    meta: [
      { title: "الأرباح — مندوب أهو" },
      { name: "description", content: "تفصيل أرباحك اليومية والأسبوعية والشهرية مع الحوافز." },
      { property: "og:title", content: "الأرباح — مندوب أهو" },
      { property: "og:description", content: "اعرف عائدك من كل توصيلة وحافز." },
    ],
  }),
  component: EarningsPage,
});

function EarningsPage() {
  const { t, formatMoney } = useI18n();
  const [range, setRange] = useState<EarningsRange>("today");
  const query = useEarnings(range);

  return (
    <AppShell title={t("earnings.title")}>
      <Tabs value={range} onValueChange={(v) => setRange(v as EarningsRange)}>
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
            <div className="rounded-2xl bg-primary p-5 text-primary-foreground">
              <p className="text-xs opacity-80">{t("earnings.title")}</p>
              <p className="mt-1 text-3xl font-extrabold">{formatMoney(query.data.total)}</p>
              <p className="mt-1 text-xs opacity-80">
                {query.data.deliveries} {t("earnings.deliveries")}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4">
              <h2 className="mb-3 text-sm font-bold">{t("earnings.breakdown")}</h2>
              <div className="space-y-2 text-sm">
                <Row label={t("earnings.deliveries")} value={formatMoney(query.data.base)} />
                <Row label={t("earnings.tips")} value={formatMoney(query.data.tips)} />
                <Row label={t("earnings.bonus")} value={formatMoney(query.data.bonus)} />
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex h-36 items-end gap-2">
                {query.data.series.map((point) => {
                  const max = Math.max(...query.data.series.map((s) => s.amount));
                  return (
                    <div key={point.label} className="flex flex-1 flex-col items-center gap-1">
                      <div
                        className="w-full rounded-t-md bg-primary/70"
                        style={{ height: `${Math.max(8, (point.amount / max) * 100)}%` }}
                      />
                      <span className="text-[10px] text-muted-foreground">{point.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <Button asChild variant="outline" className="h-11 w-full">
              <Link to="/wallet">
                <Wallet className="size-4" />
                {t("wallet.title")}
              </Link>
            </Button>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}
