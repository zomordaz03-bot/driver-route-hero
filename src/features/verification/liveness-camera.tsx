import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, RefreshCw, Settings, ShieldCheck, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBi } from "@/i18n/bilingual";
import { cn } from "@/lib/utils";
import { openAppSettings } from "@/lib/app-settings";
import {
  appendHashLog,
  describeDevice,
  describeStream,
  evaluateFlags,
  hashDataUrl,
  newSessionId,
  type CaptureFingerprint,
  type CaptureFrameMeta,
} from "./anti-spoof";

export type LivenessResult = {
  frames: string[];
  challenge: string;
  blob: Blob;
  fingerprint: CaptureFingerprint;
};

type Challenge = { id: string; ar: string; en: string; prompt: string };

/**
 * Fixed head-turn sequence: right then left. A static photo or a screen
 * recapture cannot satisfy both poses, and the three frames give the matcher
 * several angles of the same face.
 */
const SEQUENCE: Challenge[] = [
  {
    id: "turn_right",
    ar: "لُف وشك ناحية اليمين شوية",
    en: "Turn your head slightly right",
    prompt: "turn head to the right",
  },
  {
    id: "turn_left",
    ar: "لُف وشك ناحية الشمال شوية",
    en: "Turn your head slightly left",
    prompt: "turn head to the left",
  },
];

const CHALLENGE_PROMPT = "frame 1 neutral, frame 2 head turned right, frame 3 head turned left";

/**
 * Live front-camera capture with a randomized pose challenge.
 * Frames come straight from the camera stream — there is no file input, so a
 * gallery image or a downloaded photo can never enter the flow.
 */
