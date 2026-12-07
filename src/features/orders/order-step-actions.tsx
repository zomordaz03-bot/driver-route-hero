import { localizeText } from "@/i18n/localize-text";
import { MartPickingList } from "./mart-picking-list";
import { pickingComplete } from "./purchase-policy";
import type { LiveProofCapture } from "./live-proof-capture";
import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Camera, CheckCircle2, ChevronLeft, Loader2, RefreshCw, XCircle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/i18n-provider";
import { useOrderActions } from "@/features/data-hooks";
import { toAppError } from "@/data/api/client";
import type { Order } from "@/data/types";
import type { TranslationKey } from "@/i18n/translations";
import { haversineKm, isValidPoint } from "@/features/navigation/geo";
import { isPickupPhase, stepAction } from "./order-flow";
import { notifyLifecycle } from "@/features/notifications/lifecycle-alerts";
import { CANCEL_REASONS, ReasonDialog } from "./reason-dialog";
import { hasFixedPickup } from "./store-kind";
import { ProofCameraDialog } from "./proof-camera-dialog";
import { getProof, retryPendingProof, uploadOrderProof, type ProofKind } from "./proof-photo";
import type { GeoPoint } from "@/data/types";

const PROXIMITY_KM = 0.4;

/** Steps that require a handover photo before the status can change. */
function proofKindFor(next: string): ProofKind | null {
  if (next === "picked_up") return "pickup";
  if (next === "delivered") return "delivery";
  return null;
}


/**
 * The single valid next step of the lifecycle, guarded by a confirmation
 * dialog and (for arrival/handover steps) a proximity warning.
 */
