import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, LifeBuoy, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBi } from "@/i18n/bilingual";
import { useI18n } from "@/i18n/i18n-provider";
import { LivenessCamera, type LivenessResult } from "./liveness-camera";
import { verifySelfie } from "./selfie-check.functions";
import { getPendingDocument, setPendingSelfie } from "./pending-documents";

/** Identity photos the selfie is matched against, when the rider already picked them. */
async function referenceImages(): Promise<string[]> {
  const files = (["national_id_front", "driving_license"] as const)
    .map((type) => getPendingDocument(type))
    .filter((file): file is File => Boolean(file) && (file as File).type.startsWith("image/"));

  const encoded = await Promise.all(files.map((file) => downscale(file)));
  return encoded.filter((value): value is string => Boolean(value));
}

/** Documents can be multi-megapixel; the matcher only needs ~900px. */
function downscale(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

const MAX_ATTEMPTS = 3;

export function SelfieCaptureDialog({
  open,
  onOpenChange,
  onVerified,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerified: (blob: Blob) => void;
}) {
  const bi = useBi();
  const { locale } = useI18n();
  const verify = useServerFn(verifySelfie);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [escalated, setEscalated] = useState(false);
  const [done, setDone] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);
  useEffect(() => {
    if (!open) return;
    setDone(false);
    setAttemptKey((key) => key + 1);
  }, [open]);

  const reset = () => {
    setFailure(null);
    setAttemptKey((key) => key + 1);
  };

  const handleCapture = async ({ frames, challenge, blob, fingerprint }: LivenessResult) => {
    setBusy(true);
    setFailure(null);
    try {
      const references = await referenceImages();
      const verdict = await verify({ data: { frames, challenge, fingerprint, references } });
      if (!verdict.ok) {
        const next = attempts + 1;
        setAttempts(next);
        if (next >= MAX_ATTEMPTS) setEscalated(true);
        setFailure(locale === "ar" ? verdict.messageAr : verdict.messageEn);
        setBusy(false);
        return;
      }
      setPendingSelfie({
        sessionId: fingerprint.sessionId,
        challenge: fingerprint.challenge,
        confidence: verdict.confidence,
        matchedDocuments: references.length > 0,
        fingerprint: fingerprint as unknown as Record<string, unknown>,
        frames,
      });
      onVerified(blob);
      setDone(true);
      setBusy(false);
    } catch {
      setFailure(bi("تعذر التحقق دلوقتي، حاول تاني.", "Verification failed, please retry."));
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{bi("التحقق بالصورة الحية", "Live selfie verification")}</DialogTitle>
          <DialogDescription>
            {bi(
              "بص للكاميرا، بعدين لُف وشك يمين وشمال — بنتأكد إنك شخص حقيقي وإن الوجه هو نفس اللي في البطاقة والرخصة.",
              "Look at the camera, then turn your head right and left — we confirm you are a real person and the same face as on your ID and licence.",
            )}
          </DialogDescription>
        </DialogHeader>

        {done ? (
          <div className="rounded-2xl border border-success/40 bg-success/10 p-4 text-center">
            <BadgeCheck className="mx-auto size-10 text-success" />
            <p className="mt-2 font-extrabold">{bi("تم التحقق من صورتك", "Selfie verified")}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {bi(
                "هترفع مع باقي مستنداتك بعد إنشاء حسابك.",
                "It uploads with your documents after registration.",
              )}
            </p>
            <Button className="mt-4 h-11 w-full" onClick={() => onOpenChange(false)}>
              {bi("تمام", "Done")}
            </Button>
          </div>
        ) : escalated ? (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-center">
            <ShieldAlert className="mx-auto size-10 text-destructive" />
            <p className="mt-2 font-extrabold">
              {bi("محتاجين مراجعة يدوية", "Manual review required")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {bi(
                "تقدر تكمل تسجيل حسابك وتتابع المستندات من جوه التطبيق، وتعيد التصوير من صفحة التوثيق أو تتواصل مع الدعم. الحساب مش بيتفعّل لاستقبال الطلبات إلا بعد الموافقة.",
                "You can finish registration and access your documents in the app. Retry on the verification page or contact support. Orders remain subject to approval.",
              )}
            </p>
            <Button
              variant="outline"
              className="mt-4 h-11 w-full"
              onClick={() => onOpenChange(false)}
            >
              <LifeBuoy className="size-4" />
              {bi("متابعة التسجيل", "Continue registration")}
            </Button>
          </div>
        ) : failure ? (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4">
            <p className="text-sm font-semibold text-destructive">{failure}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {bi(
                `المحاولات المتبقية: ${MAX_ATTEMPTS - attempts}`,
                `Attempts left: ${MAX_ATTEMPTS - attempts}`,
              )}
            </p>
            <Button className="mt-3 h-11 w-full" onClick={reset}>
              {bi("حاول مرة أخرى", "Try again")}
            </Button>
          </div>
        ) : (
          <LivenessCamera
            key={attemptKey}
            busy={busy}
            onCaptured={(result) => void handleCapture(result)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
