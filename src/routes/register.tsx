import { useLocalizedText } from "@/i18n/use-localized-text";
import { savedLocale } from "@/i18n/locale-policy";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AuthHero, AuthShell } from "@/components/layout/app-shell";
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
import { ahoDataSource, cancelSocialRegistration, completeSocialRiderRegistration, getSocialRegistration } from "@/data/api/aho-data-source";
import { Camera, Check, FileUp, FolderLock, Settings, UserPlus } from "lucide-react";
import { setPendingDocument } from "@/features/verification/pending-documents";
import { SelfieCaptureDialog } from "@/features/verification/selfie-capture-dialog";
import { DOCUMENT_ACCEPT, pickDocumentFromDevice } from "@/features/verification/pick-document";
import { openAppSettings } from "@/lib/app-settings";
import type { RiderDocumentType } from "@/data/types";
import { toAppError } from "@/data/api/client";
import { useResetCooldown } from "@/lib/use-reset-cooldown";
import { requestRegistrationCode } from "@/features/session/email-otp";
import { EmailOtpStep } from "@/features/session/email-otp-step";
import { useSession } from "@/features/session/session-context";
import { useI18n } from "@/i18n/i18n-provider";
import { REGISTRATION_AREAS, registrationAreaFields } from "@/features/session/registration-area";
import { ApiError } from "@/data/api/http";
import { DRIVER_REVIEW_NOTICE } from "@/features/session/driver-review-policy";
import { uploadPendingDocuments } from "@/features/verification/upload-pending-documents";
import { completeRegistration } from "@/features/session/complete-registration";
import { SocialLoginButtons } from "@/features/session/social-login-buttons";
import { REGISTRATION_FIELDS, registrationSchema, registrationServerErrors, socialRegistrationSchema, validationErrors, type RegistrationErrors, type RegistrationField } from "@/features/session/registration-validation";

