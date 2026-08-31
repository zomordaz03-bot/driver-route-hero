/**
 * تسوية عائد المندوب من سعر التوزيع.
 *
 * السعر المعتمد عند التوزيع هو إجمالي قيمة التوصيل. جزء منه يُصرف كأرباح
 * للمندوب عند التسليم، والباقي (المتبقي من السعر) لا يُفرج عنه إلا بعد
 * تأكيد الطلب ورفع إثبات الاستلام وإثبات التسليم.
 */

import { computeOrderEarnings } from "./earnings-ledger";
import { getAssignment } from "./dispatch-store";
import { priceOrder } from "./order-pricing";
import { getProof } from "@/features/orders/proof-photo";
import type { Order } from "./types";

export type OrderSettlement = {
  orderId: string;
  orderCode: string;
  hubName: string | null;
  /** السعر المعتمد للتوزيع */
  price: number;
  /** ما صُرف بالفعل كأرباح توصيل */
  earned: number;
  /** المتبقي من السعر */
  remaining: number;
  pickupProof: boolean;
  deliveryProof: boolean;
  delivered: boolean;
  /** جاهز للصرف: تم التسليم + الإثباتان */
  released: boolean;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function orderSettlement(order: Order): OrderSettlement {
  const assignment = getAssignment(order.id);
  const pricing = priceOrder(order);
  const price = assignment?.price ?? pricing.total;
  const earned = computeOrderEarnings(order).total;
  const pickupProof = Boolean(getProof(order.id, "pickup"));
  const deliveryProof = Boolean(getProof(order.id, "delivery"));
  const delivered = order.status === "delivered";

  return {
    orderId: order.id,
    orderCode: order.code,
    hubName: assignment?.hubName ?? pricing.hub?.name ?? null,
    price: round2(price),
    earned: round2(earned),
    remaining: round2(Math.max(0, price - earned)),
    pickupProof,
    deliveryProof,
    delivered,
    released: delivered && pickupProof && deliveryProof,
  };
}

export function settleOrders(orders: Order[]) {
  const rows = orders.map(orderSettlement).filter((row) => row.price > 0);
  const released = rows.filter((r) => r.released);
  const pending = rows.filter((r) => !r.released);
  return {
    rows,
    released,
    pending,
    releasedTotal: round2(released.reduce((s, r) => s + r.remaining, 0)),
    pendingTotal: round2(pending.reduce((s, r) => s + r.remaining, 0)),
  };
}
