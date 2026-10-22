import { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBi } from "@/i18n/bilingual";
import { SelfieCamera } from "./selfie-camera";
import { manualSelfieSubmission, type SelfiePhoto } from "./manual-selfie";
import { setPendingSelfie } from "./pending-documents";

export function SelfieCaptureDialog({ open, onOpenChange, onVerified }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerified: (blob: Blob) => void;
}) {
  const bi = useBi();
  const [done, setDone] = useState(false);
  useEffect(() => { if (open) setDone(false); }, [open]);
  const save = (photo: SelfiePhoto) => {
    setPendingSelfie(manualSelfieSubmission(photo));
    onVerified(photo.blob);
    setDone(true);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{bi("الصورة الشخصية", "Personal photo")}</DialogTitle>
          <DialogDescription>{bi("صورة واحدة فقط، بدون لف الوجه. يراجع الأدمن الصورة والمستندات قبل تفعيل الحساب.", "One photo, no head turns. An admin reviews your photo and documents before activation.")}</DialogDescription>
        </DialogHeader>
        {done ? (
          <div className="py-4 text-center">
            <Camera className="mx-auto size-10 text-primary" />
            <p className="mt-3 font-bold">{bi("تم حفظ الصورة للتسجيل", "Photo saved for registration")}</p>
            <p className="mt-2 text-sm text-muted-foreground">{bi("ستُرفع بعد إنشاء حسابك وتظل قيد مراجعة الأدمن.", "It uploads after registration and stays pending admin review.")}</p>
            <Button type="button" className="mt-4 h-11 w-full" onClick={() => onOpenChange(false)}>{bi("متابعة التسجيل", "Continue registration")}</Button>
          </div>
        ) : <SelfieCamera busy={false} onCaptured={save} />}
      </DialogContent>
    </Dialog>
  );
}
