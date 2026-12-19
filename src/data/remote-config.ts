/**
 * الإعدادات القادمة من الباك اند (handover 2026-09-01).
 *
 * الباك اند بقى هو مالك: الهابات والمناطق (بأكواد ثابتة)، نقاط توريد النقدية،
 * ونموذج الأجر (launch / perOrder). التطبيق يزامنها عند الدخول ويخزّنها محليًا،
 * ولو الـ endpoint مش منشور يفضل يشتغل بالقيم المحلية الافتراضية.
 */

import { api, isMissingEndpoint } from "./api/http";
import { fromPiasters } from "./api/mappers";
import { localStore } from "@/lib/storage";
import { setCompensation, compensationModel, type CompensationModel } from "./compensation-mode";
import { isOperationalHub } from "./operational-hubs";
import { applyCampaigns } from "@/features/campaigns/campaign-config";
import { applyDeliveryCoverage } from "./delivery-coverage";
import { SERVER_RATES_KEY } from "./meter-tariff";

const HUBS_KEY = "driver.remote.hubs";
const EVENT = "driver:remote-config-changed";

export type RemoteZone = {
  /** الكود الثابت للمنطقة من الباك اند */
  code: string;
  name: string;
  hubCode: string;
  distanceFromHubKm: number;
};

export type RemoteHub = {
  /** الكود الثابت للهاب */
  code: string;
  name: string;
  radiusKm: number;
  /** أقصى مسافة قبل التحويل لهاب تاني */
  handoverLimitKm: number;
  zones: RemoteZone[];
  point?: { name: string; address: string; phone: string } | undefined;
  instapay?: string | undefined;
  /** طرق الدفع المقبولة في الهاب كما ضبطتها الإدارة */
  methods?: string[] | undefined;
  /** آخر ميعاد لتوريد النقدية */
  cashCutoff?: string | undefined;
  /** رقم مشرف الهاب كما حدده أدمن الداشبورد */
  supervisorPhone?: string | undefined;
  supervisorName?: string | undefined;
};

/** أكواد الهابات محليًا مقابل أكواد السيرفر */
const HUB_ALIASES: Record<string, string> = {
  "meet-ghamr": "mit-ghamr",
  "mit-ghamr": "meet-ghamr",
  "minyet-el-nasr": "minyat-el-nasr",
  "minyat-el-nasr": "minyet-el-nasr",
  "el-manzala": "manzala",
  manzala: "el-manzala",
};

/** يرجّع الهاب من الكود المحلي أو كود السيرفر */
export function findRemoteHub(hubCode: string | null | undefined): RemoteHub | null {
  if (!hubCode) return null;
  const hubs = getRemoteHubs();
  const alias = HUB_ALIASES[hubCode];
  return hubs.find((h) => h.code === hubCode) ?? hubs.find((h) => h.code === alias) ?? null;
}


const str = (v: unknown, fallback = "") =>
  typeof v === "string" && v.trim().length > 0 ? v.trim() : fallback;
const num = (v: unknown, fallback = 0) =>
  typeof v === "number" && Number.isFinite(v) ? v : Number(v) || fallback;

function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT));
}

