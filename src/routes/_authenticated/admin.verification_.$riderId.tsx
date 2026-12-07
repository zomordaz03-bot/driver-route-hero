import { localizeText } from "@/i18n/localize-text";
import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, FileText, History, ScanFace, ShieldAlert, XCircle } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Surface } from "@/components/common/section";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useBi } from "@/i18n/bilingual";
import { cn } from "@/lib/utils";
import { toAppError } from "@/data/api/client";
import {
  decideDocument,
  decideRiderAccount,
  getRiderVerification,
} from "@/data/api/admin-api";
import { STATUS_STYLE } from "./admin.verification";
import type { RiderDocumentType } from "@/data/types";

export const Route = createFileRoute("/_authenticated/admin/verification_/$riderId")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "ملف توثيق المندوب — لوحة العمليات" },
      { name: "description", content: "راجع السيلفي والمستندات وسجل القرارات قبل تفعيل المندوب." },
      { property: "og:title", content: "ملف توثيق المندوب — لوحة العمليات" },
      { property: "og:description", content: "مراجعة السيلفي والمستندات وسجل قرارات التوثيق." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminRiderVerification,
});

const DOC_AR: Record<RiderDocumentType, string> = {
  national_id_front: "البطاقة الشخصية — الوجه",
  national_id_back: "البطاقة الشخصية — الظهر",
  driving_license: "رخصة القيادة",
  vehicle_license: "رخصة المركبة",
  drug_test: "تحليل المخدرات",
  criminal_record: "الفيش الجنائي",
  selfie: "الصورة الشخصية",
};

type Tab = "selfie" | "documents" | "log";

