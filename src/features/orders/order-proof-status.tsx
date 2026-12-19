import { useLocalizedText } from "@/i18n/use-localized-text";
import { useState } from "react";
import { Camera, CheckCircle2, CloudOff, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/i18n-provider";
import { confirmCashCollection, pendingCashConfirmation } from "./cash-confirmation";
import { useQueryClient } from "@tanstack/react-query";
import { useProofSync } from "./offline-sync";
import { queryKeys } from "@/data";
import {
  getProof,
  retryPendingProof,
  type ProofKind,
  type ProofRecord,
} from "@/features/orders/proof-photo";

type ProofState = "pending" | "uploaded" | "failed" | "unconfirmed";

function stateOf(record: ProofRecord | null): ProofState {
  if (!record) return "pending";
  return record.uploaded && record.photoId?.trim() ? "uploaded" : record.dataUrl ? "failed" : "unconfirmed";
}

/**
 * Proof-of-handover panel for the order details page: shows the state of the
 * pickup and delivery photos (awaiting / uploaded / failed) with a thumbnail
 * and a manual retry when an upload never reached the server.
 */
export function OrderProofStatus({ orderId }: { orderId: string }) {
  const { text, display } = useLocalizedText();
  const { t, locale } = useI18n();
  const [, setTick] = useState(0);
  useProofSync();
  const [retrying, setRetrying] = useState<ProofKind | null>(null);
  const [confirmingCash, setConfirmingCash] = useState(false);
  const qc = useQueryClient();
  const refresh = () => setTick((v) => v + 1);

  async function retry(kind: ProofKind) {
    const record = getProof(orderId, kind);
    if (!record || retrying) return;
    setRetrying(kind);
    try {
      // Same helper as the active order: original capture time, GPS and key.
      const ok = await retryPendingProof(orderId, kind);
      toast[ok ? "success" : "error"](t(ok ? "proof.retrySuccess" : "proof.retryFailed"));
    } catch {
      toast.error(t("proof.retryFailed"));
    } finally {
      setRetrying(null);
      refresh();
    }
  }

  const rows: { kind: ProofKind; label: string }[] = [
    { kind: "pickup", label: t("proof.pickupLabel") },
    { kind: "delivery", label: t("proof.deliveryLabel") },
  ];

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-bold">{t("proof.sectionTitle")}</h2>
      {pendingCashConfirmation(orderId) ? (
        <div role="alert" className="space-y-2 border-b border-border pb-3">
          <p className="text-sm text-destructive">{text("التسليم اتسجل، لكن تأكيد تحصيل الكاش لم يكتمل")}</p>
          <Button variant="outline" disabled={confirmingCash} onClick={async () => {
            setConfirmingCash(true);
            try {
              await confirmCashCollection(orderId);
              toast.success(text("تم تأكيد تحصيل الكاش"));
              await Promise.all([
                qc.invalidateQueries({ queryKey: queryKeys.wallet }),
                qc.invalidateQueries({ queryKey: ["earnings"] }),
                qc.invalidateQueries({ queryKey: queryKeys.order(orderId) }),
                qc.invalidateQueries({ queryKey: queryKeys.history }),
              ]);
            } catch {
              toast.error(text("تعذّر تأكيد تحصيل الكاش؛ أعد المحاولة أو تواصل مع الدعم"));
            } finally {
              setConfirmingCash(false);
              refresh();
            }
          }}><RefreshCw className="size-4" />{text("تأكيد تحصيل الكاش")}</Button>
        </div>
      ) : null}
      {rows.map(({ kind, label }) => {
        const record = getProof(orderId, kind);
        const state = stateOf(record);
        return (
          <div
            key={kind}
            className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/30 p-3"
          >
            {record && (record.dataUrl || record.url) ? (
              <img
                src={record.dataUrl || record.url}
                alt={label}
                className="size-12 shrink-0 rounded-lg object-cover"
                loading="lazy"
              />
            ) : (
              <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Camera className="size-5" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{display(label)}</p>
              {state === "pending" ? (
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Camera className="size-3.5" />
                  {t("proof.statusPending")}
                </p>
              ) : state === "uploaded" ? (
                <p className="flex items-center gap-1 text-xs font-medium text-success">
                  <CheckCircle2 className="size-3.5" />
                  {t("proof.statusUploaded")} <bdi className="break-all">{record?.photoId}</bdi>
                  {record
                    ? ` · ${new Date(record.at).toLocaleTimeString(locale === "ar" ? "ar-EG-u-nu-latn" : "en-US", { hour: "2-digit", minute: "2-digit" })}`
                    : ""}
                </p>
              ) : (
                <p className="flex items-center gap-1 text-xs font-medium text-destructive">
                  <XCircle className="size-3.5" />
                  {state === "unconfirmed" ? t("proof.unconfirmed") : t("proof.statusQueued")}
                </p>
              )}
            </div>
            {state === "failed" ? (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 gap-1.5"
                disabled={retrying !== null}
                onClick={() => retry(kind)}
              >
                {retrying === kind ? (
                  <CloudOff className="size-4 animate-pulse" />
                ) : (
                  <RefreshCw className="size-4" />
                )}
                {retrying === kind ? t("proof.retrying") : t("proof.retry")}
              </Button>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
