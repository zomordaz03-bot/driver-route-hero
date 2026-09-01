/**
 * تفاصيل الدفع لكل هاب: نقاط الاستلام/التوريد، العملات وطرق الدفع المقبولة،
 * والمبلغ المستحق للهاب قبل التسليم (النقدية المحصَّلة) مع تأكيد الاستلام.
 */

import { isSalaryMode } from "./compensation-mode";
import { localStore } from "@/lib/storage";
import { DAKAHLIA_HUBS } from "./dakahlia-zones";
import { remoteHubPoint } from "./remote-config";
import { getAssignment } from "./dispatch-store";
import { priceOrder } from "./order-pricing";
import { computeOrderEarnings } from "./earnings-ledger";
import type { Order } from "./types";

export type PaymentMethodCode = "cash" | "card" | "instapay" | "wallet";

export type HubPaymentProfile = {
  hubId: string;
  hubName: string;
  /** نقطة الدفع/التوريد داخل الهاب */
  point: { name: string; address: string; phone: string };
  /** العملات المقبولة */
  currencies: readonly string[];
  /** طرق الدفع المقبولة في هذا الهاب */
  methods: readonly PaymentMethodCode[];
  /** رقم إنستاباي للتوريد */
  instapay: string;
  /** آخر ميعاد لتوريد النقدية يوميًا */
  cutoff: string;
};

const POINTS: Record<string, { name: string; address: string; phone: string; instapay: string }> = {
  mansoura: { name: "مركز أهو — المنصورة", address: "شارع الجمهورية، المنصورة", phone: "01000000001", instapay: "aho.mansoura@instapay" },
  belqas: { name: "مركز أهو — بلقاس", address: "الشارع الرئيسي، بلقاس", phone: "01000000002", instapay: "aho.belqas@instapay" },
  aga: { name: "مركز أهو — أجا", address: "ميدان المحطة، أجا", phone: "01000000003", instapay: "aho.aga@instapay" },
  "meet-ghamr": { name: "مركز أهو — ميت غمر", address: "شارع البحر، ميت غمر", phone: "01000000004", instapay: "aho.meetghamr@instapay" },
  dekernes: { name: "مركز أهو — دكرنس", address: "شارع المحطة، دكرنس", phone: "01000000005", instapay: "aho.dekernes@instapay" },
  "minyet-el-nasr": { name: "مركز أهو — منية النصر", address: "الشارع العمومي، منية النصر", phone: "01000000006", instapay: "aho.minyet@instapay" },
  "el-manzala": { name: "مركز أهو — المنزلة", address: "شارع البحر، المنزلة", phone: "01000000007", instapay: "aho.manzala@instapay" },
};

export const HUB_PAYMENTS: readonly HubPaymentProfile[] = DAKAHLIA_HUBS.map((hub) => {
  const point = POINTS[hub.id] ?? {
    name: `مركز أهو — ${hub.name}`,
    address: hub.name,
    phone: "01000000000",
    instapay: "aho@instapay",
  };
  return {
    hubId: hub.id,
    hubName: hub.name,
    point: { name: point.name, address: point.address, phone: point.phone },
    currencies: ["EGP"],
    // الهابات الكبيرة تقبل كل الطرق، والباقي نقدي + إنستاباي.
    methods:
      hub.id === "mansoura" || hub.id === "meet-ghamr"
        ? (["cash", "card", "instapay", "wallet"] as const)
        : (["cash", "instapay"] as const),
    instapay: point.instapay,
    cutoff: "23:00",
  };
});