function AdminRiderVerification() {
  const { display } = useLocalizedText();
  const bi = useBi();
  const { riderId } = Route.useParams();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("selfie");
  const [reason, setReason] = useState("");

  const detail = useQuery({
    queryKey: ["admin", "verification", riderId],
    queryFn: () => getRiderVerification(riderId),
    staleTime: 15_000,
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["admin", "verification", riderId] });
    void qc.invalidateQueries({ queryKey: ["admin", "verifications"] });
  };

  const docDecision = useMutation({
    mutationFn: (input: { type: RiderDocumentType; decision: "approve" | "reject" }) =>
      decideDocument({ riderId, ...input, reason: reason.trim() || undefined }),
    onSuccess: () => {
      toast.success(bi("تم حفظ القرار وإشعار المندوب", "Decision saved, rider notified"));
      setReason("");
      invalidate();
    },
    onError: (error) => toast.error(localizeText(toAppError(error).message)),
  });

  const accountDecision = useMutation({
    mutationFn: (decision: "approve" | "reject") =>
      decideRiderAccount({ riderId, decision, reason: reason.trim() || undefined }),
    onSuccess: () => {
      toast.success(bi("تم تحديث حالة الحساب", "Account status updated"));
      setReason("");
      invalidate();
    },
    onError: (error) => toast.error(localizeText(toAppError(error).message)),
  });

  const data = detail.data;

  if (detail.isLoading) {
    return (
      <AppShell title={bi("ملف التوثيق", "Verification file")} showBack>
        <Surface className="text-center text-sm text-muted-foreground">
          {bi("جارٍ التحميل…", "Loading…")}
        </Surface>
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell title={bi("ملف التوثيق", "Verification file")} showBack>
        <Surface className="border-warning/40 bg-warning/10 text-sm">
          {bi(
            "بيانات المراجعة غير متاحة من الباك اند لهذا المندوب.",
            "Review data is not available from the backend for this rider.",
          )}
        </Surface>
        <Button asChild variant="outline" className="mt-4 h-11 w-full">
          <Link to="/admin/verification">{bi("رجوع للقائمة", "Back to list")}</Link>
        </Button>
      </AppShell>
    );
  }

  const rejectionRequiresReason = reason.trim().length < 4;

  return (
    <AppShell title={data.rider.fullName} showBack>
      <Surface className="animate-fade-up">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-base font-extrabold">{display(data.rider.fullName)}</p>
            <p className="text-xs text-muted-foreground" dir="ltr">
              {display(data.rider.phone)} · {display(data.rider.city)}
            </p>
          </div>
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-bold",
              STATUS_STYLE[data.rider.status],
            )}
          >
            {data.rider.status === "approved"
              ? bi("مقبول", "Approved")
              : data.rider.status === "rejected"
                ? bi("مرفوض", "Rejected")
                : data.rider.status === "pending"
                  ? bi("قيد المراجعة", "In review")
                  : bi("غير موثق", "Unverified")}
          </span>
        </div>
      </Surface>

      <div className="mt-4 flex gap-2">
        {(
          [
            ["selfie", "السيلفي", "Selfie", ScanFace],
            ["documents", "الوثائق", "Documents", FileText],
            ["log", "سجل القرارات", "Decision log", History],
          ] as const
        ).map(([id, ar, en, Icon]) => (
          <Button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "h-auto min-w-0 flex-1 flex-wrap gap-1.5 rounded-lg border px-2 py-2.5 text-xs font-semibold",
              tab === id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground",
            )}
          >
            <Icon className="size-4" />
            {bi(ar, en)}
          </Button>
        ))}
      </div>

      {tab === "selfie" ? (
        <Surface className="mt-4">
          {data.selfieUrl ? (
            <img
              src={data.selfieUrl}
              alt={bi("الصورة الشخصية للمندوب", "Rider personal photo")}
              loading="lazy"
              className="mx-auto max-h-96 w-full rounded-lg object-contain"
            />
          ) : (
            <p className="text-center text-sm text-muted-foreground">
              {bi("لم يرفع المندوب سيلفي بعد.", "No selfie submitted yet.")}
            </p>
          )}

          <div className="mt-4 space-y-2">
            <p className="text-sm font-bold">{bi("مراجعة الصورة الشخصية", "Personal photo review")}</p>
            <p className="text-xs text-muted-foreground">{bi("الصورة لا تعني توثيق الهوية تلقائيًا. راجعها مع مستندات المندوب ثم سجّل قرارك.", "A photo is not automatic identity approval. Review it with the rider documents before recording a decision.")}</p>
            {data.liveness.length > 0 ? (
              <details>
                <summary className="cursor-pointer text-xs text-muted-foreground">{bi("سجل التحقق السابق", "Previous verification history")}</summary>
                {
              data.liveness.map((entry) => (
                <div
                  key={`${entry.sessionId}-${entry.at}`}
                  className="rounded-2xl border border-border p-3 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span className={entry.ok ? "text-success" : "text-destructive"}>
                      {entry.ok ? bi("ناجحة", "Passed") : bi("مرفوضة", "Rejected")} ·{" "}
                      {Math.round(entry.confidence * 100)}%
                    </span>
                    <span dir="ltr" className="text-muted-foreground">
                      {entry.at.slice(0, 16).replace("T", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-muted-foreground" dir="ltr">
                    {display(entry.reason)}
                    {entry.flags.length > 0 ? ` · ${entry.flags.join(", ")}` : ""}
                  </p>
                </div>
              ))
                }
              </details>
            ) : null}
          </div>

          {data.selfieUrl ? (
            <DecisionActions
              disabled={docDecision.isPending}
              rejectDisabled={rejectionRequiresReason}
              onApprove={() => docDecision.mutate({ type: "selfie", decision: "approve" })}
              onReject={() => docDecision.mutate({ type: "selfie", decision: "reject" })}
            />
          ) : null}
        </Surface>
      ) : null}

      {tab === "documents" ? (
        <ul className="mt-4 space-y-2">
          {data.documents.map((doc) => (
            <li key={doc.type} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{DOC_AR[doc.type] ?? doc.type}</span>
                <span className="text-xs text-muted-foreground">{display(doc.status)}</span>
              </div>
              {doc.url ? (
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 block text-xs font-semibold text-primary underline"
                >
                  {bi("فتح المستند", "Open document")}
                </a>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  {bi("لم يتم الرفع", "Not uploaded")}
                </p>
              )}
              {doc.rejectionReason ? (
                <p className="mt-1 text-xs text-destructive">{display(doc.rejectionReason)}</p>
              ) : null}
              {doc.url ? (
                <DecisionActions
                  disabled={docDecision.isPending}
                  rejectDisabled={rejectionRequiresReason}
                  onApprove={() => docDecision.mutate({ type: doc.type, decision: "approve" })}
                  onReject={() => docDecision.mutate({ type: doc.type, decision: "reject" })}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {tab === "log" ? (
        <Surface className="mt-4">
          {data.decisions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {bi("لا توجد قرارات مسجّلة بعد.", "No decisions recorded yet.")}
            </p>
          ) : (
            <ol className="space-y-3">
              {data.decisions.map((entry) => (
                <li key={entry.id} className="border-s-2 border-primary/40 ps-3">
                  <p className="text-sm font-semibold">
                    {display(entry.action)} · {DOC_AR[entry.target as RiderDocumentType] ?? entry.target}
                  </p>
                  <p className="text-xs text-muted-foreground" dir="ltr">
                    {entry.at.slice(0, 16).replace("T", " ")} · {display(entry.actor)}
                  </p>
                  {entry.reason ? <p className="text-xs text-destructive">{display(entry.reason)}</p> : null}
                </li>
              ))}
            </ol>
          )}
        </Surface>
      ) : null}

      <Surface className="mt-4">
        <p className="text-sm font-bold">{bi("سبب القرار (للرفض)", "Decision reason (rejection)")}</p>
        <Textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          className="mt-2"
          placeholder={bi("مثال: صورة البطاقة غير واضحة", "e.g. ID photo is not readable")}
        />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            className="h-11"
            disabled={accountDecision.isPending}
            onClick={() => accountDecision.mutate("approve")}
          >
            <BadgeCheck className="size-4" />
            {bi("تفعيل الحساب", "Activate account")}
          </Button>
          <Button
            variant="destructive"
            className="h-11"
            disabled={accountDecision.isPending || rejectionRequiresReason}
            onClick={() => accountDecision.mutate("reject")}
          >
            <ShieldAlert className="size-4" />
            {bi("رفض الحساب", "Reject account")}
          </Button>
        </div>
      </Surface>
    </AppShell>
  );
}

function DecisionActions({
  disabled,
  rejectDisabled,
  onApprove,
  onReject,
}: {
  disabled: boolean;
  rejectDisabled: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  const bi = useBi();
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      <Button size="sm" className="h-10" disabled={disabled} onClick={onApprove}>
        <BadgeCheck className="size-4" />
        {bi("قبول", "Approve")}
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="h-10"
        disabled={disabled || rejectDisabled}
        onClick={onReject}
      >
        <XCircle className="size-4" />
        {bi("رفض", "Reject")}
      </Button>
    </div>
  );
}
