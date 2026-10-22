import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Clock } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/common/section";
import { useBi } from "@/i18n/bilingual";
import { SelfieCamera } from "@/features/verification/selfie-camera";
import { manualSelfieSubmission, type SelfiePhoto } from "@/features/verification/manual-selfie";
import { setPendingDocument, setPendingSelfie } from "@/features/verification/pending-documents";
import { uploadPendingDocuments } from "@/features/verification/upload-pending-documents";
import { toAppError } from "@/data/api/client";
import { isDemoMode } from "@/features/demo/demo-account";

export const Route = createFileRoute("/_authenticated/verification_/selfie")({
  ssr: false,
  head: () => ({ meta: [
    { title: "الصورة الشخصية للمراجعة — مندوب أهو" },
    { name: "description", content: "أرسل صورة شخصية واحدة لمراجعة الأدمن مع مستندات حساب المندوب." },
    { property: "og:title", content: "الصورة الشخصية للمراجعة — مندوب أهو" },
    { property: "og:description", content: "صورة واحدة ومراجعة يدوية قبل تفعيل الحساب." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: SelfieVerificationPage,
});

function SelfieVerificationPage() {
  const bi = useBi();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const lock = useRef(false);
  const lastPhoto = useRef<SelfiePhoto | null>(null);
  const handleCapture = async (photo: SelfiePhoto) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailure(null);
    if (lastPhoto.current !== photo) {
      setPendingSelfie(manualSelfieSubmission(photo));
      setPendingDocument("selfie", new File([photo.blob], "selfie.jpg", { type: photo.blob.type }));
      lastPhoto.current = photo;
    }
    try {
      if (isDemoMode()) throw new Error(bi("حفظ الصورة على الخادم يحتاج تسجيل دخول بحساب حقيقي.", "Saving a photo requires a real account."));
      const result = await uploadPendingDocuments();
      if (result.failed > 0) throw new Error(bi("لم يكتمل رفع الصورة أو المستندات. محفوظة لإعادة المحاولة؛ إذا استمر الفشل يلزم تفعيل استقبال الصورة الواحدة على الخادم.", "Upload incomplete. The photo is kept for retry; the server must support single-photo submissions."));
      await qc.invalidateQueries({ queryKey: ["rider", "documents"] });
      setDone(true);
      toast.success(bi("تم رفع الصورة لمراجعة الأدمن", "Photo uploaded for admin review"));
    } catch (error) { setFailure(toAppError(error).message); }
    finally { setBusy(false); lock.current = false; }
  };
  return (
    <AppShell title={bi("الصورة الشخصية", "Personal photo")} showBack>
      {done ? <>
        <Surface className="border-warning/40 bg-warning/10 text-center">
          <Clock className="mx-auto size-10 text-warning" />
          <p className="mt-3 text-lg font-bold">{bi("الصورة قيد مراجعة الأدمن", "Photo pending admin review")}</p>
          <p className="mt-2 text-sm text-muted-foreground">{bi("تفعيل الحساب يتم بعد مراجعة الصورة والمستندات وموافقة الأدمن.", "Activation follows admin review and approval of your photo and documents.")}</p>
        </Surface>
        <Button className="mt-4 h-12 w-full" onClick={() => void navigate({ to: "/verification" })}>{bi("متابعة المستندات", "View documents")}</Button>
      </> : <>
        <p className="mb-4 text-sm text-muted-foreground">{bi("صورة واحدة بدون لف الوجه أو تحقق تلقائي. القرار النهائي للأدمن.", "One photo without head turns or automated verification. The admin makes the final decision.")}</p>
        <SelfieCamera busy={busy} onCaptured={(photo) => void handleCapture(photo)} />
        {failure ? <p role="alert" className="mt-3 text-sm text-destructive">{failure}</p> : null}
      </>}
    </AppShell>
  );
}
