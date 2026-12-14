import { Banknote, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Order } from "@/data/types";
import { useI18n } from "@/i18n/i18n-provider";
import { DRIVER_SUPPORT_TEL } from "@/lib/support-contact";
import { requiredPurchaseCash } from "./purchase-policy";
import { Link } from "@tanstack/react-router";
import { useSession } from "@/features/session/session-context";
import { PAYOUT_WALLET_LABELS, readPayoutWallet } from "@/features/wallet/payout-wallet";

export function KioskFundingNotice({ order, onNoFunds, busy }: {
  order: Order;
  onNoFunds?: () => void;
  busy?: boolean | undefined;
}) {
  const { locale, formatMoney } = useI18n();
  const { driver } = useSession();
  const wallet = readPayoutWallet(driver?.id);
  if (order.storeKind !== "kiosk" && order.storeKind !== "mart") return null;
  const ar = locale === "ar";
  const amount = requiredPurchaseCash(order);
  return <section className="space-y-2 border-s-4 border-warning bg-warning/10 p-3 text-sm">
    <p className="flex items-start gap-2 font-bold"><Banknote className="mt-0.5 size-4 shrink-0" />
      {amount === null
        ? (ar ? "الطلب ده يحتاج سيولة للشراء من الهايبر؛ قيمة الشراء لم يؤكدها التشغيل بعد." : "Purchase funds required for the hypermarket; operations has not confirmed the amount yet.")
        : (ar ? `مطلوب سيولة نقدية للشراء: ${formatMoney(amount)} من أموالك الخاصة` : `Purchase cash required: ${formatMoney(amount)} from your own funds`)}
    </p>
    <p className="text-xs text-muted-foreground">{ar ? "مش معاك سيولة؟ اتصل بفريق التشغيل واطلب تحويل ثمن الطلب؛ التحويل يتسجل بعد تأكيده ويتحسب في آخر الشيفت." : "Short of cash? Call operations to request purchase funds. Only confirmed transfers count in your shift settlement."}</p>
    {wallet
      ? <p className="text-xs">{ar ? "التحويل هيكون على محفظتك: " : "Transfers go to: "}<span className="font-bold" dir="ltr">{PAYOUT_WALLET_LABELS[wallet.type][ar ? "ar" : "en"]} · {wallet.account}</span></p>
      : <p className="text-xs font-bold text-destructive">{ar ? "لسه ما ضفتش محفظة استلام الفلوس. " : "No payout wallet yet. "}<Link to="/profile/edit" className="underline">{ar ? "أضفها الآن" : "Add it now"}</Link></p>}
    {order.purchaseFunding ? <p className="text-xs font-semibold">{ar ? "تحويلات التشغيل المؤكدة: " : "Confirmed operations funding: "}{formatMoney(order.purchaseFunding.operationsAdvanced)}</p> : null}
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline" size="sm"><a href={DRIVER_SUPPORT_TEL}><Phone className="size-4" />{ar ? "اتصال بفريق التشغيل" : "Call operations"}</a></Button>
      {onNoFunds ? <Button variant="outline" size="sm" disabled={busy} onClick={onNoFunds}>{ar ? "رفض لعدم توفر سيولة" : "Decline: no purchase funds"}</Button> : null}
    </div>
  </section>;
}