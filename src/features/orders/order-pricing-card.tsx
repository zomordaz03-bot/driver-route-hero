import { useLocalizedText } from "@/i18n/use-localized-text";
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
  const { text, template, display } = useLocalizedText();
  const { formatMoney, locale } = useI18n();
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
          {assignment ? text("سعر التوزيع المعتمد") : text("التسعير التلقائي")}
        </h2>
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
          {locale === "en" ? pricing.tier.labelEn : pricing.tier.labelAr}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <Cell icon={<MapPinned className="size-3.5" />} label={text("الهاب")}>
          {assignment?.hubName ?? pricing.hub?.name ?? text("غير محدد")}
        </Cell>
        <Cell icon={<RouteIcon className="size-3.5" />} label={text("المسافة")}>
          {display(pricing.distanceKm)}{" "}{text("كم")}</Cell>
        <Cell icon={<Timer className="size-3.5" />} label={text("زمن التوصيل")}>
          {pricing.etaMinutes ? template("{{0}} د", [pricing.etaMinutes]) : "—"}
        </Cell>
      </div>

      {pricing.zoneName ? (
        <p className="text-center text-[11px] text-muted-foreground">
          {text("المنطقة:")}{" "}{display(pricing.zoneName)}
          {pricing.zoneCode ? (
            <>
              {" — "}
              <span dir="ltr">{display(pricing.zoneCode)}</span>
            </>
          ) : null}
        </p>
      ) : null}


      {pricing.outOfRange ? (
        <p className="rounded-xl bg-destructive/10 p-3 text-xs font-semibold text-destructive">
          {text("المسافة أكثر من 25 كم — الطلب خارج نطاق الهاب ويُحوَّل للهاب التالي.")}</p>
      ) : (
        <div className="space-y-1 rounded-xl bg-muted/50 p-3 text-sm">
          {auto.meter && !assignment ? (
            <>
              <p className="text-[11px] font-bold text-primary">{display(auto.meter.tariff.labelAr)}</p>
              <Line
                label={template("فاتحة العداد (تشمل أول {{0}} كم)", [auto.meter.tariff.includedKm])}
                value={formatMoney(auto.meter.openingFare)}
              />
              <Line
                label={template("{{0}} كم × {{1}}", [auto.meter.extraKm, formatMoney(auto.meter.tariff.perKm)])}
                value={formatMoney(auto.meter.distanceFee)}
              />
              {auto.meter.fare > auto.meter.openingFare + auto.meter.distanceFee ? (
                <Line label={text("الحد الأدنى للطلب")} value={formatMoney(auto.meter.fare)} />
              ) : null}
            </>
          ) : (
            <Line label={text("أجرة التوصيل")} value={formatMoney(pricing.baseFee)} />
          )}
          {pricing.handoffFee > 0 ? (
            <Line label={text("رسوم تحويل بين الهابات")} value={formatMoney(pricing.handoffFee)} />
          ) : null}
          <div className="flex items-center justify-between border-t border-border pt-2">
            <span className="font-semibold">{text("المحصَّل من العميل")}</span>
            {freeDelivery ? (
              <span className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground line-through">
                  {formatMoney(auto.listTotal)}
                </span>
                <span className="text-base font-extrabold text-success">{text("مجاني")}</span>
              </span>
            ) : (
              <span className="text-base font-extrabold text-primary">
                {formatMoney(pricing.total)}
              </span>
            )}
          </div>
          {freeDelivery ? (
            <p className="text-[11px] text-muted-foreground">
              {text("عرض الإطلاق: التوصيل مجاني للعميل، والشركة تتحمل قيمة التوصيل (")}{" "}{formatMoney(auto.listTotal)}).
            </p>
          ) : null}
        </div>
      )}

      {fair.salaryMode ? (
        <div className="space-y-1 rounded-xl border border-border p-3 text-xs">
          <p className="mb-1 font-bold">{text("أجرك على هذا الطلب")}</p>
          <Line label={text("نظام الأجر")} value={text("مرتب شهري ثابت")} />
          <Line label={text("المرتب الشهري")} value={formatMoney(salary.monthlySalary)} />
          <Line label={text("متوسط اليوم")} value={formatMoney(salary.perDay)} />
          <Line
            label={text("حافز فوق المستهدف")}
            value={template("{{0}} / طلب بعد {{1}}", [formatMoney(salary.bonusPerExtraOrder), salary.dailyOrdersTarget])}
          />
          <Line
            label={text("تكلفة تشغيل الطلب (وقود وصيانة)")}
            value={template("{{0}} — مغطاة من الشركة", [formatMoney(fair.fuelCost + fair.maintenanceCost)])}
          />
          <p className="text-muted-foreground">
            {text("الطلبات لا تُحتسب بالقطعة خلال فترة الإطلاق؛ دخلك ثابت وشهري بغض النظر عن سعر التوصيل.")}</p>
        </div>
      ) : (
        <div className="space-y-1 rounded-xl border border-border p-3 text-xs">
          <p className="mb-1 font-bold">{text("ربحك من الطلب (تسعيرة عادلة تلقائية)")}</p>
          <Line
            label={text("مسافة الذهاب والعودة")}
            value={template("{{0}} كم × {{1}} = {{2}} كم", [fair.distanceKm, fair.returnTripFactor, fair.effectiveKm])}
          />
          <Line
            label={template("بنزين ({{0}} ج/لتر · {{1}} لتر/100كم)", [fair.fuelPricePerLiter, fair.litersPer100Km])}
            value={template("{{0}} لتر", [fair.litersUsed])}
          />
          <Line label={text("تكلفة الوقود (ذهاب وعودة)")} value={formatMoney(fair.fuelCost)} />
          <Line label={text("صيانة وإهلاك")} value={formatMoney(fair.maintenanceCost)} />
          <Line label={template("مجهود ووقت ({{0}} د)", [fair.minutes])} value={formatMoney(fair.effortPay)} />

          <Line
            label={template("مرجع السوق ({{0}} ج/كم)", [marketAverageEgpPerKm])}
            value={formatMoney(fair.marketFloor)}
          />
          <div className="flex items-center justify-between border-t border-border pt-1">
            <span className="font-semibold">{text("صافي ربحك")}</span>
            <span className="text-base font-extrabold text-success">{formatMoney(fair.payout)}</span>
          </div>
          <p className="text-muted-foreground">
            {fair.vsMarket >= 0
              ? template("أعلى من متوسط المنافسين بـ {{0}}", [formatMoney(fair.vsMarket)])
              : template("أقل من متوسط المنافسين بـ {{0}}", [formatMoney(Math.abs(fair.vsMarket))])}
          </p>
        </div>
      )}


      {payment ? (
        <div className="space-y-1 rounded-xl border border-border p-3 text-xs">
          <p className="font-bold">{text("الدفع والتوريد — هاب")}{" "}{display(payment.hubName)}</p>
          <Line label={text("طريقة دفع العميل")} value={PAYMENT_METHOD_LABEL[order.paymentMethod]} />
          <Line
            label={text("الطرق المقبولة بالهاب")}
            value={payment.methods.map((m) => PAYMENT_METHOD_LABEL[m]).join(" · ")}
          />
          <Line label={text("العملة")} value={payment.currencies.join(" / ")} />
          <Line label={text("نقطة التوريد")} value={payment.point.name} />
          {due.cashCollected > 0 ? (
            <div className="flex items-center justify-between border-t border-border pt-1">
              <span className="font-semibold">
                {due.settled ? text("تم توريده للهاب") : text("المتبقي للتوريد للهاب")}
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
            {text("موزَّع على")}{" "}{display(assignment.riderName)}
          </p>
          <Line label={text("عائد المندوب المصروف")} value={formatMoney(settlement.earned)} />
          <Line
            label={settlement.released ? text("المتبقي (تم الإفراج)") : text("المتبقي (بانتظار الإثباتات)")}
            value={formatMoney(settlement.remaining)}
          />
          <p className="text-muted-foreground">
            {text("إثبات الاستلام:")}{" "}{settlement.pickupProof ? text("تم") : text("بانتظار")} {text("· إثبات التسليم:")}{" "}
            {settlement.deliveryProof ? text("تم") : text("بانتظار")}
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
  const { display } = useLocalizedText();
  return (
    <div className="rounded-xl border border-border p-2">
      <p className="flex items-center justify-center gap-1 text-muted-foreground">
        {icon}
        {display(label)}
      </p>
      <p className="mt-1 font-bold">{display(children)}</p>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const { display } = useLocalizedText();
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{display(label)}</span>
      <span className="font-semibold">{display(value)}</span>
    </div>
  );
}