export const Route = createFileRoute("/register")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { phone?: string } =>
    typeof search["phone"] === "string" && search["phone"] ? { phone: search["phone"] } : {},
  head: () => ({
    meta: [
      { title: "إنشاء حساب مندوب — أهو" },
      { name: "description", content: "انضم كمندوب توصيل وابدأ استقبال الطلبات في مدينتك." },
      { property: "og:title", content: "إنشاء حساب مندوب — أهو" },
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

function RegisterPage() {
  const { text, template, display } = useLocalizedText();
  const { t } = useI18n();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const search = Route.useSearch();
  // Google/Apple sign-up in progress: the base account is signed in, only rider details remain.
  const [social, setSocial] = useState(() => getSocialRegistration());
  const [form, setForm] = useState({
    fullName: social?.fullName ?? "",
    email: social?.email ?? "",
    phone: search.phone ?? "",
    password: "",
    nationalId: "",
    city: "",
    center: "",
    vehicle: "دراجة نارية",
  });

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
      const parsed = (social ? socialRegistrationSchema : registrationSchema).safeParse(form);
      const message = parsed.success ? undefined : validationErrors(parsed.error)[field];
      setErrors((prev) => ({ ...prev, [field]: message }));
    },
  });
  const fieldHint = (field: RegistrationField) => errors[field] ? (
    <p id={`${field}-error`} className="flex items-start gap-1 text-xs leading-5 text-destructive" role="alert">
      <span aria-hidden="true" className="font-bold">!</span><span>{display(errors[field])}</span>
    </p>
  ) : null;
  const mutation = useMutation({
    mutationFn: (input: typeof form & { code?: string }) =>
      social ? completeSocialRiderRegistration(input) : ahoDataSource.auth.register({ ...input, code: input.code ?? "" }),
    onSuccess: async (session) => {
      await qc.cancelQueries();
      qc.clear();
      signIn(session);
      toast.success(text("تم إنشاء حسابك وتسجيل دخولك بنجاح"));
      toast.info(text(DRIVER_REVIEW_NOTICE), { duration: 12_000 });
      void completeRegistration(
        () => { void navigate({ to: "/home", replace: true }); },
        uploadPendingDocuments,
      ).then((result) => {
        if (result.failed > 0) toast.warning(text("بعض المستندات لم تُرفع، أعد المحاولة من صفحة توثيق الحساب"));
        if (result.uploaded > 0) toast.info(text("المستندات التي رفعتها تحت المراجعة من فريق العمليات"));
        void qc.invalidateQueries({ queryKey: ["rider", "documents"] });
      }).catch(() => toast.warning(text("تعذر رفع بعض المستندات؛ تقدر تعيد المحاولة من صفحة توثيق الحساب")));
    },
    onError: (error) => {
      if (error instanceof ApiError && error.serverCode === "ZONE_UNAVAILABLE") {
        showErrors({});
        setSubmitError(text("خدمة أهو لسه بتشترط منطقة تشغيل محددة، وده منع إكمال التسجيل. بياناتك محفوظة؛ يلزم تفعيل التسجيل بالمراجعة اليدوية من الإدارة، بدون تغيير منطقتك."));
        return;
      }
      const next = registrationServerErrors(error);
      if (Object.keys(next).length) setOtp(null);
      showErrors(next);
      const appError = toAppError(error);
      setSubmitError(Object.keys(next).length ? text("راجع البيانات المحددة بالأحمر وعدّلها، وبعدها جرّب التسجيل تاني.") : template("{{0}} — بياناتك لسه موجودة هنا؛ جرّب تاني، ولو المشكلة اتكررت تواصل مع الدعم.", [appError.message]));
    },
  });

  const [otp, setOtp] = useState<typeof form | null>(null);
  const { cooldown, startCooldown } = useResetCooldown(form.email);
  const [sendingOtp, setSendingOtp] = useState(false);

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
      <AuthHero icon={<UserPlus className="size-6" />} title={t("auth.register")} subtitle={t("auth.registerDesc")} />
      {!social && !otp && (
        <SocialLoginButtons
          divider="after"
          dividerLabel="أو سجّل ببياناتك"
          disabled={mutation.isPending || sendingOtp}
          onResult={(result) => {
            if (result.kind === "session") {
              qc.clear();
              signIn(result.session);
              toast.success(text("تم تسجيل الدخول بنجاح"));
              void navigate({ to: "/home", replace: true });
              return;
            }
            const draft = getSocialRegistration();
            setSocial(draft);
            setForm((prev) => ({ ...prev, fullName: draft?.fullName || prev.fullName, email: draft?.email ?? "", password: "" }));
            setErrors({});
            setSubmitError("");
            toast.info(text("كمّل بيانات المندوب عشان نفعّل حسابك"));
          }}
        />
      )}
      {social && (
        <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm leading-6">
          <p className="font-semibold">
            {social.provider === "google"
              ? text("دخلت بحساب Google. كمّل بيانات المندوب عشان نراجع حسابك.")
              : text("دخلت بحساب Apple. كمّل بيانات المندوب عشان نراجع حسابك.")}
          </p>
          <button
            type="button"
            className="mt-1 text-xs font-semibold text-muted-foreground underline-offset-2 hover:underline"
            onClick={() => {
              cancelSocialRegistration();
              void navigate({ to: "/login", replace: true });
            }}
          >
            {text("إلغاء والرجوع لتسجيل الدخول")}
          </button>
        </div>
      )}

      {otp && (
        <EmailOtpStep
          email={otp.email}
          cooldown={cooldown}
          onResent={(delay) => { setSubmitError(""); startCooldown(delay); }}
          onBack={() => { setOtp(null); setSubmitError(""); }}
          busy={mutation.isPending}
          onCode={(code) => { setSubmitError(""); mutation.mutate({ ...otp, code }); }}
        />
      )}
      {otp && submitError && <p role="alert" className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm leading-6 text-destructive">{display(submitError)}</p>}

      <form
        noValidate
        hidden={Boolean(otp)}
        className="auth-tech-card mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!registrationAreaFields(form.center)) {
            showErrors({ center: text("اختر منطقة العمل من المناطق المتاحة") });
            return;
          }
          if (social) {
            const parsedSocial = socialRegistrationSchema.safeParse(form);
            if (!parsedSocial.success) {
              showErrors(validationErrors(parsedSocial.error));
              setSubmitError(text("راجع البيانات المحددة بالأحمر؛ تحت كل خانة هتلاقي التصحيح المطلوب."));
              return;
            }
            setErrors({});
            setSubmitError("");
            // The provider already verified the email, so no email code is sent.
            mutation.mutate({ ...form, ...parsedSocial.data });
            return;
          }
          if (sendingOtp || cooldown || otp || mutation.isPending) return;
          const parsed = registrationSchema.safeParse(form);
          if (!parsed.success) {
            showErrors(validationErrors(parsed.error));
            setSubmitError(text("راجع البيانات المحددة بالأحمر؛ تحت كل خانة هتلاقي التصحيح المطلوب."));
            return;
          }
          setErrors({});
          setSubmitError("");
          setSendingOtp(true);
          requestRegistrationCode(parsed.data.email)
            .then((receipt) => { startCooldown(receipt?.resendAfterSeconds); setOtp(parsed.data); })
            .catch((err) => setSubmitError(err instanceof Error ? err.message : text("تعذر إرسال كود التحقق")))
            .finally(() => setSendingOtp(false));
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="fullName">{t("auth.fullName")}</Label>
          <Input
            id="fullName"
            {...errorProps("fullName")}
            autoComplete="name"
            value={form.fullName}
            onChange={(e) => set("fullName")(e.target.value)}
          />
          {fieldHint("fullName")}
        </div>
        <div className="space-y-1.5" hidden={Boolean(social) && !form.email}>
          <Label htmlFor="email">{t("auth.email")}</Label>
          <Input
            id="email"
            {...errorProps("email")}
            type="email"
            autoComplete="email"
            dir="ltr"
            inputMode="email"
            placeholder="name@example.com"
            value={form.email}
            onChange={(e) => set("email")(e.target.value)}
            readOnly={Boolean(social) || sendingOtp}
            required={!social}
          />
          {fieldHint("email")}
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
        <div className="space-y-1.5" hidden={Boolean(social)}>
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
            minLength={8}
            maxLength={128}
            required={!social}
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
            value={form.nationalId}
            onChange={(e) => set("nationalId")(e.target.value)}
          />
          {fieldHint("nationalId")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="center">{text("منطقة العمل")}</Label>
          <Select dir={savedLocale() === "en" ? "ltr" : "rtl"} value={form.center} onValueChange={(area) => {
            const fields = registrationAreaFields(area);
            if (!fields) return;
            setForm((prev) => ({ ...prev, ...fields }));
            setErrors((prev) => ({ ...prev, city: undefined, center: undefined }));
            setSubmitError("");
          }}>
            <SelectTrigger id="center" aria-label={text("منطقة العمل")} {...errorProps("center")}>
              <SelectValue placeholder={text("اختر منطقة العمل")} />
            </SelectTrigger>
            <SelectContent>
              {REGISTRATION_AREAS.map((area) => <SelectItem key={area} value={area}>{display(area)}</SelectItem>)}
            </SelectContent>
          </Select>
          {fieldHint("center")}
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
                  {display(v)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldHint("vehicle")}
        </div>


        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-extrabold">{text("المستندات المطلوبة")}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {text("ارفع صور واضحة للمستندات. يراجعها فريق العمليات ويفعّل حسابك بعد القبول.")}</p>

           {filesDenied && (
             <div className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3">
               <div className="flex items-start gap-2">
                 <FolderLock className="mt-0.5 size-4 shrink-0 text-destructive" />
                 <div className="flex-1">
                   <p className="text-xs font-bold text-destructive">
                     {text("التطبيق ممنوع من الوصول للصور والملفات")}</p>
                   <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
                     {text("عشان تقدر ترفع مستنداتك، فعّل إذن الصور والملفات من إعدادات التطبيق: التطبيقات ← AHO Driver ← الأذونات ← الصور والفيديو / الملفات ← سماح.")}</p>
                   <Button
                     type="button"
                     size="sm"
                     variant="outline"
                     className="mt-2 h-8 gap-1.5 text-xs"
                     onClick={() => void openAppSettings()}
                   >
                     <Settings className="size-3.5" />
                     {text("فتح إعدادات التطبيق")}</Button>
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
                  <span className="block text-sm font-semibold">{display(doc.label)}</span>
                  <span className="document-name block truncate text-xs text-muted-foreground" title={docs[doc.type]}>
                    {docs[doc.type] ?? text("لم يتم الرفع بعد")}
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
                  {docs[doc.type] ? text("تغيير") : text("رفع")}
                </Button>

              </li>
            ))}

            <li className="registration-doc selfie-doc rounded-xl border border-dashed border-border bg-background px-3 py-2.5">
              <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                {selfieDone ? <Check className="size-4 text-success" /> : <Camera className="size-4" />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{text("الصورة الشخصية")}</span>
                <span className="block text-xs text-muted-foreground">
                  {selfieDone
                    ? text("تم حفظ الصورة — قيد مراجعة الأدمن")
                    : text("صورة واحدة فقط. يراجعها الأدمن مع المستندات؛ تقدر تستكملها بعد التسجيل.")}
                </span>
              </span>
              <Button
                type="button"
                onClick={() => setSelfieOpen(true)}
                variant="outline" size="sm" className="selfie-action text-xs"
              >
                {selfieDone ? text("إعادة") : text("فتح الكاميرا")}
              </Button>
            </li>

          </ul>
        </div>

        <p className="text-sm leading-6 text-muted-foreground">{display(DRIVER_REVIEW_NOTICE)}</p>
        {submitError && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm leading-6 text-destructive">{display(submitError)}</p>}
        <Button type="submit" className="h-12 w-full text-base" disabled={mutation.isPending || sendingOtp || (!social && cooldown > 0)}>
          {mutation.isPending || sendingOtp ? t("common.loading") : t("auth.registerSubmit")}{!social && cooldown > 0 && " (" + cooldown + ")"}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted-foreground">
        {t("auth.haveAccount")}{" "}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          {t("auth.login")}
        </Link>
      </p>
      <p className="mt-1 text-center text-xs text-muted-foreground">
        {text("بإنشائك حسابك فأنت توافق على")}{" "}
        <Link to="/privacy" className="font-semibold hover:underline">
          {text("سياسة الخصوصية")}</Link>{" "}
        {text("و")}{" "}<Link to="/terms" className="font-semibold hover:underline">
          {text("شروط الاستخدام")}</Link>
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
