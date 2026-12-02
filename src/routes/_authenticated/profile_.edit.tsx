import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Camera, Save } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Surface } from "@/components/common/section";
import { useI18n } from "@/i18n/i18n-provider";
import { useBi } from "@/i18n/bilingual";
import { useSession } from "@/features/session/session-context";
import { saveProfileOverrides } from "@/data/profile-store";
import { AlertTriangle } from "lucide-react";
import {
  PAYOUT_WALLET_LABELS,
  PAYOUT_WALLET_TYPES,
  readPayoutWallet,
  savePayoutWallet,
  validatePayoutWallet,
  type PayoutWalletType,
} from "@/features/wallet/payout-wallet";

export const Route = createFileRoute("/_authenticated/profile_/edit")({
  head: () => ({
    meta: [
      { title: "تعديل الملف الشخصي — مندوب أهو" },
      { name: "description", content: "حدّث صورتك وبيانات التواصل ومعلومات مركبتك." },
      { property: "og:title", content: "تعديل الملف الشخصي — مندوب أهو" },
      { property: "og:description", content: "بياناتك دائمًا محدثة أمام العملاء والدعم." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfileEditPage,
});

function ProfileEditPage() {
  const { t } = useI18n();
  const bi = useBi();
  const navigate = useNavigate();
  const { driver, updateDriver } = useSession();
  const [form, setForm] = useState({
    fullName: driver?.fullName ?? "",
    phone: driver?.phone ?? "",
    email: (driver as { email?: string } | null)?.email ?? "",
    city: driver?.city ?? "",
    vehicle: driver?.vehicle ?? "",
    avatarUrl: driver?.avatarUrl ?? null,
  });

  const savedWallet = readPayoutWallet(driver?.id);
  const [walletType, setWalletType] = useState<PayoutWalletType>(savedWallet?.type ?? "vodafone_cash");
  const [walletAccount, setWalletAccount] = useState(savedWallet?.account ?? "");

  const set = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error(bi("الحد الأقصى 2 ميجابايت", "Max size is 2 MB"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((prev) => ({ ...prev, avatarUrl: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const save = () => {
    if (!/^01\d{9}$/.test(form.phone.trim())) {
      toast.error(bi("رقم هاتف غير صحيح", "Invalid phone number"));
      return;
    }
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      toast.error(bi("بريد إلكتروني غير صحيح", "Invalid email"));
      return;
    }
    let walletToSave: string | null = null;
    if (walletAccount.trim()) {
      walletToSave = validatePayoutWallet(walletType, walletAccount);
      if (!walletToSave) {
        toast.error(bi("رقم المحفظة غير صحيح لنوع المحفظة المختار", "Wallet number doesn't match the selected wallet"));
        return;
      }
    }
    saveProfileOverrides(form);
    if (driver && walletToSave) savePayoutWallet(driver.id, { type: walletType, account: walletToSave });
    if (driver) updateDriver({ ...driver, ...form } as typeof driver);
    toast.success(bi("تم حفظ بياناتك", "Profile saved"));
    navigate({ to: "/profile" });
  };

  return (
    <AppShell title={bi("تعديل الملف الشخصي", "Edit profile")} showBack>
      <Surface className="flex items-center gap-4">
        <div className="relative">
          <div className="flex size-20 items-center justify-center overflow-hidden rounded-2xl bg-primary/12 text-2xl font-extrabold text-primary">
            {form.avatarUrl ? (
              <img src={form.avatarUrl} alt={form.fullName} className="size-full object-cover" />
            ) : (
              (form.fullName[0] ?? "?")
            )}
          </div>
          <label className="absolute -bottom-2 -end-2 flex size-9 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md">
            <Camera className="size-4" />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => pickPhoto(e.target.files?.[0])}
            />
          </label>
        </div>
        <div className="text-sm">
          <p className="font-bold">{bi("صورة المندوب", "Driver photo")}</p>
          <p className="text-xs text-muted-foreground">
            {bi("صورة واضحة للوجه تسهّل التعرف عليك", "A clear face photo helps identification")}
          </p>
        </div>
      </Surface>

      <Surface className="mt-4 space-y-3">
        <Field label={t("auth.fullName")} value={form.fullName} onChange={(v) => set("fullName", v)} />
        <Field label={t("auth.phone")} value={form.phone} onChange={(v) => set("phone", v)} dir="ltr" />
        <Field
          label={bi("البريد الإلكتروني", "Email")}
          value={form.email}
          onChange={(v) => set("email", v)}
          dir="ltr"
        />
        <Field label={t("auth.city")} value={form.city} onChange={(v) => set("city", v)} />
      </Surface>

      <Surface className="mt-4 space-y-3">
        <p className="text-sm font-bold">{t("profile.vehicle")}</p>
        <Field
          label={bi("نوع المركبة", "Vehicle type")}
          value={form.vehicle}
          onChange={(v) => set("vehicle", v)}
        />
      </Surface>

      <Surface className="mt-4 space-y-3">
        <p className="text-sm font-bold">{bi("محفظة استلام الفلوس", "Payout wallet")}</p>
        <div className="flex items-start gap-2 rounded-lg border-s-4 border-warning bg-warning/10 p-3 text-xs font-semibold">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          <span>
            {bi(
              "اتأكد إن رقم المحفظة مضبوط وباسمك، لأن فريق التشغيل هيحوّل عليه فلوس مشتريات الكشك ومستحقاتك. أي تحويل لرقم غلط مسؤوليتك.",
              "Make sure this wallet is correct and in your name: operations sends kiosk purchase funds and your dues to it.",
            )}
          </span>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="payout-type" className="text-xs text-muted-foreground">{bi("نوع المحفظة", "Wallet type")}</Label>
          <select
            id="payout-type"
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={walletType}
            onChange={(e) => setWalletType(e.target.value as PayoutWalletType)}
          >
            {PAYOUT_WALLET_TYPES.map((type) => (
              <option key={type} value={type}>{bi(PAYOUT_WALLET_LABELS[type].ar, PAYOUT_WALLET_LABELS[type].en)}</option>
            ))}
          </select>
        </div>
        <Field
          label={walletType === "instapay" ? bi("رقم أو عنوان إنستاباي (name@instapay)", "InstaPay number or address") : bi("رقم المحفظة", "Wallet number")}
          value={walletAccount}
          onChange={setWalletAccount}
          dir="ltr"
        />
      </Surface>

      <Button className="mt-5 h-12 w-full" onClick={save}>
        <Save className="size-4" />
        {bi("حفظ التغييرات", "Save changes")}
      </Button>
    </AppShell>
  );
}

function Field({
  label,
  value,
  onChange,
  dir,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  dir?: "ltr" | "rtl";
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        className="h-11"
        value={value}
        dir={dir ?? "auto"}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
