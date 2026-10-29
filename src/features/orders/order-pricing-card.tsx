import { BadgeCheck, MapPinned, Route as RouteIcon, Timer } from "lucide-react";
import { priceOrder } from "@/data/order-pricing";
import { getAssignment } from "@/data/dispatch-store";
import { orderSettlement } from "@/data/dispatch-settlement";
import { fairPayout, marketAverageEgpPerKm } from "@/data/fair-pricing";
import { hubPayment, hubDueForOrder, PAYMENT_METHOD_LABEL } from "@/data/hub-payments";
import { salaryBreakdown } from "@/data/compensation-mode";
import { useI18n } from "@/i18n/i18n-provider";
import type { Order } from "@/data/types";

/** بطاقة التسعير التلقائي: الهاب + النطاق + السعر النهائي قبل تأكيد الطلب. */
export function OrderPricingCard({ order }: { order: Order }) {
  const { formatMoney } = useI18n();
  const auto = priceOrder(order);
  const assignment = getAssignment(order.id);
  // السعر المعتمد من شاشة التوزيع يعلو على الحساب التلقائي.
  const pricing = assignment
    ? {
        ...auto,
        distanceKm: assignment.distanceKm,
        baseFee: assignment.baseFee,
        handoffFee: assignment.handoffFee,
        total: assignment.price,
        etaMinutes: assignment.etaMinutes,
      }
    : auto;
  const settlement = orderSettlement(order);
  const fair = fairPayout(order, pricing.total);
  const payment = hubPayment(assignment?.hubId ?? pricing.hub?.id ?? null);
  const due = hubDueForOrder(order);
  const salary = salaryBreakdown();
  const freeDelivery = !assignment && auto.freeDelivery;

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold">
          {assignment ? "سعر التوزيع المعتمد" : "التسعير التلقائي"}
        </h2>
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
          {pricing.tier.labelEn} — {pricing.tier.labelAr}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <Cell icon={<MapPinned className="size-3.5" />} label="الهاب">
          {assignment?.hubName ?? pricing.hub?.name ?? "غير محدد"}
        </Cell>
        <Cell icon={<RouteIcon className="size-3.5" />} label="المسافة">
          {pricing.distanceKm} كم
        </Cell>
        <Cell icon={<Timer className="size-3.5" />} label="زمن التوصيل">
          {pricing.etaMinutes ? `${pricing.etaMinutes} د` : "—"}
        </Cell>
      </div>

      {pricing.zoneName ? (
        <p className="text-center text-[11px] text-muted-foreground">
          المنطقة: {pricing.zoneName}
          {pricing.zoneCode ? (
            <>
              {" — "}
              <span dir="ltr">{pricing.zoneCode}</span>
            </>
          ) : null}
        </p>
      ) : null}


      {pricing.outOfRange ? (
        <p className="rounded-xl bg-destructive/10 p-3 text-xs font-semibold text-destructive">
          المسافة أكثر من 25 كم — الطلب خارج نطاق الهاب ويُحوَّل للهاب التالي.
        </p>
      ) : (
        <div className="space-y-1 rounded-xl bg-muted/50 p-3 text-sm">
          {auto.meter && !assignment ? (
            <>
              <p className="text-[11px] font-bold text-primary">{auto.meter.tariff.labelAr}</p>
              <Line
                label={`فاتحة العداد (تشمل أول ${auto.meter.tariff.includedKm} كم)`}
                value={formatMoney(auto.meter.openingFare)}
              />
              <Line
                label={`${auto.meter.extraKm} كم × ${formatMoney(auto.meter.tariff.perKm)}`}
                value={formatMoney(auto.meter.distanceFee)}
              />
              {auto.meter.fare > auto.meter.openingFare + auto.meter.distanceFee ? (
                <Line label="الحد الأدنى للطلب" value={formatMoney(auto.meter.fare)} />
              ) : null}
            </>
          ) : (
            <Line label="أجرة التوصيل" value={formatMoney(pricing.baseFee)} />
          )}
          {pricing.handoffFee > 0 ? (
            <Line label="رسوم تحويل بين الهابات" value={formatMoney(pricing.handoffFee)} />
          ) : null}
          <div className="flex items-center justify-between border-t border-border pt-2">
            <span className="font-semibold">المحصَّل من العميل</span>
            {freeDelivery ? (
              <span className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground line-through">
                  {formatMoney(auto.listTotal)}
                </span>
                <span className="text-base font-extrabold text-success">مجاني</span>
              </span>
            ) : (
              <span className="text-base font-extrabold text-primary">
                {formatMoney(pricing.total)}
              </span>
            )}
          </div>
          {freeDelivery ? (
            <p className="text-[11px] text-muted-foreground">
              عرض الإطلاق: التوصيل مجاني للعميل، والشركة تتحمل قيمة التوصيل ({formatMoney(auto.listTotal)}).
            </p>
          ) : null}
        </div>
      )}

      {fair.salaryMode ? (
        <div className="space-y-1 rounded-xl border border-border p-3 text-xs">
          <p className="mb-1 font-bold">أجرك على هذا الطلب</p>
          <Line label="نظام الأجر" value="مرتب شهري ثابت" />
          <Line label="المرتب الشهري" value={formatMoney(salary.monthlySalary)} />
          <Line label="متوسط اليوم" value={formatMoney(salary.perDay)} />
          <Line
            label="حافز فوق المستهدف"
            value={`${formatMoney(salary.bonusPerExtraOrder)} / طلب بعد ${salary.dailyOrdersTarget}`}
          />
          <Line
            label="تكلفة تشغيل الطلب (وقود وصيانة)"
            value={`${formatMoney(fair.fuelCost + fair.maintenanceCost)} — مغطاة من الشركة`}
          />
          <p className="text-muted-foreground">
            الطلبات لا تُحتسب بالقطعة خلال فترة الإطلاق؛ دخلك ثابت وشهري بغض النظر عن سعر التوصيل.
          </p>
        </div>
      ) : (
        <div className="space-y-1 rounded-xl border border-border p-3 text-xs">
          <p className="mb-1 font-bold">ربحك من الطلب (تسعيرة عادلة تلقائية)</p>
          <Line
            label="مسافة الذهاب والعودة"
            value={`${fair.distanceKm} كم × ${fair.returnTripFactor} = ${fair.effectiveKm} كم`}
          />
          <Line
            label={`بنزين (${fair.fuelPricePerLiter} ج/لتر · ${fair.litersPer100Km} لتر/100كم)`}
            value={`${fair.litersUsed} لتر`}
          />
          <Line label="تكلفة الوقود (ذهاب وعودة)" value={formatMoney(fair.fuelCost)} />
          <Line label="صيانة وإهلاك" value={formatMoney(fair.maintenanceCost)} />
          <Line label={`مجهود ووقت (${fair.minutes} د)`} value={formatMoney(fair.effortPay)} />

          <Line
            label={`مرجع السوق (${marketAverageEgpPerKm} ج/كم)`}
            value={formatMoney(fair.marketFloor)}
          />
          <div className="flex items-center justify-between border-t border-border pt-1">
            <span className="font-semibold">صافي ربحك</span>
            <span className="text-base font-extrabold text-success">{formatMoney(fair.payout)}</span>
          </div>
          <p className="text-muted-foreground">
            {fair.vsMarket >= 0
              ? `أعلى من متوسط المنافسين بـ ${formatMoney(fair.vsMarket)}`
              : `أقل من متوسط المنافسين بـ ${formatMoney(Math.abs(fair.vsMarket))}`}
          </p>
        </div>
      )}


      {payment ? (
        <div className="space-y-1 rounded-xl border border-border p-3 text-xs">
          <p className="font-bold">الدفع والتوريد — هاب {payment.hubName}</p>
          <Line label="طريقة دفع العميل" value={PAYMENT_METHOD_LABEL[order.paymentMethod]} />
          <Line
            label="الطرق المقبولة بالهاب"
            value={payment.methods.map((m) => PAYMENT_METHOD_LABEL[m]).join(" · ")}
          />
          <Line label="العملة" value={payment.currencies.join(" / ")} />
          <Line label="نقطة التوريد" value={payment.point.name} />
          {due.cashCollected > 0 ? (
            <div className="flex items-center justify-between border-t border-border pt-1">
              <span className="font-semibold">
                {due.settled ? "تم توريده للهاب" : "المتبقي للتوريد للهاب"}
              </span>
              <span className="font-extrabold text-primary">{formatMoney(due.netDue)}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {assignment ? (
        <div className="space-y-1 rounded-xl border border-border p-3 text-xs">
          <p className="flex items-center gap-1 font-semibold text-success">
            <BadgeCheck className="size-3.5" />
            موزَّع على {assignment.riderName}
          </p>
          <Line label="عائد المندوب المصروف" value={formatMoney(settlement.earned)} />
          <Line
            label={settlement.released ? "المتبقي (تم الإفراج)" : "المتبقي (بانتظار الإثباتات)"}
            value={formatMoney(settlement.remaining)}
          />
          <p className="text-muted-foreground">
            إثبات الاستلام: {settlement.pickupProof ? "تم" : "بانتظار"} · إثبات التسليم:{" "}
            {settlement.deliveryProof ? "تم" : "بانتظار"}
          </p>
        </div>
      ) : null}
    </section>
  );
}

function Cell({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border p-2">
      <p className="flex items-center justify-center gap-1 text-muted-foreground">
        {icon}
        {label}
      </p>
      <p className="mt-1 font-bold">{children}</p>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}
