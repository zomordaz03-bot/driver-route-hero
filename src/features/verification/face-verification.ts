/**
 * حالة التحقق بالوجه (السيلفي الحي) على مستوى الجهاز + الباك اند.
 *
 * الهدف: أي إجراء تشغيلي حسّاس (زي تأكيد توزيع طلب على مندوب) لازم يتأكد
 * إن المندوب عدّى فحص الحياة ومطابقة الوجه، ولازم نربط جلسة التحقق بالطلب.
 */
import { localStore } from "@/lib/storage";
import { fetchVerificationStatus } from "@/data/api/rider-api";

const KEY = "aho.selfie.verification";

export type FaceVerification = {
  sessionId: string;
  verifiedAt: string;
  confidence: number;
  /** موثّق من السيرفر أم محليًا فقط (لو الـ endpoint لسه مش منشور) */
  source: "server" | "local";
};

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function subscribeFaceVerification(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getFaceVerification(): FaceVerification | null {
  return localStore.get<FaceVerification>(KEY);
}

export function setFaceVerification(value: FaceVerification) {
  localStore.set(KEY, value);
  emit();
}

export function clearFaceVerification() {
  localStore.remove(KEY);
  emit();
}

export function isFaceVerified(): boolean {
  return getFaceVerification() !== null;
}

/** يزامن الحالة من السيرفر (لو الـ endpoint موجود) ويحدّث النسخة المحلية. */
export async function syncFaceVerification(): Promise<FaceVerification | null> {
  const remote = await fetchVerificationStatus();
  if (!remote) return getFaceVerification();
  if (remote.selfieVerified) {
    const next: FaceVerification = {
      sessionId: remote.sessionId ?? getFaceVerification()?.sessionId ?? "server",
      verifiedAt: remote.verifiedAt ?? new Date().toISOString(),
      confidence: remote.confidence ?? 1,
      source: "server",
    };
    setFaceVerification(next);
    return next;
  }
  // السيرفر رافض/ملغي التحقق — منمسحش نسخة محلية اتعملت للتو بنفس اليوم.
  const local = getFaceVerification();
  if (local && local.source === "server") clearFaceVerification();
  return getFaceVerification();
}
