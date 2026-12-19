import { Link } from "@tanstack/react-router";
import { ChevronLeft, Gift, PackageCheck, Trophy } from "lucide-react";
import { useBi } from "@/i18n/bilingual";
import { useI18n } from "@/i18n/i18n-provider";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { useEarnings } from "@/features/data-hooks";
import { weeklyInsights } from "./weekly-insights";

/** This week's performance at a glance on the wallet screen. */
export function WeeklyInsightsCard() {
  const bi = useBi();
  const { formatMoney } = useI18n();
  const { text } = useLocalizedText();
  const week = useEarnings("week");

  if (week.isPending) return <div className="h-44 animate-pulse rounded-2xl bg-muted" aria-hidden />;
  // The wallet itself stays usable; this card simply waits for the next refresh.
  if (week.isError || !week.data) return null;
  const insights = weeklyInsights(week.data);

  return (
    <section className="rounded-2xl border border-border bg-card p-4" aria-label={bi("أداء الأسبوع", "This week's performance")}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold">{bi("أداء الأسبوع", "This week")}</h2>
        <Link to="/earnings" className="flex min-h-11 items-center gap-1 text-xs font-semibold text-primary">
          {bi("التفاصيل", "Details")}<ChevronLeft className="size-4 ltr:rotate-180" />
        </Link>
      </div>
      <p className="text-3xl font-extrabold tracking-tight">{formatMoney(insights.total)}</p>
      <p className="text-xs text-muted-foreground">{bi("إجمالي دخل الأسبوع", "Total income this week")}</p>

      {insights.bars.length > 0 ? (
        <div className="mt-4 flex h-24 items-end gap-1.5" role="img" aria-label={bi("دخل كل يوم في الأسبوع", "Income per day this week")}>
          {insights.bars.map((bar, index) => (
            <div key={`${bar.label}-${index}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
              <div
                className={`w-full rounded-t-md ${bar.best ? "bg-primary" : "bg-primary/25"}`}
                style={{ height: `${Math.max(4, Math.round(bar.share * 100))}%` }}
                title={formatMoney(bar.amount)}
              />
              <span className={`w-full truncate text-center text-[10px] ${bar.best ? "font-bold text-foreground" : "text-muted-foreground"}`}>{text(bar.label)}</span>
            </div>
          ))}
        </div>
      ) : null}

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-muted/50 p-3">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><PackageCheck className="size-4" />{bi("طلبات مكتملة", "Completed orders")}</dt>
          <dd className="mt-1 text-lg font-extrabold">{insights.deliveries}</dd>
        </div>
        <div className="rounded-xl bg-muted/50 p-3">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Trophy className="size-4" />{bi("أعلى يوم", "Best day")}</dt>
          <dd className="mt-1 truncate text-lg font-extrabold">
            {insights.bestDay ? <>{text(insights.bestDay.label)} <span className="text-sm font-semibold text-muted-foreground">· {formatMoney(insights.bestDay.amount)}</span></> : "—"}
          </dd>
        </div>
      </dl>
      {insights.tips > 0 ? (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-success/10 p-3 text-sm font-semibold text-success">
          <Gift className="size-4" />{bi("إكراميات العملاء هذا الأسبوع:", "Customer tips this week:")} {formatMoney(insights.tips)}
        </p>
      ) : null}
    </section>
  );
}
