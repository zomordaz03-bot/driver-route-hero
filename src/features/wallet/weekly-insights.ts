import type { EarningsSummary } from "@/data/types";

export type WeeklyInsights = {
  total: number;
  deliveries: number;
  tips: number;
  /** Highest-earning day; null when the week has no earnings yet. */
  bestDay: { label: string; amount: number } | null;
  /** Bar heights as a share (0–1) of the best day. */
  bars: { label: string; amount: number; share: number; best: boolean }[];
};

const safe = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);

/** Pure summary of the server's weekly earnings, nothing is estimated. */
export function weeklyInsights(summary: Pick<EarningsSummary, "total" | "deliveries" | "tips" | "series">): WeeklyInsights {
  const days = summary.series.filter((point) => point.label.trim()).map((point) => ({ label: point.label, amount: safe(point.amount) }));
  const top = days.reduce<{ label: string; amount: number } | null>((best, day) => (day.amount > (best?.amount ?? 0) ? day : best), null);
  return {
    total: safe(summary.total),
    deliveries: Math.max(0, Math.round(safe(summary.deliveries))),
    tips: safe(summary.tips),
    bestDay: top,
    bars: days.map((day) => ({ ...day, share: top ? day.amount / top.amount : 0, best: top !== null && day === top })),
  };
}
