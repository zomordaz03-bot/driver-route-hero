import { useI18n } from "@/i18n/i18n-provider";
import type { ShiftFinance } from "./shift-finance";

export function ShiftFinanceSummary({ finance }: { finance: ShiftFinance | undefined }) {
  const { locale, formatMoney } = useI18n();
  const ar = locale === "ar";
  return <section className="space-y-3 border-b border-border pb-5">
    <h2 className="font-bold">{ar ? "حساب الكشك والمارت — الوردية الحالية" : "Kiosk & Mart — current shift"}</h2>
    {!finance ? <p className="text-sm text-muted-foreground">{ar ? "تفاصيل مشترياتك وتحويلات التشغيل والتوريد لم تصل من التشغيل بعد؛ لا توجد تسوية مؤكدة معروضة." : "Purchase, operations transfer and settlement details are not available yet; no confirmed settlement is shown."}</p> : <>
      <p className="text-xs text-muted-foreground">{ar ? `طلبات الكشك: ${finance.kioskOrderCount} · طلبات المارت: ${finance.martOrderCount}` : `Kiosk orders: ${finance.kioskOrderCount} · Mart orders: ${finance.martOrderCount}`}</p>
      <dl className="divide-y divide-border text-sm">
        {([
          [ar ? "دفعت من مالك لشراء الطلبات" : "Purchases paid personally", finance.personalPurchases],
          [ar ? "تحويلات التشغيل المؤكدة" : "Confirmed operations advances", finance.operationsAdvances],
          [ar ? "محصل من العملاء نقداً" : "Customer cash collected", finance.cashCollected],
          [ar ? "المطلوب توريده للشركة" : "Due to company", finance.companyDue],
          [ar ? "مسترد مشترياتك المستحق لك" : "Purchase reimbursement due to you", finance.riderReimbursement],
        ] as const).map(([label, amount]) => <div key={label} className="flex items-start justify-between gap-4 py-2"><dt>{label}</dt><dd className="shrink-0 font-bold">{formatMoney(amount)}</dd></div>)}
      </dl>
      <p className="text-xs text-muted-foreground">{ar ? "استرداد الشراء لا يشمل أموال التشغيل ولا المبالغ اللي استرديتها من العميل؛ صرف المستحق بعد تأكيد التشغيل." : "Reimbursement excludes operations funds and amounts already recovered from customers. Operations must confirm payout."}</p>
    </>}
  </section>;
}