export function OrderStepActions({
  order,
  driverPosition,
  locationEnabled,
}: {
  order: Order;
  driverPosition: GeoPoint | null;
  locationEnabled: boolean;
}) {
  const { t, locale } = useI18n();
  const { setStatus, cancel } = useOrderActions();
  const [confirmStep, setConfirmStep] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [, setProofTick] = useState(0);
  const [failedStep, setFailedStep] = useState<{ note?: string } | null>(null);
  const ar = locale === "ar";
  const needsPicking = order.storeKind === "mart" && isPickupPhase(order.status);
  const allPicked = pickingComplete(order.items, picked);

  const step = stepAction(order.status);
  const busy = setStatus.isPending || cancel.isPending || uploadingProof;

  const proofKind = step ? proofKindFor(step.next) : null;
  const hasProof = proofKind
    ? getProof(order.id, proofKind)?.uploaded === true
    : true;
  const pendingProof = proofKind ? getProof(order.id, proofKind) : null;
  const hasPendingProof = !!pendingProof && !pendingProof.uploaded && !!pendingProof.dataUrl;

  const targetPoint = isPickupPhase(order.status) ? order.store.location : order.customer.location;
  const distanceToTarget =
    driverPosition && isValidPoint(targetPoint) ? haversineKm(driverPosition, targetPoint) : null;
  const skipProximity = isPickupPhase(order.status) && !hasFixedPickup(order);
  const tooFar =
    !skipProximity &&
    !!step?.requiresProximity && distanceToTarget !== null && distanceToTarget > PROXIMITY_KM;

  if (!step) return null;

  const farMessage = t("flow.farFromTarget").replace(
    "{distance}",
    (distanceToTarget ?? 0).toFixed(1),
  );

  const onPrimary = () => {
    if (step.next === "picked_up" && needsPicking && !allPicked) return;
    if (tooFar) {
      toast.warning(farMessage, { duration: 6000 });
      try {
        navigator.vibrate?.([200, 100, 200]);
      } catch {
        /* vibration unsupported */
      }
    }
    if (proofKind && !hasProof) {
      setProofOpen(true);
      return;
    }
    setConfirmStep(true);
  };

  const saveProof = async (blob: Blob, capture: LiveProofCapture) => {
    if (!proofKind) return;
    setUploadingProof(true);
    try {
      const uploaded = await uploadOrderProof({ orderId: order.id, kind: proofKind, blob, ...capture });
      toast[uploaded ? "success" : "warning"](uploaded ? t("proof.uploaded") : t("proof.queued"));
      if (uploaded) { setProofOpen(false); setConfirmStep(true); }
    } catch (error) {
      toast.error(localizeText(toAppError(error).message));
    } finally { setUploadingProof(false); setProofTick((n) => n + 1); }
  };

  const retryProof = async () => {
    if (!proofKind) return;
    setUploadingProof(true);
    try {
      const uploaded = await retryPendingProof(order.id, proofKind);
      if (uploaded) { toast.success(t("proof.uploaded")); setConfirmStep(true); }
      else toast.warning(ar ? "لسه مفيش نت كفاية؛ الصورة محفوظة، جرب تاني بعد شوية." : "Still offline; photo kept, try again shortly.");
    } catch (error) {
      toast.error(localizeText(toAppError(error).message));
    } finally { setUploadingProof(false); setProofTick((n) => n + 1); }
  };


  const runStep = (note?: string) => {
    setConfirmStep(false);
    setFailedStep(null);
    if (proofKind && getProof(order.id, proofKind)?.uploaded !== true) {
      toast.error(ar ? "ارفع صورة الإثبات الأول؛ الطلب لم يتأكد بعد." : "Upload proof first; the handover is not confirmed.");
      return;
    }
    if (step.next === "picked_up" && needsPicking && !allPicked) return;
    setStatus.mutate(
      { id: order.id, status: step.next },
      {
        onSuccess: (updated) => {
          if (updated.status === "delivered") {
            notifyLifecycle("delivered", {
              orderId: order.id,
              orderCode: order.code,
              reason: t("orderStatus.delivered"),
              ...(note ? { note } : {}),
            });
            return;
          }
          toast.success(t(`orderStatus.${updated.status}` as TranslationKey));
        },
        onError: (error) => {
          setFailedStep(note ? { note } : {});
          toast.error(localizeText(toAppError(error).message));
        },
      },
    );
  };

  const runCancel = (reason?: string, reasonCode?: string) => {
    setConfirmCancel(false);
    cancel.mutate(
      { id: order.id, ...(reason ? { reason } : {}), ...(reasonCode ? { reasonCode } : {}) },
      {
        // The wallet is settled server-side/ledger-side according to the reason.
        onSuccess: () => {
          notifyLifecycle("cancelled", {
            orderId: order.id,
            orderCode: order.code,
            ...(reason ? { reason } : {}),
          });
          toast.success(t("wallet.cancelSettled"));
        },
        onError: (error) => toast.error(localizeText(toAppError(error).message)),
      },
    );
  };

  return (
    <div className="space-y-2">
      {needsPicking ? <MartPickingList order={order} picked={picked} disabled={busy} onChange={(id, checked) => setPicked((previous) => { const next = new Set(previous); if (checked) next.add(id); else next.delete(id); return next; })} /> : null}
      {!locationEnabled ? (
        <p className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
          <AlertTriangle className="size-3.5 shrink-0" />
          {t("flow.locationOff")}
        </p>
      ) : tooFar ? (
        <p className="flex items-center gap-2 rounded-xl bg-warning/10 px-3 py-2 text-xs font-semibold text-warning">
          <AlertTriangle className="size-3.5 shrink-0" />
          {t("flow.farFromTarget").replace("{distance}", (distanceToTarget ?? 0).toFixed(1))}
        </p>
      ) : null}

      {proofKind ? (
        <p
          className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
            hasProof ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
          }`}
        >
          {hasProof ? (
            <CheckCircle2 className="size-3.5 shrink-0" />
          ) : (
            <Camera className="size-3.5 shrink-0" />
          )}
          {hasProof
            ? t("proof.uploaded")
            : proofKind === "pickup"
              ? t("proof.pickupBody")
              : t("proof.deliveryBody")}
        </p>
      ) : null}

      {hasPendingProof ? (
        <Button variant="secondary" className="h-11 w-full" disabled={busy} onClick={() => void retryProof()}>
          {uploadingProof ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          {ar ? "إعادة رفع الصورة (من غير تصوير تاني)" : "Retry photo upload (no re-shoot)"}
        </Button>
      ) : null}

      {failedStep && !setStatus.isPending ? (
        <Button variant="secondary" className="h-11 w-full" disabled={busy} onClick={() => runStep(failedStep.note)}>
          <RefreshCw className="size-4" />
          {step.next === "delivered" ? (ar ? "إعادة محاولة تأكيد التسليم" : "Retry delivery confirmation") : (ar ? "إعادة المحاولة" : "Retry")}
        </Button>
      ) : null}

      {proofKind ? (
        <Button
          variant="outline"
          className="h-11 w-full"
          disabled={busy}
          onClick={() => setProofOpen(true)}
        >
          <Camera className="size-4" />
          {hasProof
            ? t("proof.retake")
            : proofKind === "pickup"
              ? t("proof.pickupTitle")
              : t("proof.deliveryTitle")}
        </Button>
      ) : null}

      <Button className="h-12 w-full text-base" disabled={busy || (step.next === "picked_up" && needsPicking && !allPicked)} onClick={onPrimary}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <ChevronLeft className="size-4" />}
        {step.next === "picked_up" && order.storeKind === "mart" ? (ar ? "تم تجهيز وتعبئة الشحنة" : "Picking and packing complete") : step.next === "picked_up" && order.storeKind === "kiosk" ? (ar ? "تم الشراء والاستلام" : "Purchase and pickup complete") : t(step.labelKey as TranslationKey)}
      </Button>


      <Button
        variant="ghost"
        className="h-10 w-full text-destructive hover:text-destructive"
        disabled={busy}
        onClick={() => setConfirmCancel(true)}
      >
        <XCircle className="size-4" />
        {t("flow.cancel")}
      </Button>

      {step.next === "delivered" ? (
        <ReasonDialog
          open={confirmStep}
          onOpenChange={setConfirmStep}
          title={t(step.confirmTitleKey as TranslationKey)}
          description={t(step.confirmBodyKey as TranslationKey)}
          confirmLabel={t("flow.confirmDelivery")}
          pending={setStatus.isPending}
          onConfirm={(note) => runStep(note)}
        />
      ) : (
        <AlertDialog open={confirmStep} onOpenChange={setConfirmStep}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t(step.confirmTitleKey as TranslationKey)}</AlertDialogTitle>
              <AlertDialogDescription>
                {t(step.confirmBodyKey as TranslationKey)}
              </AlertDialogDescription>
              {tooFar ? (
                <p className="flex items-center gap-2 rounded-xl bg-warning/10 px-3 py-2 text-xs font-semibold text-warning">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  {farMessage}
                </p>
              ) : null}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
              <AlertDialogAction onClick={() => runStep()}>{t("common.confirm")}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {proofKind ? (
        <ProofCameraDialog
          open={proofOpen}
          onOpenChange={setProofOpen}
          kind={proofKind}
          pending={uploadingProof}
          onConfirm={(blob, capture) => void saveProof(blob, capture)}
        />
      ) : null}



      <ReasonDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t("flow.cancelTitle")}
        description={t("flow.cancelBody")}
        reasons={CANCEL_REASONS}
        reasonRequired
        confirmLabel={t("flow.cancel")}
        destructive
        pending={cancel.isPending}
        onConfirm={runCancel}
      />
    </div>
  );
}