export function hubPayment(hubId: string | null | undefined): HubPaymentProfile | null {
  if (!hubId) return null;
  const local = HUB_PAYMENTS.find((h) => h.hubId === hubId) ?? null;
  if (!local) return null;
  // بيانات الهاب اللي ضبطتها الإدارة على السيرفر لها الأولوية.
  const remote = remoteHubPoint(hubId);
  if (!remote) return local;
  const methods = remote.methods?.filter((m): m is PaymentMethodCode =>
    ["cash", "card", "instapay", "wallet"].includes(m),
  );
  return {
    ...local,
    point: remote.point
      ? {
          name: remote.point.name || local.point.name,
          address: remote.point.address || local.point.address,
          phone: remote.point.phone || local.point.phone,
        }
      : local.point,
    methods: methods && methods.length > 0 ? methods : local.methods,
    instapay: remote.instapay || local.instapay,
    cutoff: remote.cutoff || local.cutoff,
  };
}


export const PAYMENT_METHOD_LABEL: Record<PaymentMethodCode, string> = {
  cash: "نقدي",
  card: "بطاقة",
  instapay: "إنستاباي",
  wallet: "محفظة إلكترونية",
};

/* ------------------------------ المستحقات ------------------------------ */

const KEY = "driver.hubDues.settled";
const EVENT = "driver:hub-dues-changed";

export type HubDueRow = {
  orderId: string;
  orderCode: string;
  hubId: string | null;
  hubName: string | null;
  /** المنطقة وكودها الثابت من /hubs */
  zoneName: string | null;
  zoneCode: string | null;
  /** المبلغ المحصَّل نقدًا من العميل والواجب توريده للهاب */
  cashCollected: number;
  /** عائد المندوب المستحق خصمه من التوريد */
  riderPayout: number;
  /** الصافي المستحق للهاب (بعد خصم عائد المندوب من النقدية) */
  netDue: number;
  paymentMethod: Order["paymentMethod"];
  delivered: boolean;
  settled: boolean;
};

function settledIds(): string[] {
  return localStore.get<string[]>(KEY) ?? [];
}

/** تأكيد استلام الهاب للمبلغ */
export function confirmHubReceipt(orderId: string) {
  const next = [...new Set([orderId, ...settledIds()])].slice(0, 200);
  localStore.set(KEY, next);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENT));
}

export function subscribeHubDues(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function hubDueForOrder(order: Order): HubDueRow {
  const assignment = getAssignment(order.id);
  const pricing = priceOrder(order);
  const hubId = assignment?.hubId ?? pricing.hub?.id ?? null;
  const money = computeOrderEarnings(order);
  const cashCollected = order.paymentMethod === "cash" ? round2(order.total) : 0;
  // في وضع الإطلاق (مرتب ثابت) لا يُخصم عائد للمندوب — كل النقدية تُورَّد للهاب.
  const riderPayout = isSalaryMode() ? 0 : round2(money.total);
  return {
    orderId: order.id,
    orderCode: order.code,
    hubId,
    hubName: assignment?.hubName ?? pricing.hub?.name ?? null,
    zoneName: pricing.zoneName,
    zoneCode: pricing.zoneCode,
    cashCollected,
    riderPayout,
    netDue: round2(Math.max(0, cashCollected - riderPayout)),
    paymentMethod: order.paymentMethod,
    delivered: order.status === "delivered",
    settled: settledIds().includes(order.id),
  };
}

/** تجميع المستحقات لكل هاب */
export function groupDuesByHub(orders: Order[]) {
  const rows = orders.map(hubDueForOrder).filter((r) => r.cashCollected > 0);
  const map = new Map<string, { profile: HubPaymentProfile | null; hubName: string; rows: HubDueRow[] }>();
  for (const row of rows) {
    const key = row.hubId ?? "unassigned";
    const bucket = map.get(key) ?? {
      profile: hubPayment(row.hubId),
      hubName: row.hubName ?? "غير محدد",
      rows: [],
    };
    bucket.rows.push(row);
    map.set(key, bucket);
  }
  return [...map.values()].map((group) => ({
    ...group,
    outstanding: round2(
      group.rows.filter((r) => !r.settled).reduce((s, r) => s + r.netDue, 0),
    ),
    settledTotal: round2(
      group.rows.filter((r) => r.settled).reduce((s, r) => s + r.netDue, 0),
    ),
  }));
}
