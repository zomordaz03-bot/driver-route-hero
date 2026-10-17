import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Camera, Clock, FileCheck2, LifeBuoy, ScanFace, Upload } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/common/section";
import { useI18n } from "@/i18n/i18n-provider";
import { isDemoMode } from "@/features/demo/demo-account";
import { useBi } from "@/i18n/bilingual";
import { useSession } from "@/features/session/session-context";
import { cn } from "@/lib/utils";
import { listDocuments, REQUIRED_DOCUMENTS, uploadDocument } from "@/data/api/rider-api";
import { toAppError } from "@/data/api/client";
import { takePendingDocuments } from "@/features/verification/pending-documents";
import type { RiderDocument, RiderDocumentType } from "@/data/types";

export const Route = createFileRoute("/_authenticated/verification")({
  head: () => ({
    meta: [
      { title: "توثيق الحساب — مندوب أهو" },
      { name: "description", content: "تابع حالة مراجعة مستنداتك وجاهزية حسابك لاستقبال الطلبات." },
      { property: "og:title", content: "توثيق الحساب — مندوب أهو" },
      { property: "og:description", content: "حالة المستندات ومراجعة فريق العمليات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VerificationPage,
});

const DOC_LABELS: Record<RiderDocumentType, [string, string]> = {
  national_id_front: ["البطاقة الشخصية — الوجه", "National ID — front"],
  national_id_back: ["البطاقة الشخصية — الظهر", "National ID — back"],
  driving_license: ["رخصة القيادة", "Driving licence"],
  vehicle_license: ["رخصة المركبة", "Vehicle licence"],
  drug_test: ["تحليل المخدرات", "Drug test"],
  criminal_record: ["الفيش الجنائي", "Criminal record"],
  selfie: ["صورة شخصية", "Selfie"],
};

const STATUS_STYLE: Record<RiderDocument["status"], string> = {
  approved: "bg-success/15 text-success",
  pending: "bg-warning/20 text-warning",
  rejected: "bg-destructive/15 text-destructive",
  missing: "bg-muted text-muted-foreground",
};

function VerificationPage() {
  const { t } = useI18n();
  const bi = useBi();
  const { driver } = useSession();
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<RiderDocumentType | null>(null);

  // The demo account has no backend session — keep the local snapshot instead.
  const demo = isDemoMode();
  const documents = useQuery({
    queryKey: ["rider", "documents"],
    queryFn: listDocuments,
    staleTime: 30_000,
    enabled: !demo,
  });

  const upload = useMutation({
    mutationFn: ({ type, file }: { type: RiderDocumentType; file: File }) =>
      uploadDocument(type, file),
    onSuccess: () => {
      toast.success(bi("تم رفع المستند وهو الآن قيد المراجعة", "Uploaded — now under review"));
      void qc.invalidateQueries({ queryKey: ["rider", "documents"] });
    },
    onError: (error) => toast.error(toAppError(error).message),
  });

  // Documents picked during registration are uploaded once a session exists.
  useEffect(() => {
    if (demo) return;
    const queued = takePendingDocuments();
    if (queued.length === 0) return;
    void (async () => {
      for (const item of queued) {
        // السيلفي ليه مسار تحقق حي مخصص، وممنوع يترفع كمستند عادي.
        if (item.type === "selfie") continue;
        try {
          await uploadDocument(item.type, item.file);
        } catch (error) {
          toast.error(toAppError(error).message);
        }
      }
      toast.success(bi("تم رفع مستنداتك للمراجعة", "Your documents were uploaded for review"));
      void qc.invalidateQueries({ queryKey: ["rider", "documents"] });
    })();
  }, [demo, qc, bi]);

  const serverDocs = documents.data;
  const items: RiderDocument[] =
    serverDocs && serverDocs.length > 0
      ? serverDocs
      : REQUIRED_DOCUMENTS.map((type) => ({
          type,
          status: driver?.documentsVerified ? "approved" : "missing",
        }));

  const approvedCount = items.filter((d) => d.status === "approved").length;
  const verified = driver?.documentsVerified ?? items.every((d) => d.status === "approved");

  const statusLabel = (status: RiderDocument["status"]) =>
    status === "approved"
      ? t("verify.statusApproved")
      : status === "rejected"
        ? bi("مرفوض", "Rejected")
        : status === "missing"
          ? bi("مطلوب", "Required")
          : t("verify.statusPending");

  return (
    <AppShell title={t("verify.title")} showBack>
      <Surface
        className={cn(
          "animate-fade-up text-center",
          verified ? "border-success/40 bg-success/10" : "border-warning/40 bg-warning/10",
        )}
      >
        <div
          className={cn(
            "mx-auto flex size-16 items-center justify-center rounded-2xl",
            verified ? "bg-success/20 text-success" : "bg-warning/20 text-warning",
          )}
        >
          {verified ? <BadgeCheck className="size-8" /> : <Clock className="size-8" />}
        </div>
        <p className="mt-3 text-lg font-extrabold">
          {verified ? t("verify.approved") : t("verify.pending")}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {verified ? t("verify.approvedDesc") : t("verify.pendingDesc")}
        </p>
      </Surface>

      <Surface className="mt-4">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span>{bi("اكتمال الملف", "Profile completion")}</span>
          <span dir="ltr">
            {approvedCount}/{items.length}
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${Math.round((approvedCount / Math.max(items.length, 1)) * 100)}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {bi(
            "بعد رفع كل المستندات يراجعها فريق العمليات ويفعّل حسابك.",
            "Once every document is uploaded, operations reviews them and activates your account.",
          )}
        </p>
      </Surface>

      <p className="mt-6 text-sm text-muted-foreground">{t("verify.desc")}</p>

      <ul className="mt-3 space-y-2">
        {items.map((doc) => {
          const [ar, en] = DOC_LABELS[doc.type] ?? [doc.type, doc.type];
          const locked = doc.status === "approved" || doc.status === "pending";
          return (
            <li
              key={doc.type}
              className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5"
            >
              <span
                className={cn(
                  "flex size-10 items-center justify-center rounded-xl",
                  STATUS_STYLE[doc.status],
                )}
              >
                {doc.type === "selfie" ? (
                  <ScanFace className="size-5" />
                ) : (
                  <FileCheck2 className="size-5" />
                )}
              </span>
              <span className="flex-1">
                <span className="block text-sm font-semibold">{bi(doc.labelAr ?? ar, en)}</span>
                {doc.rejectionReason ? (
                  <span className="block text-xs text-destructive">{doc.rejectionReason}</span>
                ) : null}
                {doc.type === "selfie" && !locked ? (
                  <span className="block text-xs text-muted-foreground">
                    {bi("تصوير حي مع تحقق تلقائي", "Live capture with automatic checks")}
                  </span>
                ) : null}
              </span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-semibold",
                  STATUS_STYLE[doc.status],
                )}
              >
                {statusLabel(doc.status)}
              </span>
              {doc.status === "approved" ? null : doc.type === "selfie" ? (
                <Button
                  size="icon"
                  variant="ghost"
                  asChild
                  aria-label={bi("التقاط صورة شخصية", "Capture selfie")}
                >
                  <Link to="/verification/selfie">
                    <Camera className="size-4" />
                  </Link>
                </Button>
              ) : (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={bi("رفع المستند", "Upload document")}
                  disabled={upload.isPending}
                  onClick={() => {
                    setTarget(doc.type);
                    fileInput.current?.click();
                  }}
                >
                  <Upload className="size-4" />
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file && target) upload.mutate({ type: target, file });
        }}
      />

      <Button asChild variant="outline" className="mt-6 h-12 w-full">
        <Link to="/support">
          <LifeBuoy className="size-4" />
          {t("verify.contact")}
        </Link>
      </Button>
    </AppShell>
  );
}
