import { expect, it } from "vitest";
import { weeklyInsights } from "./weekly-insights";

it("reports the week's income, completed orders and the most productive day", () => {
  const result = weeklyInsights({ total: 1850, deliveries: 42, tips: 60, series: [
    { label: "السبت", amount: 250 }, { label: "الأحد", amount: 410 }, { label: "الاثنين", amount: 0 }, { label: "الثلاثاء", amount: 205 },
  ] });
  expect(result.total).toBe(1850);
  expect(result.deliveries).toBe(42);
  expect(result.tips).toBe(60);
  expect(result.bestDay).toEqual({ label: "الأحد", amount: 410 });
  expect(result.bars.map((bar) => bar.share)).toEqual([250 / 410, 1, 0, 0.5]);
  expect(result.bars.filter((bar) => bar.best).map((bar) => bar.label)).toEqual(["الأحد"]);
});

it("names no best day for a week without earnings", () => {
  const result = weeklyInsights({ total: 0, deliveries: 0, tips: 0, series: [{ label: "السبت", amount: 0 }] });
  expect(result.bestDay).toBeNull();
  expect(result.bars[0]).toMatchObject({ share: 0, best: false });
  expect(weeklyInsights({ total: 300, deliveries: 5, tips: 0, series: [] })).toMatchObject({ total: 300, deliveries: 5, bestDay: null, bars: [] });
});
