import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Check, Loader2, RefreshCw, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/i18n-provider";
import { openAppSettings } from "@/lib/app-settings";
import { freshCapturePosition, validLiveCapture, type LiveProofCapture } from "./live-proof-capture";
import type { ProofKind } from "./proof-photo";

type Phase = "idle" | "starting" | "live" | "review" | "denied" | "error";

/** Live rear camera only; failures never fall back to a file or gallery picker. */
export function ProofCameraDialog({ open, onOpenChange, kind, pending = false, onConfirm }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: ProofKind;
  pending?: boolean;
  onConfirm: (blob: Blob, capture: LiveProofCapture) => void;
}) {
  const { t, locale } = useI18n();
  const ar = locale === "ar";
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [capturing, setCapturing] = useState(false);
  const [errorText, setErrorText] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<LiveProofCapture | null>(null);
  const blobRef = useRef<Blob | null>(null);

  const stop = useCallback(() => {
    generation.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(async () => {
    stop();
    const ticket = generation.current;
    setPhase("starting");
    setErrorText("");
    setPreview(null);
    setMetadata(null);
    blobRef.current = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("", "NotFoundError");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false,
      });
      if (ticket !== generation.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      setPhase("live");
    } catch (err) {
      if (ticket !== generation.current) return;
      const name = err instanceof DOMException ? err.name : "";
      setPhase(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "error");
      setErrorText(name === "NotReadableError" ? t("proof.cameraBusy") : t("proof.cameraUnavailable"));
    }
  }, [stop, t]);

  useEffect(() => {
    if (open) void start();
    return () => { stop(); blobRef.current = null; setPreview(null); setMetadata(null); setPhase("idle"); };
  }, [open, start, stop]);

  useEffect(() => {
    if (phase === "live" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => { setErrorText(t("proof.cameraUnavailable")); setPhase("error"); stop(); });
    }
  }, [phase, stop, t]);

  const capture = async () => {
    if (capturing || pending) return;
    const ticket = generation.current;
    setCapturing(true);
    setErrorText("");
    try {
      const position = await freshCapturePosition();
      if (ticket !== generation.current) return;
      const video = videoRef.current;
      if (!video?.videoWidth || !streamRef.current?.getVideoTracks().some((track) => track.readyState === "live")) throw new Error("Camera not ready");
      const captureData: LiveProofCapture = {
        capturedAt: new Date().toISOString(), lat: position.coords.latitude, lng: position.coords.longitude,
        accuracy: position.coords.accuracy, captureSource: "live_camera",
      };
      if (!validLiveCapture(captureData)) throw new Error("Invalid GPS");
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1280 / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Camera not ready");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
      if (ticket !== generation.current) return;
      if (!blob) throw new Error("Capture failed");
      blobRef.current = blob;
      setPreview(canvas.toDataURL("image/jpeg", 0.8));
      setMetadata(captureData);
      stop();
      setPhase("review");
    } catch {
      if (ticket === generation.current) setErrorText(ar ? "تعذر توثيق الصورة؛ فعّل الكاميرا والموقع GPS وأعد المحاولة." : "Unable to document photo; enable camera and GPS, then retry.");
    } finally { setCapturing(false); }
  };

  const title = kind === "pickup" ? t("proof.pickupTitle") : t("proof.deliveryTitle");
  return <Dialog open={open} onOpenChange={(next) => { if (!pending && !capturing) onOpenChange(next); }}>
    <DialogContent className="max-w-md">
      <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{kind === "pickup" ? t("proof.pickupBody") : t("proof.deliveryBody")}</DialogDescription></DialogHeader>
      <div className="overflow-hidden rounded-lg border border-border bg-muted">
        {phase === "review" && preview ? <img src={preview} alt={title} className="aspect-[3/4] max-h-[45dvh] w-full object-contain" /> : phase === "denied" || phase === "error" ?
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-6 text-center"><CameraOff className="size-10 text-destructive" /><p className="text-sm font-semibold">{phase === "denied" ? t("proof.deniedTitle") : errorText}</p>{phase === "denied" ? <p className="text-xs text-muted-foreground">{t("proof.deniedBody")}</p> : null}</div> :
          <div className="relative"><video ref={videoRef} playsInline muted className="aspect-[3/4] max-h-[45dvh] w-full bg-muted object-contain" />{phase !== "live" ? <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div> : null}</div>}
      </div>
      {errorText && phase !== "error" ? <p role="alert" className="text-sm text-destructive">{errorText}</p> : null}
      {metadata ? <p className="break-words text-xs text-muted-foreground" dir="ltr">{new Date(metadata.capturedAt).toLocaleString(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB")} · GPS {metadata.lat.toFixed(5)}, {metadata.lng.toFixed(5)} · ±{Math.round(metadata.accuracy)} m</p> : null}
      <div className="space-y-2">
        {phase === "live" && <p className="rounded-xl bg-muted p-3 text-sm leading-6">{t("proof.captureHint")}</p>}
        {phase === "live" ? <Button className="h-12 w-full" disabled={capturing || pending} onClick={() => void capture()}>{capturing ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}{capturing ? (ar ? "جارٍ تثبيت موقع التصوير…" : "Locating capture…") : t("proof.capture")}</Button> : null}
        {phase === "review" ? <div className="grid grid-cols-2 gap-2"><Button variant="outline" disabled={pending} onClick={() => void start()}><RefreshCw className="size-4" />{t("proof.retake")}</Button><Button disabled={pending} onClick={() => { if (blobRef.current && metadata) onConfirm(blobRef.current, metadata); }}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}{t("proof.confirm")}</Button></div> : null}
        {phase === "denied" || phase === "error" ? <div className="grid grid-cols-2 gap-2"><Button variant="outline" onClick={() => void openAppSettings()}>{t("proof.openSettings")}</Button><Button onClick={() => void start()}><RefreshCw className="size-4" />{t("common.retry")}</Button></div> : null}
        <Button variant="ghost" className="w-full" disabled={pending || capturing} onClick={() => onOpenChange(false)}><X className="size-4" />{t("common.cancel")}</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
