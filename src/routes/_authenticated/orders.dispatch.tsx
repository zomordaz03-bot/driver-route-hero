import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { BadgeCheck, Bike, Phone, ScanFace } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ListSkeleton } from "@/components/common/skeletons";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { useI18n } from "@/i18n/i18n-provider";
import { useAvailableOrders } from "@/features/data-hooks";
import { useSession } from "@/features/session/session-context";
import { groupOrdersByHub } from "@/data/order-pricing";
import { DAKAHLIA_HUBS } from "@/data/dakahlia-zones";
import {
  confirmDispatch,
  clearAssignment,

  hubOptionsForOrder,
  listAssignments,
  priceForHub,
  subscribeDispatch,
  type DispatchAssignment,
} from "@/data/dispatch-store";
import type { Order } from "@/data/types";
import {
  getFaceVerification,
  subscribeFaceVerification,
  syncFaceVerification,
  type FaceVerification,
} from "@/features/verification/face-verification";
import { attachOrderVerification } from "@/data/api/rider-api";
import { orderIsDeliverable } from "@/data/delivery-coverage";
import { useDeliveryCoverage } from "@/features/config/use-delivery-coverage";

export const Route = createFileRoute("/_authenticated/orders/dispatch")({
  head: () => ({
    meta: [
      { title: "التوزيع التلقائي للطلبات — مندوب أهو" },
      {
        name: "description",
        content: "طلبات المناطق المفتوحة من الإدارة في الجمالية والمنزلة فقط.",
      },
      { property: "og:title", content: "التوزيع التلقائي للطلبات — مندوب أهو" },
      { property: "og:description", content: "طلبات كل هاب مرتبة حسب النطاق A/B/C/D." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DispatchPage,
});

const NO_ASSIGNMENTS: DispatchAssignment[] = [];
const EMPTY_ASSIGNMENTS = () => NO_ASSIGNMENTS;

/** قراءة قرارات التوزيع مع تحديث فوري عند أي تأكيد */
function useAssignments(): DispatchAssignment[] {
  return useSyncExternalStore(
    useCallback((cb: () => void) => subscribeDispatch(cb), []),
    listAssignments,
    EMPTY_ASSIGNMENTS,
  );
}

/** حالة التحقق بالوجه للمندوب الحالي (سيلفي حي + مطابقة الوجه) */
function useFaceVerification(): FaceVerification | null {
  const value = useSyncExternalStore(
    useCallback((cb: () => void) => subscribeFaceVerification(cb), []),
    getFaceVerification,
    () => null,
  );
  useEffect(() => {
    void syncFaceVerification().catch(() => undefined);
  }, []);
  return value;
}

function DispatchPage() {
  const { text, template, display } = useLocalizedText();
  const { formatMoney } = useI18n();
  const query = useAvailableOrders();
  const coverage = useDeliveryCoverage();
  const orders = query.data?.pages.flatMap((p) => p.items).filter(o => orderIsDeliverable(o, coverage)) ?? [];
  const groups = groupOrdersByHub(orders);
  const assignments = useAssignments();
  const face = useFaceVerification();

  return (
    <AppShell title={text("التوزيع التلقائي")} showBack>
      {!face ? (
        <div className="mb-3 rounded-2xl border border-warning/40 bg-warning/10 p-4">
          <div className="flex items-start gap-2">
            <ScanFace className="mt-0.5 size-4 shrink-0 text-warning" />
            <div className="flex-1">
              <p className="text-sm font-bold">{text("التحقق بالوجه مطلوب قبل التوزيع")}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {text("لازم المندوب يعدّي السيلفي الحي ومطابقة الوجه مع البطاقة قبل تأكيد أي طلب.")}</p>
              <Button asChild size="sm" variant="outline" className="mt-2 h-8 text-xs">
                <Link to="/verification/selfie">{text("فتح التحقق بالوجه")}</Link>
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      <div className="mb-3 grid grid-cols-2 gap-2">
        <Button asChild variant="outline" className="h-10">
          <Link to="/hub-payout">{text("عائد المندوب لكل هاب")}</Link>
        </Button>
        <Button asChild variant="outline" className="h-10">
          <Link to="/reports">{text("تقارير التوصيل")}</Link>
        </Button>
        <Button asChild variant="outline" className="col-span-2 h-10">
          <Link to="/hub-dues">{text("مستحقات الهاب والدفع")}</Link>
        </Button>
      </div>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState title={text("لا توجد طلبات للتوزيع الآن")} />
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <section
              key={group.hub?.id ?? "unassigned"}
              className="space-y-3 rounded-2xl border border-border bg-card p-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">{text("هاب")}{" "}{group.hub?.name ?? text("غير محدد")}</h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold">
                  {display(group.orders.length)} {text("طلب")}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {text("نطاق الخدمة:")}{" "}{group.hub ? template("{{0}}–{{1}} كم", [group.hub.radiusKm[0], group.hub.radiusKm[1]]) : "—"}
              </p>

              <ul className="space-y-2">
                {group.orders.map(({ order }) => (
                  <DispatchRow
                    key={order.id}
                    order={order}
                    assignment={assignments.find((a) => a.orderId === order.id) ?? null}
                    formatMoney={formatMoney}
                    face={face}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </AppShell>
  );
}

function DispatchRow({
  order,
  assignment,
  formatMoney,
  face,
}: {
  order: Order;
  assignment: DispatchAssignment | null;
  formatMoney: (value: number) => string;
  face: FaceVerification | null;
}) {
  const { text, template, display } = useLocalizedText();
  const { driver } = useSession();
  const { suggested } = hubOptionsForOrder(order);
  const [hubId, setHubId] = useState(assignment?.hubId ?? suggested?.id ?? DAKAHLIA_HUBS[0]!.id);
  const hub = DAKAHLIA_HUBS.find((h) => h.id === hubId) ?? DAKAHLIA_HUBS[0]!;
  const pricing = priceForHub(order, hub);

  const confirm = () => {
    if (!orderIsDeliverable(order)) {
      toast.error(text("الطلب خارج المناطق المفتوحة للتوصيل من الإدارة"));
      return;
    }
    if (!driver) {
      toast.error(text("لا يوجد مندوب محجوز لهذا الطلب"));
      return;
    }
    if (pricing.outOfRange) {
      toast.error(text("المسافة أكثر من 25 كم — حوّل الطلب للهاب التالي"));
      return;
    }
    if (!face) {
      toast.error(text("لازم تعدّي التحقق بالوجه (سيلفي حي) قبل تأكيد التوزيع"));
      return;
    }
    // ربط جلسة التحقق بالطلب على السيرفر قبل اعتماد التوزيع.
    void attachOrderVerification({
      orderId: order.id,
      sessionId: face.sessionId,
      verifiedAt: face.verifiedAt,
      hubCode: hub.id,
    }).catch(() => false);
    confirmDispatch(order, hub, driver);
    toast.success(template("تم توزيع {{0}} على هاب {{1}} بسعر {{2}}", [order.code, hub.name, formatMoney(pricing.total)]));
  };

  return (
    <li className="space-y-3 rounded-xl border border-border p-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold" dir="ltr">
            {display(order.code)}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {pricing.zoneName ?? order.store.name} · {display(pricing.distanceKm)} {text("كم")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
            {display(pricing.tier.code)}
          </span>
          <span className="text-sm font-extrabold">
            {pricing.outOfRange ? "—" : formatMoney(pricing.total)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Select value={hubId} onValueChange={setHubId}>
          <SelectTrigger className="h-9 flex-1 text-xs">
            <SelectValue placeholder={text("اختر الهاب")} />
          </SelectTrigger>
          <SelectContent>
            {DAKAHLIA_HUBS.map((h) => (
              <SelectItem key={h.id} value={h.id} className="text-xs">
                {text("هاب")}{" "}{display(h.name)}
                {suggested?.id === h.id ? text(" (مقترح)") : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button size="sm" className="h-9" onClick={confirm} disabled={!face}>
          {text("تأكيد التوزيع")}</Button>
      </div>

      {pricing.handoffFee > 0 ? (
        <p className="text-[11px] font-semibold text-warning">
          {text("مسافة أكبر من نطاق الهاب — رسوم تحويل")}{" "}{formatMoney(pricing.handoffFee)}
        </p>
      ) : null}

      <div className="rounded-lg bg-muted/50 p-2 text-xs">
        <p className="flex items-center gap-1 font-semibold">
          <Bike className="size-3.5" />
          {text("المندوب المحجوز")}</p>
        <p className="mt-1 text-muted-foreground">
          {assignment?.riderName ?? driver?.fullName ?? text("غير محدد")}
          {" · "}
          <span dir="ltr">{assignment?.riderPhone ?? driver?.phone ?? "—"}</span>
        </p>
        {assignment ? (
          <p className="mt-1 flex items-center gap-1 font-semibold text-success">
            <BadgeCheck className="size-3.5" />
            {text("تم التوزيع على هاب")}{" "}{display(assignment.hubName)} {text("— السعر المعتمد")}{" "}{formatMoney(assignment.price)}
          </p>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <Button asChild size="sm" variant="outline" className="h-8 flex-1">
          <Link to="/orders/$orderId" params={{ orderId: order.id }}>
            {text("عرض التفاصيل")}</Link>
        </Button>
        {assignment ? (
          <Button
            size="sm"
            variant="ghost"
            className="h-8"
            onClick={() => {
              clearAssignment(order.id);
              toast.message(text("تم إلغاء التوزيع"));
            }}
          >
            {text("إلغاء التوزيع")}</Button>
        ) : null}
        <a
          href={`tel:${assignment?.riderPhone ?? driver?.phone ?? ""}`}
          className="flex size-8 items-center justify-center rounded-lg border border-border text-primary"
          aria-label={text("اتصال بالمندوب")}
        >
          <Phone className="size-3.5" />
        </a>
      </div>
    </li>
  );
}

