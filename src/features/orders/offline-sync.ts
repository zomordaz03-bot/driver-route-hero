import { useEffect, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/data";
import { isDemoMode } from "@/features/demo/demo-account";
import { savedLocale } from "@/i18n/locale-policy";
import { flushPendingCash, pendingCashOrders } from "./cash-confirmation";
import { flushPendingProofs, pendingProofs, proofsVersion, restorePendingProofs, subscribeProofs } from "./proof-photo";

/**
 * Weak coverage (stairwells, building entrances): a live proof photo or a cash
 * confirmation that could not reach the server is sent again on its own, with
 * the original capture time, position and key, as soon as a request gets through.
 * The handover itself still waits for the server's confirmation.
 */

export const SYNC_RETRY_MS = 20_000;

export function hasPendingSync(): boolean {
  return pendingProofs().length > 0 || pendingCashOrders().length > 0;
}

let syncing: Promise<{ proofs: number; cash: string[] }> | null = null;

/** One attempt at a time, so a slow upload is never sent twice in parallel. */
export function syncPending(): Promise<{ proofs: number; cash: string[] }> {
  syncing ??= (async () => {
    try {
      const proofs = await flushPendingProofs();
      const cash = await flushPendingCash();
      return { proofs, cash };
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

/** Redraws a screen when a queued photo is confirmed in the background. */
export function useProofSync(): number {
  return useSyncExternalStore(subscribeProofs, proofsVersion, proofsVersion);
}

/** Mounted once in the signed-in layout. */
export function useOfflineSync() {
  const qc = useQueryClient();
  useEffect(() => {
    if (isDemoMode()) return;
    const run = () => {
      if (!hasPendingSync()) return;
      void syncPending().then(({ proofs, cash }) => {
        const ar = savedLocale() === "ar";
        if (proofs > 0) toast.success(ar ? "رجعت الشبكة: صورة الإثبات اترفعت تلقائيًا، كمّل الطلب" : "Back online: proof photo uploaded automatically, continue the order");
        if (cash.length > 0) {
          toast.success(ar ? "تم تأكيد تحصيل الكاش تلقائيًا" : "Cash collection confirmed automatically");
          void qc.invalidateQueries({ queryKey: queryKeys.wallet });
          void qc.invalidateQueries({ queryKey: ["earnings"] });
          void qc.invalidateQueries({ queryKey: queryKeys.history });
          for (const id of cash) void qc.invalidateQueries({ queryKey: queryKeys.order(id) });
        }
      }).catch(() => undefined);
    };
    const onVisible = () => { if (document.visibilityState === "visible") run(); };
    // Photos saved before the app was closed come back first, then go out.
    void restorePendingProofs().then(run);
    // "online" alone is not enough: a weak signal often stays "connected" while requests fail.
    const timer = window.setInterval(run, SYNC_RETRY_MS);
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [qc]);
}
