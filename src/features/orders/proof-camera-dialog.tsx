import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Check, Image as ImageIcon, Loader2, RefreshCw, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/i18n-provider";
import { openAppSettings } from "@/lib/app-settings";
import type { ProofKind } from "./proof-photo";

type Phase = "idle" | "starting" | "live" | "review" | "denied" | "error";

/**
 * Rear-camera capture used as proof of handover (store pickup / customer
 * delivery). Falls back to the device gallery when the camera is unavailable
 * and guides the driver to the app settings when the permission is blocked.
 */
export function ProofCameraDialog({
  open,
  onOpenChange,
  kind,
  pending = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: ProofKind;
  pending?: boolean;
  onConfirm: (blob: Blob) => void;
}) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [errorText, setErrorText] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const blobRef = useRef<Blob | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(async () => {
    setPhase("starting");
    setErrorText("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("", "NotFoundError");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setPhase("live");
    } catch (err) {
      const name = (err as DOMException)?.name ?? "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setPhase("denied");
        return;
      }
      setErrorText(
        name === "NotReadableError" ? t("proof.cameraBusy") : t("proof.cameraUnavailable"),
      );
      setPhase("error");
    }
  }, [t]);

  useEffect(() => {
    if (open) void start();
    return () => {
      stop();
      blobRef.current = null;
      setPreview(null);
      setPhase("idle");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const scale = Math.min(1, 1280 / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        blobRef.current = blob;
        setPreview(canvas.toDataURL("image/jpeg", 0.8));
        stop();
        setPhase("review");
      },
      "image/jpeg",
      0.8,
    );
  };

  const useFile = (file: File | undefined) => {
    if (!file) return;
    blobRef.current = file;
    const reader = new FileReader();
    reader.onload = () => {
      setPreview(String(reader.result));
      stop();
      setPhase("review");
    };
    reader.readAsDataURL(file);
  };

  const title = kind === "pickup" ? t("proof.pickupTitle") : t("proof.deliveryTitle");
  const description = kind === "pickup" ? t("proof.pickupBody") : t("proof.deliveryBody");

  return (
    <Dialog open={open} onOpenChange={(next) => (!pending ? onOpenChange(next) : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="overflow-hidden rounded-2xl border border-border bg-muted">
          {phase === "review" && preview ? (
            <img src={preview} alt={title} className="aspect-[3/4] w-full object-cover" />
          ) : phase === "denied" ? (
            <div className="flex aspect-[3/4] flex-col items-center justify-center gap-3 p-6 text-center">
              <CameraOff className="size-10 text-destructive" />
              <p className="text-sm font-bold text-destructive">{t("proof.deniedTitle")}</p>
              <p className="text-xs text-muted-foreground">{t("proof.deniedBody")}</p>
            </div>
          ) : phase === "error" ? (
            <div className="flex aspect-[3/4] flex-col items-center justify-center gap-3 p-6 text-center">
              <CameraOff className="size-10 text-muted-foreground" />
              <p className="text-sm font-semibold">{errorText}</p>
            </div>
          ) : (
            <div className="relative">
              <video
                ref={videoRef}
                playsInline
                muted
                className="aspect-[3/4] w-full bg-black object-cover"
              />
              {phase !== "live" ? (
                <div className="absolute inset-0 flex items-center justify-center">
                  <Loader2 className="size-6 animate-spin text-primary-foreground" />
                </div>
              ) : null}
            </div>
          )}
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(event) => {
            useFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />

        <div className="space-y-2">
          {phase === "live" ? (
            <Button className="h-12 w-full text-base" onClick={capture}>
              <Camera className="size-5" />
              {t("proof.capture")}
            </Button>
          ) : null}

          {phase === "review" ? (
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                className="h-11"
                disabled={pending}
                onClick={() => {
                  blobRef.current = null;
                  setPreview(null);
                  void start();
                }}
              >
                <RefreshCw className="size-4" />
                {t("proof.retake")}
              </Button>
              <Button
                className="h-11"
                disabled={pending}
                onClick={() => blobRef.current && onConfirm(blobRef.current)}
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Check className="size-4" />
                )}
                {t("proof.confirm")}
              </Button>
            </div>
          ) : null}

          {phase === "denied" ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-11" onClick={() => void openAppSettings()}>
                {t("proof.openSettings")}
              </Button>
              <Button className="h-11" onClick={() => void start()}>
                <RefreshCw className="size-4" />
                {t("common.retry")}
              </Button>
            </div>
          ) : null}

          {phase !== "review" ? (
            <Button
              variant="ghost"
              className="h-10 w-full"
              onClick={() => fileRef.current?.click()}
            >
              <ImageIcon className="size-4" />
              {t("proof.fromGallery")}
            </Button>
          ) : null}

          <Button
            variant="ghost"
            className="h-10 w-full text-muted-foreground"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            <X className="size-4" />
            {t("common.cancel")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