export function subscribeRemoteConfig(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

/** الهابات المزامَنة من الباك اند (فارغة لو لسه ما اتزامنتش) */
export function getRemoteHubs(): RemoteHub[] {
  return (localStore.get<RemoteHub[]>(HUBS_KEY) ?? []).filter(isOperationalHub);
}

/** بيانات نقطة التوريد لهاب معيّن كما ضبطتها الإدارة على السيرفر */
export function remoteHubPoint(hubCode: string | null | undefined) {
  const hub = findRemoteHub(hubCode);
  if (!hub) return null;
  return {
    point: hub.point ?? null,
    instapay: hub.instapay ?? null,
    methods: hub.methods ?? null,
    cutoff: hub.cashCutoff ?? null,
  };
}

/** كود المنطقة الثابت من اسمها العربي — يُرسل مع تسجيل المندوب */
export function zoneCodeForName(name: string): string | null {
  return zoneLookup(name)?.zoneCode ?? null;
}

/** المنطقة + الهاب التابع لها من بيانات السيرفر */
export function zoneLookup(
  name: string,
): { zoneCode: string; zoneName: string; hubCode: string; hubName: string } | null {
  for (const hub of getRemoteHubs()) {
    const zone = hub.zones.find((z) => z.name === name || z.code === name);
    if (zone) {
      return { zoneCode: zone.code, zoneName: zone.name, hubCode: hub.code, hubName: hub.name };
    }
  }
  return null;
}

/** كل المناطق المزامَنة (لقوائم الاختيار) */
export function remoteZones(): RemoteZone[] {
  return getRemoteHubs().flatMap((h) => h.zones);
}

function mapZone(z: unknown, hubCode: string): RemoteZone {
  // الباك اند بيرجّع المناطق كنصوص (اسم = كود) أو ككائنات فيها code.
  if (typeof z === "string") {
    return { code: z, name: z, hubCode, distanceFromHubKm: 0 };
  }
  const raw = (z ?? {}) as Record<string, unknown>;
  const name = str(raw["nameAr"] ?? raw["name"]);
  return {
    code: str(raw["code"] ?? raw["zoneCode"] ?? raw["_id"] ?? raw["id"], name),
    name,
    hubCode,
    distanceFromHubKm: num(raw["distanceFromHubKm"] ?? raw["distanceKm"], 0),
  };
}

function mapHub(raw: Record<string, unknown>): RemoteHub {
  const point = (raw["paymentPoint"] ?? raw["point"]) as Record<string, unknown> | null | undefined;
  const zones = Array.isArray(raw["zones"]) ? (raw["zones"] as unknown[]) : [];
  const code = str(raw["code"] ?? raw["hubCode"] ?? raw["id"] ?? raw["_id"]);
  const radius = raw["radiusKm"] ?? raw["radius"];
  const radiusKm = Array.isArray(radius) ? num(radius[1], 15) : num(radius, 15);
  const methods = Array.isArray(raw["paymentMethods"])
    ? (raw["paymentMethods"] as unknown[]).map((m) => str(m)).filter(Boolean)
    : undefined;
  return {
    code,
    name: str(raw["nameAr"] ?? raw["name"], code),
    radiusKm,
    handoverLimitKm: num(raw["handoverLimitKm"] ?? raw["handoverLimit"], 25),
    zones: zones.map((z) => mapZone(z, code)).filter((z) => z.name),
    point:
      point && str(point["name"])
        ? {
            name: str(point["name"]),
            address: str(point["address"]),
            phone: str(point["phone"]),
          }
        : undefined,
    instapay: str(raw["instapay"] ?? point?.["instapay"] ?? "") || undefined,
    methods: methods && methods.length > 0 ? methods : undefined,
    cashCutoff: str(raw["cashCutoff"] ?? raw["cutoff"] ?? "") || undefined,
    ...supervisorFields(raw),
  };
}

/** Hub supervisor contact set by the dashboard admin: flat fields or a nested object. */
function supervisorFields(raw: Record<string, unknown>): { supervisorPhone?: string; supervisorName?: string } {
  const nested = (raw["supervisor"] ?? raw["dispatcher"]) as Record<string, unknown> | null | undefined;
  const phone = str(raw["supervisorPhone"] ?? raw["dispatcherPhone"] ?? nested?.["phone"] ?? "");
  const name = str(raw["supervisorName"] ?? raw["dispatcherName"] ?? nested?.["name"] ?? "");
  return { ...(phone ? { supervisorPhone: phone } : {}), ...(name ? { supervisorName: name } : {}) };
}

const SUPERVISOR_KEY = "driver.remote.supervisor";

/** Fallback supervisor for every hub, when the dashboard sets one number for all. */
export function getGlobalSupervisor(): { supervisorPhone?: string; supervisorName?: string } {
  return localStore.get<{ supervisorPhone?: string; supervisorName?: string }>(SUPERVISOR_KEY) ?? {};
}


/** GET /hubs — العقد العام للهابات و19 منطقة */
export async function fetchHubs(): Promise<RemoteHub[] | null> {
  try {
    const raw = await api<unknown>("/hubs");
    const items = Array.isArray(raw) ? raw : (raw as { items?: unknown[] })?.items;
    if (!Array.isArray(items)) return null;
    applyDeliveryCoverage(items);
    const hubs = (items as Record<string, unknown>[]).map(mapHub).filter((h) => h.code && isOperationalHub(h));
    localStore.set(HUBS_KEY, hubs);
    notify();
    return hubs;
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

/** GET /rider/compensation — نموذج الأجر مملوك للسيرفر */
export async function fetchCompensation(): Promise<CompensationModel | null> {
  try {
    const raw = await api<Record<string, unknown>>("/rider/compensation");
    if (!raw) return null;
    const model = compensationModel(raw["model"]);
    const salary = raw["monthlySalaryPiasters"] ?? raw["monthlySalary"];
    const bonus = raw["bonusPerExtraOrderPiasters"] ?? raw["bonusPerExtraOrder"];
    setCompensation({
      model,
      ...(salary !== undefined ? { monthlySalaryEgp: fromPiasters(salary) } : {}),
      ...(bonus !== undefined ? { bonusPerExtraOrderEgp: fromPiasters(bonus) } : {}),
      ...(raw["workingDaysPerMonth"] !== undefined
        ? { workingDaysPerMonth: num(raw["workingDaysPerMonth"], 26) }
        : {}),
      ...(raw["shiftHours"] !== undefined ? { shiftHours: num(raw["shiftHours"], 9) } : {}),
      ...(raw["dailyOrdersTarget"] !== undefined
        ? { dailyOrdersTarget: num(raw["dailyOrdersTarget"], 18) }
        : {}),
      ...(typeof raw["freeDeliveryForCustomer"] === "boolean"
        ? { freeDeliveryForCustomer: raw["freeDeliveryForCustomer"] as boolean }
        : {}),
      ...(typeof raw["offerEndsAt"] === "string" ? { offerEndsAt: raw["offerEndsAt"] } : {}),
    });
    notify();
    return model;
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

/**
 * GET /config/rider — handover v4 (2026-09-03): tracking cadence, offer
 * timeout, launch compensation, fuel/round-trip settings, and active hubs and
 * zones in one call. Older deployments 404 and the split endpoints stay.
 */
async function fetchRiderConfig(): Promise<boolean> {
  try {
    const raw = await api<Record<string, unknown>>("/config/rider");
    if (!raw) return false;
    applyDeliveryCoverage(raw["hubs"]);
    const hubs = Array.isArray(raw["hubs"])
      ? (raw["hubs"] as Record<string, unknown>[]).map(mapHub).filter((h) => h.code && isOperationalHub(h))
      : null;
    if (hubs) {
      localStore.set(HUBS_KEY, hubs);
    }
    const tracking = (raw["tracking"] ?? raw) as Record<string, unknown>;
    if (typeof tracking["locationIntervalSeconds"] === "number") {
      localStore.set("driver.location.throttleSeconds", tracking["locationIntervalSeconds"]);
    }
    const compensation = (raw["compensation"] ?? raw["launch"]) as Record<string, unknown> | undefined;
    if (compensation) {
      const salary = compensation["monthlySalaryPiasters"] ?? compensation["monthlySalary"];
      const bonus = compensation["bonusPerExtraOrderPiasters"] ?? compensation["bonusPerExtraOrder"];
      setCompensation({
        model: compensationModel(compensation["model"]),
        ...(salary !== undefined ? { monthlySalaryEgp: fromPiasters(salary) } : {}),
        ...(bonus !== undefined ? { bonusPerExtraOrderEgp: fromPiasters(bonus) } : {}),
        ...(compensation["workingDaysPerMonth"] !== undefined ? { workingDaysPerMonth: num(compensation["workingDaysPerMonth"], 26) } : {}),
        ...(compensation["shiftHours"] !== undefined ? { shiftHours: num(compensation["shiftHours"], 9) } : {}),
        ...(compensation["dailyOrdersTarget"] !== undefined ? { dailyOrdersTarget: num(compensation["dailyOrdersTarget"], 18) } : {}),
        ...(typeof compensation["freeDeliveryForCustomer"] === "boolean" ? { freeDeliveryForCustomer: compensation["freeDeliveryForCustomer"] } : {}),
        ...(typeof compensation["offerEndsAt"] === "string" ? { offerEndsAt: compensation["offerEndsAt"] } : {}),
      });
    }
    if (compensation) {
      const base = compensation["baseFeePiasters"];
      const perKm = compensation["perKmRatePiasters"];
      if (base !== undefined || perKm !== undefined) {
        localStore.set(SERVER_RATES_KEY, {
          ...(base !== undefined ? { baseFee: fromPiasters(base) } : {}),
          ...(perKm !== undefined ? { perKm: fromPiasters(perKm) } : {}),
        });
      }
    }
    // Always replace: a number the admin removed must not linger on the device.
    const operations = (raw["operations"] ?? raw["support"]) as Record<string, unknown> | null | undefined;
    const globalSupervisor = supervisorFields({ ...(operations ?? {}), ...raw });
    if (globalSupervisor.supervisorPhone) localStore.set(SUPERVISOR_KEY, globalSupervisor);
    else localStore.remove(SUPERVISOR_KEY);
    applyCampaigns(raw["campaigns"]);
    notify();
    return true;
  } catch (error) {
    if (isMissingEndpoint(error)) return false;
    throw error;
  }
}

let synced = false;

/** مزامنة واحدة بعد الدخول — لا توقف التطبيق لو فشلت */
export async function syncRemoteConfig(force = false) {
  if (synced && !force) return;
  synced = true;
  const v4 = await fetchRiderConfig().catch(() => false);
  if (v4) return;
  await Promise.allSettled([fetchHubs(), fetchCompensation()]);
}