export function LivenessCamera({
  busy,
  onCaptured,
}: {
  busy: boolean;
  onCaptured: (result: LivenessResult) => void;
}) {
  const bi = useBi();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);
  const captureLock = useRef(false);
  const neutralBlobRef = useRef<Blob | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0); // 0 = neutral, 1 = right, 2 = left
  const [counting, setCounting] = useState<number | null>(null);
  const challenge: Challenge | undefined = SEQUENCE[stepIndex - 1];

  const framesRef = useRef<string[]>([]);
  const metaRef = useRef<CaptureFrameMeta[]>([]);
  const sessionRef = useRef({ id: newSessionId(), startedAt: Date.now() });

  const [blocked, setBlocked] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const start = useCallback(async () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    setReady(false);
    setError(null);
    setBlocked(false);
    setPermissionDenied(false);
    const inIframe = typeof window !== "undefined" && window.self !== window.top;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setBlocked(inIframe);
      setError(
        typeof window !== "undefined" && !window.isSecureContext
          ? bi(
              "الكاميرا بتشتغل بس على اتصال آمن (HTTPS). افتح التطبيق من الرابط الرسمي.",
              "The camera requires a secure (HTTPS) connection.",
            )
          : bi(
              "المتصفح ده مش بيسمح بفتح الكاميرا. جرّب تفتح التطبيق في نافذة جديدة أو من التطبيق نفسه.",
              "This browser blocked camera access. Open the app in a new window instead.",
            ),
      );
      setReady(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 960 } },
        audio: false,
      });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setReady(true);
    } catch (err) {
      const name = (err as { name?: string }).name;
      const denied = name === "NotAllowedError" || name === "SecurityError";
      setBlocked(inIframe && denied);
      setPermissionDenied(denied && !inIframe);
      setError(
        denied
          ? inIframe
            ? bi(
                "معاينة المتصفح مش بتسمح بالكاميرا. افتح التطبيق في نافذة جديدة وبعدين اسمح بالكاميرا.",
                "The preview frame blocks the camera. Open the app in a new window and allow camera access.",
              )
            : bi(
                "صلاحية الكاميرا مرفوضة. فعّلها من إعدادات التطبيق عشان نقدر نتحقق من هويتك.",
                "Camera permission is denied. Enable it in the app settings so we can verify your identity.",
              )
          : name === "NotFoundError" || name === "OverconstrainedError"
            ? bi("مفيش كاميرا أمامية متاحة على الجهاز ده.", "No front camera is available on this device.")
            : name === "NotReadableError"
              ? bi(
                  "الكاميرا مشغولة بتطبيق تاني، اقفله وحاول تاني.",
                  "The camera is used by another app. Close it and retry.",
                )
              : bi("مش قادرين نفتح الكاميرا على الجهاز ده.", "Could not open the camera on this device."),
      );
      setReady(false);
    }
  }, [bi]);


  useEffect(() => {
    mountedRef.current = true;
    void start();
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!ready || !video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    void video.play().catch(() => undefined);
  }, [ready, permissionDenied]);

  const grabFrame = (): { dataUrl: string; blob: Promise<Blob | null> } | null => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return null;
    const size = Math.min(video.videoWidth, video.videoHeight, 720);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const sx = (video.videoWidth - Math.min(video.videoWidth, video.videoHeight)) / 2;
    const sy = (video.videoHeight - Math.min(video.videoWidth, video.videoHeight)) / 2;
    const side = Math.min(video.videoWidth, video.videoHeight);
    ctx.drawImage(video, sx, sy, side, side, 0, 0, size, size);
    return {
      dataUrl: canvas.toDataURL("image/jpeg", 0.85),
      blob: new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85)),
    };
  };

  const countdownCapture = (after: (frame: { dataUrl: string; blob: Promise<Blob | null> }) => void) => {
    if (captureLock.current) return;
    captureLock.current = true;
    let n = 3;
    setCounting(n);
    const timer = setInterval(() => {
      n -= 1;
      if (n > 0) {
        setCounting(n);
        return;
      }
      clearInterval(timer);
      timerRef.current = null;
      setCounting(null);
      const frame = grabFrame();
      if (!frame) {
        captureLock.current = false;
        setError(bi("تعذر التقاط الصورة، حاول مرة أخرى.", "Capture failed, try again."));
        return;
      }
      after(frame);
    }, 1000);
    timerRef.current = timer;
  };

  const captureStep = () =>
    countdownCapture(async (frame) => {
      try {
      const { hash, luma, digest } = await hashDataUrl(frame.dataUrl);
      if (!mountedRef.current) return;
      const meta = { hash, luma, digest, at: Date.now() - sessionRef.current.startedAt };
      if (stepIndex === 0) neutralBlobRef.current = await frame.blob;

      if (stepIndex < SEQUENCE.length) {
        framesRef.current = [...framesRef.current, frame.dataUrl];
        metaRef.current = [...metaRef.current, meta];
        setStepIndex(stepIndex + 1);
        return;
      }

      const blob = neutralBlobRef.current;
      if (!blob) {
        setError(bi("تعذر التقاط الصورة، حاول مرة أخرى.", "Capture failed, try again."));
        return;
      }
      const frames = [...metaRef.current, meta];
      const base = {
        sessionId: sessionRef.current.id,
        startedAt: new Date(sessionRef.current.startedAt).toISOString(),
        durationMs: Date.now() - sessionRef.current.startedAt,
        challenge: "turn_right_then_left",
        frames,
        camera: describeStream(streamRef.current),
        device: describeDevice(),
      };
      const fingerprint: CaptureFingerprint = { ...base, flags: evaluateFlags(base) };
      appendHashLog(fingerprint);
      onCaptured({
        frames: [...framesRef.current, frame.dataUrl],
        challenge: CHALLENGE_PROMPT,
        blob,
        fingerprint,
      });
      } catch {
        setError(bi("تعذر التقاط الصورة، حاول مرة أخرى.", "Capture failed, try again."));
      } finally {
        captureLock.current = false;
      }
    });

  const stepLabelAr = challenge
    ? `الخطوة ${stepIndex + 1} من 3: ${challenge.ar}`
    : "الخطوة 1 من 3: بص للكاميرا مباشرة";
  const stepLabelEn = challenge
    ? `Step ${stepIndex + 1} of 3: ${challenge.en}`
    : "Step 1 of 3: look straight at the camera";

  if (permissionDenied) {
    return (
      <div className="space-y-4 rounded-3xl border border-destructive/40 bg-destructive/5 p-6 text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-destructive/15">
          <CameraOff className="size-8 text-destructive" />
        </div>
        <p className="text-base font-extrabold">
          {bi("صلاحية الكاميرا مرفوضة", "Camera permission denied")}
        </p>
        <p className="text-sm text-muted-foreground">
          {bi(
            "محتاجين الكاميرا عشان نتحقق من هويتك بسيلفي حي. افتح إعدادات التطبيق وفعّل إذن الكاميرا، وبعدين ارجع واضغط إعادة المحاولة.",
            "We need the camera to verify your identity with a live selfie. Open the app settings, allow the camera permission, then come back and retry.",
          )}
        </p>
        <Button className="h-12 w-full" onClick={() => void openAppSettings()}>
          <Settings className="size-4" />
          {bi("فتح إعدادات التطبيق", "Open app settings")}
        </Button>
        <Button variant="outline" className="h-12 w-full" onClick={() => void start()}>
          <RefreshCw className="size-4" />
          {bi("إعادة المحاولة", "Retry")}
        </Button>
        <p className="text-xs text-muted-foreground">
          {bi(
            "لو فتحت الإعدادات: التطبيقات ← AHO Driver ← الأذونات ← الكاميرا ← سماح.",
            "In settings: Apps ← AHO Driver ← Permissions ← Camera ← Allow.",
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-3xl border border-border bg-muted">
        <video
          ref={videoRef}
          playsInline
          muted
          className="size-full scale-x-[-1] object-cover"
          aria-label={bi("كاميرا التحقق", "Verification camera")}
        />
        <div className="pointer-events-none absolute inset-6 rounded-[50%] border-2 border-dashed border-primary/70" />
        {counting !== null ? (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 text-6xl font-extrabold text-primary">
            {counting}
          </div>
        ) : null}
        {busy ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/70 text-sm font-semibold">
            <ShieldCheck className="size-8 animate-pulse text-primary" />
            {bi("جارٍ التحقق من الصورة…", "Verifying your selfie…")}
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="space-y-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <div className="flex items-start gap-2">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <span className="flex-1">{error}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => void start()}>
              <RefreshCw className="size-4" />
              {bi("إعادة المحاولة", "Retry")}
            </Button>
            {blocked ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.open(window.location.href, "_blank", "noopener")}
              >
                {bi("افتح في نافذة جديدة", "Open in a new window")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}


      <div className="flex items-center justify-center gap-1.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 w-10 rounded-full",
              i <= stepIndex ? "bg-primary" : "bg-muted",
            )}
          />
        ))}
      </div>

      <div
        className={cn(
          "rounded-2xl border border-border bg-card p-4 text-center text-sm",
          challenge && "border-primary/50 bg-primary/5",
        )}
      >
        <p className="font-bold">{bi(stepLabelAr, stepLabelEn)}</p>
        {challenge ? <p className="mt-1 text-sm font-semibold text-primary">{bi("لف رأسك حوالي 20–30 درجة، واثبت لحد انتهاء العد؛ خلي وجهك ظاهر.", "Turn about 20–30 degrees and hold until the countdown ends; keep your face visible.")}</p> : null}
        <p className="mt-1 text-xs text-muted-foreground">
          {bi(
            "من غير نضارة شمس أو كمامة، في مكان مضاء، ولازم تصوير مباشر — الصور من المعرض مرفوضة.",
            "No sunglasses or mask, good lighting, live capture only — gallery photos are rejected.",
          )}
        </p>
      </div>

      <Button
        className="h-12 w-full"
        disabled={!ready || busy || counting !== null}
        onClick={() => captureStep()}
      >
        <Camera className="size-4" />
        {challenge
          ? bi("التقاط صورة الحركة", "Capture pose frame")
          : bi("التقاط الصورة الأولى", "Capture first frame")}
      </Button>
    </div>
  );

}
