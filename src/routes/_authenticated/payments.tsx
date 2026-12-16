import { savedLocale } from "@/i18n/locale-policy";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { CalendarSearch, ChevronLeft, Info } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useOrderHistory } from "@/features/data-hooks";
import type { Order } from "@/data/types";

export const Route = createFileRoute("/_authenticated/payments")({
  head: () => ({
    meta: [
      { title: "الدفعات — مندوب أهو" },
      { name: "description", content: "أرباح الأسبوع، متوسط الساعة، ونشاطك اليومي السابق." },
      { property: "og:title", content: "الدفعات — مندوب أهو" },
      { property: "og:description", content: "تابع دفعات الأسبوع ونشاطك اليومي." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PaymentsPage,
});

const DAY_MS = 24 * 60 * 60 * 1000;

function deliveredAt(order: Order) {
  return order.statusHistory.find((e) => e.status === "delivered")?.at ?? order.createdAt;
}
function acceptedAt(order: Order) {
  return order.statusHistory.find((e) => e.status === "accepted")?.at ?? order.createdAt;
}

/** بداية الأسبوع (الاثنين) */
function weekStart(now = new Date()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const diff = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - diff);
  return d;
}

function PaymentsPage() {
  const { text, template, display } = useLocalizedText();
  const { formatMoney, locale } = useI18n();
  const dayFmt = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long" });
  const history = useOrderHistory();

  const data = useMemo(() => {
    const orders = (history.data?.pages.flatMap((p) => p.items) ?? []).filter((o) => o.status === "delivered");
    const start = weekStart();
    const end = new Date(start.getTime() + 6 * DAY_MS);
    const thisWeek = orders.filter((o) => new Date(deliveredAt(o)) >= start);
    const total = thisWeek.reduce((s, o) => s + o.driverPayout, 0);
    const minutes = thisWeek.reduce((s, o) => {
      const m = (new Date(deliveredAt(o)).getTime() - new Date(acceptedAt(o)).getTime()) / 60000;
      return s + (Number.isFinite(m) && m > 0 ? m : 0);
    }, 0);
    const hours = minutes / 60;
    const byDay = new Map<string, { date: Date; count: number; amount: number }>();
    for (const o of orders.filter((o) => new Date(deliveredAt(o)) < start)) {
      const d = new Date(deliveredAt(o));
      d.setHours(0, 0, 0, 0);
      const key = d.toISOString();
      const row = byDay.get(key) ?? { date: d, count: 0, amount: 0 };
      row.count += 1;
      row.amount += o.driverPayout;
      byDay.set(key, row);
    }
    return {
      range: `${dayFmt.format(start)} - ${dayFmt.format(end)}`,
      total,
      hours,
      perHour: hours > 0 ? total / hours : 0,
      count: thisWeek.length,
      past: [...byDay.values()].sort((a, b) => b.date.getTime() - a.date.getTime()),
    };
  }, [history.data, locale]);

  const h = Math.floor(data.hours);
  const m = Math.round((data.hours - h) * 60);

  return (
    <AppShell title={text("الدفعات")} showBack>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-extrabold">{text("هذا الأسبوع")}</h2>
        <Link
          to="/earnings"
          aria-label={text("كل الفترات")}
          className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary"
        >
          <CalendarSearch className="size-5" />
        </Link>
      </div>

      <Link to="/earnings" className="mt-4 block rounded-3xl bg-muted p-5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm">{display(data.range)}</p>
          <ChevronLeft className="size-5 text-muted-foreground" />
        </div>
        <p className="mt-2 text-3xl font-extrabold">{formatMoney(data.total)}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="border-e border-border">
            <p className="flex items-center gap-1 text-muted-foreground">
              {text("المتوسط في الساعة")}<Info className="size-3.5" />
            </p>
            <p className="mt-1 text-lg font-bold">{formatMoney(data.perHour)}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-muted-foreground">
              {text("ساعات التوصيل")}<Info className="size-3.5" />
            </p>
            <p className="mt-1 text-lg font-bold">{h > 0 ? template("{{0}}س {{1}}د", [h, m]) : template("{{0}}د", [m])}</p>
          </div>
        </div>
      </Link>

      {history.isPending ? (
        <div className="mt-6"><ListSkeleton count={3} /></div>
      ) : history.isError ? (
        <ErrorState onRetry={() => history.refetch()} />
      ) : (
        <>
          {data.count === 0 ? (
            <p className="mx-auto mt-8 max-w-xs text-center text-muted-foreground">
              {text("سيظهر أحدث نشاط لك هنا بمجرد أن تبدأ بعمليات التوصيل.")}</p>
          ) : (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              {text("تم إكمال")}{" "}{display(data.count)} {data.count === 1 ? text("طلب") : text("طلبات")} {text("هذا الأسبوع")}</p>
          )}

          <div className="my-8 border-t border-border" />
          <h3 className="text-lg font-bold">{text("النشاط السابق")}</h3>
          {data.past.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">{text("لا يوجد نشاط سابق بعد.")}</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {data.past.map((row) => (
                <li key={row.date.toISOString()}>
                  <Link to="/history" className="flex items-center justify-between gap-3 py-5">
                    <div>
                      <p className="font-bold">{dayFmt.format(row.date)}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {text("تم إكمال")}{" "}{display(row.count)} {row.count === 1 ? text("طلب") : text("طلبات")}
                      </p>
                    </div>
                    <span className="flex items-center gap-2 font-bold text-success">
                      {formatMoney(row.amount)}
                      <ChevronLeft className="size-4 text-foreground" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {history.hasNextPage ? (
            <button
              type="button"
              onClick={() => void history.fetchNextPage()}
              disabled={history.isFetchingNextPage}
              className="mx-auto mt-4 block py-3 font-bold text-primary"
            >
              {text("عرض المزيد")}</button>
          ) : null}
        </>
      )}
    </AppShell>
  );
}
