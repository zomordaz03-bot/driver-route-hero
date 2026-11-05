import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("./api/http", () => ({ api: vi.fn(), isMissingEndpoint: () => false }));
import { api } from "./api/http";
import { syncRemoteConfig, getRemoteHubs } from "./remote-config";
import { getCompensation } from "./compensation-mode";
import { getCampaigns } from "@/features/campaigns/campaign-config";
const storage = new Map<string, string>();
beforeEach(() => {
  storage.clear();
  const localStorage = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v), removeItem: (k: string) => storage.delete(k) };
  vi.stubGlobal("window", { localStorage, dispatchEvent: () => true });
  vi.stubGlobal("CustomEvent", class { constructor(public type: string) {} });
});
describe("dashboard configuration", () => {
  it("keeps combined pay and every provided setting in the existing config", async () => {
    vi.mocked(api).mockResolvedValue({ compensation: { model: "both", monthlySalaryPiasters: 700000, workingDaysPerMonth: 22, shiftHours: 8, dailyOrdersTarget: 12, bonusPerExtraOrderPiasters: 300, freeDeliveryForCustomer: false } });
    await syncRemoteConfig(true);
    expect(getCompensation()).toMatchObject({ model: "both", monthlySalaryEgp: 7000, workingDaysPerMonth: 22, shiftHours: 8, dailyOrdersTarget: 12, bonusPerExtraOrderEgp: 3, freeDeliveryForCustomer: false });
  });
  it("filters inactive operating cities without replacing real identifiers", async () => {
    vi.mocked(api).mockResolvedValue({ hubs: [{ code: "real-17", nameAr: "الجمالية" }, { code: "real-29", nameAr: "المنزلة" }, { code: "mansoura", nameAr: "المنصورة" }] });
    await syncRemoteConfig(true);
    expect(getRemoteHubs().map(h => h.code)).toEqual(["real-17", "real-29"]);
  });
  it("accepts dashboard poster updates and an explicit empty gallery", async () => {
    vi.mocked(api).mockResolvedValue({ campaigns: [{ id: "a", url: "https://media.example.org/a.jpg", title: "أهو", enabled: true }] });
    await syncRemoteConfig(true); expect(getCampaigns().map(c => c.id)).toEqual(["a"]);
    vi.mocked(api).mockResolvedValue({ campaigns: [] });
    await syncRemoteConfig(true); expect(getCampaigns()).toEqual([]);
  });
});