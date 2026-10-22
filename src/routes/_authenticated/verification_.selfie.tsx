import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, LifeBuoy, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/common/section";
import { useBi } from "@/i18n/bilingual";
import { useI18n } from "@/i18n/i18n-provider";
import { LivenessCamera, type LivenessResult } from "@/features/verification/liveness-camera";
import { verifySelfie } from "@/features/verification/selfie-check.functions";
import { logLivenessAttempt, submitSelfieVerification } from "@/data/api/rider-api";
import { setFaceVerification } from "@/features/verification/face-verification";
import { toAppError } from "@/data/api/client";
import { isDemoMode } from "@/features/demo/demo-account";
import { localStore } from "@/lib/storage";

export const Route = createFileRoute("/_authenticated/verification_/selfie")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "التحقق بالصورة الشخصية — مندوب أهو" },
      {
        name: "description",
        content: "التقط صورة حية للتحقق من هويتك قبل تفعيل حساب المندوب.",
      },
      { property: "og:title", content: "التحقق بالصورة الشخصية — مندوب أهو" },
      { property: "og:description", content: "تحقق حي من هوية المندوب برفض الصور المزيفة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SelfieVerificationPage,
});

const ATTEMPTS_KEY = "aho.selfie.attempts";
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 30 * 60 * 1000;

type Attempts = { count: number; since: number };

function readAttempts(): Attempts {
  const stored = localStore.get<Attempts>(ATTEMPTS_KEY);
  if (!stored || Date.now() - stored.since > WINDOW_MS) return { count: 0, since: Date.now() };
  return stored;
}

function SelfieVerificationPage() {
  const bi = useBi();
  const { locale } = useI18n();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const verify = useServerFn(verifySelfie);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<Attempts>(() => readAttempts());
  const [done, setDone] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);

  const blocked = attempts.count >= MAX_ATTEMPTS;

  const bumpAttempts = () => {
    const next = { count: readAttempts().count + 1, since: readAttempts().since };
    localStore.set(ATTEMPTS_KEY, next);
    setAttempts(next);
  };

  const handleCapture = async ({ frames, challenge, fingerprint }: LivenessResult) => {
    setBusy(true);
    setFailure(null);
    try {
      const verdict = await verify({ data: { frames, challenge, fingerprint } });
      // Every attempt is logged (fingerprint only, no imagery) for fraud review.
      void logLivenessAttempt({
        sessionId: fingerprint.sessionId,
        challenge: fingerprint.challenge,
        durationMs: fingerprint.durationMs,
        flags: fingerprint.flags,
        frameHashes: fingerprint.frames.map((frame) => frame.hash),
        camera: fingerprint.camera,
        device: fingerprint.device,
        verdict: { ok: verdict.ok, reason: verdict.reason, confidence: verdict.confidence },
      });
      if (!verdict.ok) {
        bumpAttempts();
        setFailure(locale === "ar" ? verdict.messageAr : verdict.messageEn);
        setBusy(false);
        return;
      }

      let source: "server" | "local" = "local";
      if (!isDemoMode()) {
        // عقد 2026-09-02: اللقطات الثلاث بتتبعت لمسار التحقق الحي فقط،
        // وممنوع رفع السيلفي على مسار المستندات العادي.
        const stored = await submitSelfieVerification({
          sessionId: fingerprint.sessionId,
          challenge: fingerprint.challenge,
          confidence: verdict.confidence,
          matchedDocuments: false,
          fingerprint: fingerprint as unknown as Record<string, unknown>,
          frames,
        });
        if (!stored) throw new Error(bi("لم تُحفظ الصورة على الخادم، حاول لاحقاً", "The selfie was not saved; please retry later"));
        source = "server";
        await qc.invalidateQueries({ queryKey: ["rider", "documents"] });
      }
      setFaceVerification({
        sessionId: fingerprint.sessionId,
        verifiedAt: new Date().toISOString(),
        confidence: verdict.confidence,
        source,
      });
      localStore.set(ATTEMPTS_KEY, { count: 0, since: Date.now() });
      setDone(true);
      toast.success(bi("تم التحقق ورفع الصورة للمراجعة", "Verified and sent for review"));
    } catch (error) {
      setFailure(toAppError(error).message);
      setBusy(false);
    }
  };

  if (done) {
    return (
      <AppShell title={bi("التحقق بالصورة", "Selfie verification")} showBack>
        <Surface className="animate-fade-up border-success/40 bg-success/10 text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-success/20 text-success">
            <BadgeCheck className="size-8" />
          </div>
          <p className="mt-3 text-lg font-extrabold">
            {bi("تم التحقق من صورتك", "Your selfie is verified")}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {bi(
              "الصورة اتبعتت لفريق المراجعة مع باقي مستنداتك، وهيتم تفعيل الحساب بعد الموافقة.",
              "It was sent to the review team with your documents; your account is activated after approval.",
            )}
          </p>
        </Surface>
        <Button className="mt-5 h-12 w-full" onClick={() => navigate({ to: "/verification" })}>
          {bi("متابعة رفع المستندات", "Continue with documents")}
        </Button>
      </AppShell>
    );
  }

  return (
    <AppShell title={bi("التحقق بالصورة", "Selfie verification")} showBack>
      {blocked ? (
        <Surface className="border-destructive/40 bg-destructive/10 text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-destructive/20 text-destructive">
            <ShieldAlert className="size-8" />
          </div>
          <p className="mt-3 text-lg font-extrabold">
            {bi("تم إيقاف المحاولات مؤقتًا", "Attempts temporarily blocked")}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {bi(
              "يمكنك استخدام التطبيق ومتابعة مستنداتك. أعد التصوير بعد انتهاء المهلة أو تواصل مع الدعم؛ استقبال الطلبات يحتاج موافقة فريق العمليات.",
              "You can access the app and your documents. Retry after the waiting period or contact support; orders require operations approval.",
            )}
          </p>
          <Button asChild variant="outline" className="mt-4 h-11 w-full">
            <Link to="/support">
              <LifeBuoy className="size-4" />
              {bi("تواصل مع الدعم", "Contact support")}
            </Link>
          </Button>
        </Surface>
      ) : (
        <>
          {!failure ? <LivenessCamera key={attemptKey} busy={busy} onCaptured={(result) => void handleCapture(result)} /> : null}
          {failure ? (
            <Surface className="mt-4 border-destructive/40 bg-destructive/10">
              <p className="text-sm font-semibold text-destructive">{failure}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {bi(
                  `المحاولات المتبقية: ${MAX_ATTEMPTS - attempts.count}`,
                  `Attempts left: ${MAX_ATTEMPTS - attempts.count}`,
                )}
              </p>
              <Button className="mt-3 h-11 w-full" onClick={() => { setFailure(null); setAttemptKey((key) => key + 1); }}>
                {bi("حاول مرة أخرى", "Try again")}
              </Button>
            </Surface>
          ) : null}
        </>
      )}
    </AppShell>
  );
}
