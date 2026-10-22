import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, ImagePlus, RefreshCw, Save, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBi } from "@/i18n/bilingual";
import { openAppSettings } from "@/lib/app-settings";
import type { SelfiePhoto } from "./manual-selfie";

export function SelfieCamera({ busy, onCaptured }: {
  busy: boolean;
  onCaptured: (photo: SelfiePhoto) => void;
}) {
  const bi = useBi();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(false);
  const lockedRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<SelfiePhoto | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(async () => {
    stop();
    setReady(false);
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(bi("الكاميرا غير متاحة، يمكنك اختيار صورة شخصية.", "Camera unavailable; you can choose a personal photo."));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 960 } }, audio: false });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        void video.play().catch(() => undefined);
      }
      setReady(true);
    } catch {
      setError(bi("تعذر فتح الكاميرا. اسمح باستخدامها أو اختر صورة شخصية.", "Could not open the camera. Allow access or choose a personal photo."));
    }
  }, [bi, stop]);

  useEffect(() => {
    mountedRef.current = true;
    void start();
    return () => { mountedRef.current = false; stop(); };
    // Camera lifetime belongs to this mounted capture, not changing translated callbacks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const capture = async () => {
    if (lockedRef.current || busy) return;
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    lockedRef.current = true;
    try {
      const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("capture");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!blob) throw new Error("capture");
      if (!mountedRef.current) return;
      setError(null);
      setPhoto({ blob, dataUrl: canvas.toDataURL("image/jpeg", 0.9) });
      stop();
      setReady(false);
    } catch {
      setError(bi("تعذر التقاط الصورة، حاول مرة أخرى.", "Could not capture the photo; retry."));
    } finally { lockedRef.current = false; }
  };

  const choosePhoto = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (!mountedRef.current || typeof reader.result !== "string") return;
      setPhoto({ blob: file, dataUrl: reader.result });
      setError(null);
      stop();
      setReady(false);
    };
    reader.onerror = () => setError(bi("تعذر قراءة الصورة، اخترها مرة أخرى.", "Could not read the photo; choose it again."));
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-w-0 space-y-3">
      <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-xl border border-border bg-muted">
        <video ref={videoRef} playsInline muted className={photo ? "hidden" : "size-full scale-x-[-1] object-contain"} aria-label={bi("كاميرا الصورة الشخصية", "Personal photo camera")} />
        {photo ? <img src={photo.dataUrl} alt={bi("الصورة المختارة للمراجعة", "Photo selected for review")} className="size-full object-contain" /> : null}
        {!photo && error ? <CameraOff className="absolute start-1/2 top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 text-muted-foreground" /> : null}
      </div>
      {error ? (
        <div role="alert" className="space-y-2 text-sm text-destructive">
          <p>{error}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void start()}><RefreshCw className="size-4" />{bi("إعادة المحاولة", "Retry")}</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => void openAppSettings()}><Settings className="size-4" />{bi("إعدادات الكاميرا", "Camera settings")}</Button>
          </div>
        </div>
      ) : null}
      {photo ? (
        <>
          <Button type="button" className="h-12 w-full" disabled={busy} onClick={() => onCaptured(photo)}><Save className="size-4" />{busy ? bi("جارٍ حفظ الصورة…", "Saving photo…") : bi("حفظ الصورة", "Save photo")}</Button>
          <Button type="button" variant="outline" className="h-11 w-full" disabled={busy} onClick={() => { setPhoto(null); void start(); }}><RefreshCw className="size-4" />{bi("إعادة التصوير", "Retake photo")}</Button>
        </>
      ) : (
        <Button type="button" className="h-12 w-full" disabled={!ready || busy} onClick={() => void capture()}><Camera className="size-4" />{bi("التقاط صورة واحدة", "Take one photo")}</Button>
      )}
      <Button type="button" variant="outline" className="h-11 w-full" disabled={busy} onClick={() => fileRef.current?.click()}><ImagePlus className="size-4" />{bi("اختيار صورة شخصية", "Choose personal photo")}</Button>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) choosePhoto(file); }} />
    </div>
  );
}