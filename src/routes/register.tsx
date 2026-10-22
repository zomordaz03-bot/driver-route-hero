import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AuthShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ahoDataSource } from "@/data/api/aho-data-source";
import { Camera, Check, FileUp, FolderLock, Settings } from "lucide-react";
import { setPendingDocument } from "@/features/verification/pending-documents";
import { SelfieCaptureDialog } from "@/features/verification/selfie-capture-dialog";
import { DOCUMENT_ACCEPT, pickDocumentFromDevice } from "@/features/verification/pick-document";
import { openAppSettings } from "@/lib/app-settings";
import type { RiderDocumentType } from "@/data/types";
import { toAppError } from "@/data/api/client";
import { useSession } from "@/features/session/session-context";
import { useI18n } from "@/i18n/i18n-provider";
import { EGYPT_GOVERNORATES, areasForGovernorate } from "@/data/egypt-governorates";
import { fetchHubs, getRemoteHubs, zoneLookup, type RemoteHub } from "@/data/remote-config";
import { uploadPendingDocuments } from "@/features/verification/upload-pending-documents";
import { PLATE_VEHICLES, REGISTRATION_FIELDS, registrationSchema, registrationServerErrors, validationErrors, type RegistrationErrors, type RegistrationField } from "@/features/session/registration-validation";

export const Route = createFileRoute("/register")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "تسجيل مندوب جديد — مندوب أهو" },
      { name: "description", content: "انضم كمندوب توصيل وابدأ استقبال الطلبات في مدينتك." },
      { property: "og:title", content: "تسجيل مندوب جديد — مندوب أهو" },
      { property: "og:description", content: "سجّل بياناتك وابدأ العمل كمندوب توصيل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RegisterPage,
});

const REGISTER_DOCS: { type: RiderDocumentType; label: string }[] = [
  { type: "national_id_front", label: "البطاقة الشخصية — الوجه" },
  { type: "national_id_back", label: "البطاقة الشخصية — الظهر" },
  // TODO: إعادة رخصة القيادة لاحقًا — { type: "driving_license", label: "رخصة القيادة" },
  { type: "drug_test", label: "تحليل المخدرات" },
  { type: "criminal_record", label: "الفيش الجنائي" },
];

// مناطق التشغيل الـ19 مقسمة على 7 هابات إقليمية — المصدر: src/data/dakahlia-zones.ts

// اللوحة مطلوبة للموتوسيكل والسيارة فقط (عقد الباك اند 2026-09-02).

function RegisterPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    password: "",
    nationalId: "",
    city: "",
    center: "",
    vehicle: "دراجة نارية",
    plateNumber: "",
  });

  // مصدر الحقيقة للهابات/المناطق هو الباك اند، والقيم المحلية fallback فقط.
  const [remoteHubs, setRemoteHubs] = useState<RemoteHub[]>(() => getRemoteHubs());
  useEffect(() => {
    let alive = true;
    void fetchHubs()
      .then((hubs) => {
        if (alive && hubs) setRemoteHubs(hubs);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const areaOptions = areasForGovernorate(form.city);


  const selectedZone = form.center && remoteHubs.length > 0 ? zoneLookup(form.center) : null;

  const { signIn } = useSession();
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [submitError, setSubmitError] = useState("");
  const showErrors = (next: RegistrationErrors) => {
    setErrors(next);
    const first = REGISTRATION_FIELDS.find((field) => next[field]);
    if (first) requestAnimationFrame(() => {
      const element = document.getElementById(first);
      element?.focus({ preventScroll: true });
      element?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    });
  };
  const errorProps = (field: RegistrationField) => ({
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
    className: errors[field] ? "border-destructive focus-visible:ring-destructive focus:ring-destructive" : undefined,
    onBlur: () => {
      const parsed = registrationSchema.safeParse(form);
      const message = parsed.success ? undefined : validationErrors(parsed.error)[field];
      setErrors((prev) => ({ ...prev, [field]: message }));
    },
  });
  const fieldHint = (field: RegistrationField) => errors[field] ? (
    <p id={`${field}-error`} className="flex items-start gap-1 text-xs leading-5 text-destructive" role="alert">
      <span aria-hidden="true" className="font-bold">!</span><span>{errors[field]}</span>
    </p>
  ) : null;
  const mutation = useMutation({
    mutationFn: (input: typeof form) =>
      ahoDataSource.auth.register({
        ...input,
        plateNumber: PLATE_VEHICLES.includes(input.vehicle) ? input.plateNumber : "",
      }),
    onSuccess: async (session) => {
      await qc.cancelQueries();
      qc.clear();
      signIn(session);
      const result = await uploadPendingDocuments();
      toast.success("تم إنشاء حسابك وتسجيل دخولك بنجاح");
      if (result.failed > 0) toast.warning("بعض المستندات لم تُرفع، أعد المحاولة من صفحة توثيق الحساب");
      if (result.uploaded > 0) toast.info("المستندات التي رفعتها تحت المراجعة من فريق العمليات");
      navigate({ to: "/home", replace: true });
    },
    onError: (error) => {
      const next = registrationServerErrors(error);
      showErrors(next);
      setSubmitError(Object.keys(next).length ? "راجع البيانات المحددة بالأحمر وعدّلها، وبعدها جرّب التسجيل تاني." : toAppError(error).code === "validation" ? "خدمة التسجيل رفضت الطلب من غير ما تحدد الخانة أو السبب. بياناتك محفوظة هنا؛ جرّب تاني، ولو تكرر الرفض تواصل مع الدعم." : toAppError(error).message);
    },
  });

  const [docs, setDocs] = useState<Partial<Record<RiderDocumentType, string>>>({});
  const [selfieOpen, setSelfieOpen] = useState(false);
  const [selfieDone, setSelfieDone] = useState(false);
  const [filesDenied, setFilesDenied] = useState(false);

  const pickDoc = (type: RiderDocumentType, file: File | null) => {
    setPendingDocument(type, file);
    setDocs((prev) => ({ ...prev, [type]: file?.name }));
  };

  const openDocPicker = async (type: RiderDocumentType) => {
    setFilesDenied(false);
    const result = await pickDocumentFromDevice();
    if (result.status === "picked") {
      pickDoc(type, result.file);
      return;
    }
    if (result.status === "denied") {
      setFilesDenied(true);
      return;
    }
    // File System Access API غير متاحة — fallback لمدخل الملفات الكلاسيكي.
    document.getElementById(`doc-${type}`)?.click();
  };

  const set = (key: keyof typeof form) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setSubmitError("");
  };

  return (
    <AuthShell>
      <h1 className="text-2xl font-extrabold">{t("auth.register")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("auth.registerDesc")}</p>

      <form
        noValidate
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = registrationSchema.safeParse(form);
          if (!parsed.success) {
            showErrors(validationErrors(parsed.error));
            setSubmitError("راجع البيانات المحددة بالأحمر؛ تحت كل خانة هتلاقي التصحيح المطلوب.");
            return;
          }
          setErrors({});
          setSubmitError("");
          mutation.mutate(parsed.data);
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="fullName">{t("auth.fullName")}</Label>
          <Input
            id="fullName"
            {...errorProps("fullName")}
            autoComplete="name"
            maxLength={100}
            value={form.fullName}
            onChange={(e) => set("fullName")(e.target.value)}
            required
          />
          {fieldHint("fullName")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">{t("auth.phone")}</Label>
          <Input
            id="phone"
            {...errorProps("phone")}
            autoComplete="tel"
            maxLength={25}
            dir="ltr"
            inputMode="tel"
            value={form.phone}
            onChange={(e) => set("phone")(e.target.value)}
            required
          />
          {fieldHint("phone")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">{t("auth.password")}</Label>
          <Input
            id="password"
            {...errorProps("password")}
            autoComplete="new-password"
            type="password"
            dir="ltr"
            value={form.password}
            onChange={(e) => set("password")(e.target.value)}
            placeholder="••••••••"
            minLength={4}
            required
          />
          {fieldHint("password")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="nationalId">{t("auth.nationalId")}</Label>
          <Input
            id="nationalId"
            {...errorProps("nationalId")}
            dir="ltr"
            inputMode="numeric"
            maxLength={14}
            pattern="[0-9]{14}"
            title="الرقم القومي 14 رقمًا"
            value={form.nationalId}
            onChange={(e) => set("nationalId")(e.target.value)}
            required
          />
          {fieldHint("nationalId")}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="city">المحافظة</Label>
            <Select dir="rtl" value={form.city} onValueChange={(city) => {
              setForm((prev) => ({ ...prev, city, center: "" }));
              setErrors((prev) => ({ ...prev, city: undefined, center: undefined }));
              setSubmitError("");
            }}>
              <SelectTrigger id="city" aria-label="المحافظة" {...errorProps("city")}>
                <SelectValue placeholder="اختر المحافظة" />
              </SelectTrigger>
              <SelectContent>
                {EGYPT_GOVERNORATES.map((g) => <SelectItem key={g.name} value={g.name}>{g.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {fieldHint("city")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="vehicle">{t("auth.vehicle")}</Label>
            <Select value={form.vehicle} onValueChange={set("vehicle")}>
              <SelectTrigger id="vehicle" {...errorProps("vehicle")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["دراجة نارية", "دراجة", "سيارة", "مشي"].map((v) => (
                  <SelectItem key={v} value={v}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldHint("vehicle")}
          </div>
        </div>
        {PLATE_VEHICLES.includes(form.vehicle) && (
          <div className="space-y-1.5">
            <Label htmlFor="plateNumber">رقم اللوحة</Label>
            <Input
              id="plateNumber"
              {...errorProps("plateNumber")}
              dir="ltr"
              placeholder="مثال: ا ب ج 1234"
              maxLength={20}
              value={form.plateNumber}
              onChange={(e) => set("plateNumber")(e.target.value)}
              required
            />
            {fieldHint("plateNumber")}
            <p className="text-[11px] text-muted-foreground">
              رقم لوحة المركبة زي ما هو في الرخصة — بيظهر في تفاصيل المندوب عند الإدارة.
            </p>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="center">المركز أو المنطقة</Label>
          <Select dir="rtl" value={form.center} onValueChange={set("center")} disabled={!form.city}>
            <SelectTrigger id="center" aria-label="المركز أو المنطقة" {...errorProps("center")}>
              <SelectValue placeholder={form.city ? "اختر المركز أو المنطقة" : "اختر المحافظة أولاً"} />
            </SelectTrigger>
            <SelectContent>
              {areaOptions.map((area) => <SelectItem key={area} value={area}>{area}</SelectItem>)}
            </SelectContent>
          </Select>
          {fieldHint("center")}
          {selectedZone && (
            <p className="text-[11px] text-muted-foreground">
              الهاب: {selectedZone.hubName}
              {selectedZone.zoneCode !== selectedZone.zoneName ? (
                <>
                  {" · كود المنطقة: "}
                  <span dir="ltr">{selectedZone.zoneCode}</span>
                </>
              ) : null}
            </p>
          )}

        </div>


        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-extrabold">المستندات المطلوبة</p>
          <p className="mt-1 text-xs text-muted-foreground">
            ارفع صور واضحة للمستندات. يراجعها فريق العمليات ويفعّل حسابك بعد القبول.
          </p>

           {filesDenied && (
             <div className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3">
               <div className="flex items-start gap-2">
                 <FolderLock className="mt-0.5 size-4 shrink-0 text-destructive" />
                 <div className="flex-1">
                   <p className="text-xs font-bold text-destructive">
                     التطبيق ممنوع من الوصول للصور والملفات
                   </p>
                   <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
                     عشان تقدر ترفع مستنداتك، فعّل إذن الصور والملفات من إعدادات التطبيق:
                     التطبيقات ← AHO Driver ← الأذونات ← الصور والفيديو / الملفات ← سماح.
                   </p>
                   <Button
                     type="button"
                     size="sm"
                     variant="outline"
                     className="mt-2 h-8 gap-1.5 text-xs"
                     onClick={() => void openAppSettings()}
                   >
                     <Settings className="size-3.5" />
                     فتح إعدادات التطبيق
                   </Button>
                 </div>
               </div>
             </div>
           )}

           <ul className="mt-3 space-y-2">
            {REGISTER_DOCS.map((doc) => (
              <li
                key={doc.type}
                className="registration-doc rounded-xl border border-border bg-background px-3 py-2.5"
              >
                <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  {docs[doc.type] ? (
                    <Check className="size-4 text-success" />
                  ) : (
                    <FileUp className="size-4" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{doc.label}</span>
                  <span className="document-name block truncate text-xs text-muted-foreground" title={docs[doc.type]}>
                    {docs[doc.type] ?? "لم يتم الرفع بعد"}
                  </span>
                </span>
                <input
                  id={`doc-${doc.type}`}
                  type="file"
                  accept={DOCUMENT_ACCEPT}
                  className="sr-only"
                  onChange={(e) => {
                    pickDoc(doc.type, e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
                <Button
                  type="button"
                  size="sm" variant="outline" className="shrink-0 text-xs"
                  onClick={() => void openDocPicker(doc.type)}
                >
                  {docs[doc.type] ? "تغيير" : "رفع"}
                </Button>

              </li>
            ))}

            <li className="registration-doc selfie-doc rounded-xl border border-dashed border-border bg-background px-3 py-2.5">
              <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                {selfieDone ? <Check className="size-4 text-success" /> : <Camera className="size-4" />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">الصورة الشخصية</span>
                <span className="block text-xs text-muted-foreground">
                  {selfieDone
                    ? "تم حفظ الصورة — قيد مراجعة الأدمن"
                    : "صورة واحدة فقط. يراجعها الأدمن مع المستندات؛ تقدر تستكملها بعد التسجيل."}
                </span>
              </span>
              <Button
                type="button"
                onClick={() => setSelfieOpen(true)}
                variant="outline" size="sm" className="selfie-action text-xs"
              >
                {selfieDone ? "إعادة" : "فتح الكاميرا"}
              </Button>
            </li>

          </ul>
        </div>

        {submitError && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm leading-6 text-destructive">{submitError}</p>}
        <Button type="submit" className="h-12 w-full text-base" disabled={mutation.isPending}>
          {mutation.isPending ? t("common.loading") : t("auth.register")}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted-foreground">
        {t("auth.haveAccount")}{" "}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          {t("auth.login")}
        </Link>
      </p>
      <p className="mt-1 text-center text-xs text-muted-foreground">
        بإنشائك حسابك فأنت توافق على{" "}
        <Link to="/privacy" className="font-semibold hover:underline">
          سياسة الخصوصية
        </Link>
      </p>
      <SelfieCaptureDialog
        open={selfieOpen}
        onOpenChange={setSelfieOpen}
        onVerified={(blob) => {
          setPendingDocument("selfie", new File([blob], "selfie.jpg", { type: "image/jpeg" }));
          setSelfieDone(true);
        }}
      />
    </AuthShell>
  );
}
