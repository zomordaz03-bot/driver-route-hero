import { beforeEach, expect, it, vi } from "vitest";
const store = vi.hoisted(() => ({ hubs: [] as { code: string; name: string; supervisorPhone?: string; supervisorName?: string }[], global: {} as { supervisorPhone?: string; supervisorName?: string } }));
vi.mock("@/data/remote-config", () => ({ getRemoteHubs: () => store.hubs, getGlobalSupervisor: () => store.global }));
import { normalizeSupervisorPhone, supervisorContact } from "./hub-supervisor";

beforeEach(() => { store.hubs = []; store.global = {}; });

it("uses the number the admin set for the driver's own hub", () => {
  store.hubs = [
    { code: "gamaliya", name: "الجمالية", supervisorPhone: "01012345678", supervisorName: "أحمد" },
    { code: "manzala", name: "المنزلة", supervisorPhone: "01198765432" },
  ];
  expect(supervisorContact("المنزلة")).toEqual({ tel: "+201198765432", display: "01198765432", name: null, source: "hub" });
  expect(supervisorContact("الجمالية")).toMatchObject({ tel: "+201012345678", name: "أحمد", source: "hub" });
});

it("follows a number changed in the dashboard on the next sync", () => {
  store.hubs = [{ code: "gamaliya", name: "الجمالية", supervisorPhone: "01012345678" }];
  expect(supervisorContact("الجمالية").tel).toBe("+201012345678");
  store.hubs = [{ code: "gamaliya", name: "الجمالية", supervisorPhone: "+20 122 222 3333" }];
  expect(supervisorContact("الجمالية").tel).toBe("+201222223333");
});

it("falls back to the all-hubs number, then to the official operations line", () => {
  store.hubs = [{ code: "gamaliya", name: "الجمالية", supervisorPhone: "123" }];
  store.global = { supervisorPhone: "01500000001" };
  expect(supervisorContact("الجمالية")).toMatchObject({ tel: "+201500000001", source: "global" });
  store.global = {};
  expect(supervisorContact("الجمالية")).toEqual({ tel: "+201114300074", display: "01114300074", name: null, source: "operations" });
});

it("never borrows another hub's supervisor for a driver with no operating hub", () => {
  store.hubs = [{ code: "gamaliya", name: "الجمالية", supervisorPhone: "01012345678" }];
  expect(supervisorContact("القاهرة").source).toBe("operations");
  expect(supervisorContact(null).source).toBe("operations");
});

it("rejects numbers that cannot be dialled", () => {
  expect(normalizeSupervisorPhone("٠١٠١٢٣٤٥٦٧٨")).toEqual({ tel: "+201012345678", display: "01012345678" });
  expect(normalizeSupervisorPhone("0101234567")).toBeNull();
  expect(normalizeSupervisorPhone("javascript:alert(1)")).toBeNull();
  expect(normalizeSupervisorPhone("")).toBeNull();
});
