import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Fingerprint, KeyRound, MapPin, ShieldAlert, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Surface, InfoRow } from "@/components/common/section";
import { useI18n } from "@/i18n/i18n-provider";
import { useBi } from "@/i18n/bilingual";
import { useSession } from "@/features/session/session-context";
import {
  currentDevice,
  IDLE_TIMEOUT_MS,
  isRecentlyReauthenticated,
  lastActiveAt,
  markReauthenticated,
  maskSensitive,
  maskValue,
  setMaskSensitive,
  wipeLocalData,
} from "@/features/session/security";
import { useLocationPermission, requestLocationPermission } from "@/features/navigation/geo";
import { createTicket } from "@/data/support-tickets";

export const Route = createFileRoute("/_authenticated/security")({
  head: () => ({
    meta: [
      { title: "الأمان والخصوصية — مندوب أهو" },
      { name: "description", content: "إدارة الجلسة، الأذونات، حماية بياناتك وحذف الحساب." },
      { property: "og:title", content: "الأمان والخصوصية — مندوب أهو" },
      { property: "og:description", content: "تحكم كامل في أمان حسابك كمندوب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SecurityPage,
});

function SecurityPage() {
  const bi = useBi();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { driver, signOut } = useSession();
  const permission = useLocationPermission();
  const [masked, setMasked] = useState(maskSensitive());
  const [code, setCode] = useState("");
  const [reauthed, setReauthed] = useState(isRecentlyReauthenticated());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const device = currentDevice();
  const last = lastActiveAt();

  const deleteAccount = async () => {
    setConfirmDelete(false);
    createTicket({
      category: "other",
      subject: bi("طلب حذف حساب", "Account deletion request"),
      message: bi(
        `طلب حذف حساب المندوب ${driver?.fullName ?? ""} (${driver?.phone ?? ""})`,
        `Deletion request for ${driver?.fullName ?? ""} (${driver?.phone ?? ""})`,
      ),
    });
    wipeLocalData();
    await signOut();
    toast.success(bi("تم إرسال طلب الحذف وتسجيل خروجك", "Deletion request sent — signed out"));
    navigate({ to: "/login", replace: true });
  };

  return (
    <AppShell title={bi("الأمان والخصوصية", "Safety & security")} showBack>
      <Surface>
        <p className="mb-1 flex items-center gap-2 text-sm font-bold">
          <ShieldCheck className="size-4 text-success" />
          {bi("حالة الجلسة", "Session status")}
        </p>
        <InfoRow
          label={bi("آخر نشاط", "Last activity")}
          value={last ? new Date(last).toLocaleString("ar-EG") : "—"}
        />
        <InfoRow
          label={bi("انتهاء الجلسة تلقائيًا", "Auto session expiry")}
          value={`${IDLE_TIMEOUT_MS / 3_600_000} ${bi("ساعة خمول", "h idle")}`}
        />
        <InfoRow
          label={bi("تخزين آمن للتوكن", "Secure token storage")}
          value={bi("مفعّل", "Enabled")}
        />
      </Surface>

      <Surface className="mt-4">
        <p className="mb-1 flex items-center gap-2 text-sm font-bold">
          <Smartphone className="size-4 text-primary" />
          {bi("الجهاز الحالي", "Current device")}
        </p>
        <p className="text-xs text-muted-foreground" dir="ltr">
          {device.label}
        </p>
        <InfoRow
          label={bi("أول استخدام", "First seen")}
          value={new Date(device.firstSeen).toLocaleDateString("ar-EG")}
        />
        <Button
          variant="outline"
          className="mt-2 h-11 w-full"
          onClick={async () => {
            wipeLocalData();
            await signOut();
            navigate({ to: "/login", replace: true });
          }}
        >
          {bi("تسجيل الخروج من هذا الجهاز ومسح البيانات", "Sign out and wipe device data")}
        </Button>
      </Surface>

      <Surface className="mt-4 space-y-3">
        <p className="flex items-center gap-2 text-sm font-bold">
          <KeyRound className="size-4 text-primary" />
          {bi("إعادة التحقق", "Re-authentication")}
        </p>
        <p className="text-xs text-muted-foreground">
          {bi(
            "مطلوبة قبل العمليات الحساسة مثل السحب أو تغيير البيانات البنكية.",
            "Required before sensitive actions such as withdrawals or bank changes.",
          )}
        </p>
        {reauthed ? (
          <p className="flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2 text-xs font-semibold text-success">
            <Fingerprint className="size-4" />
            {bi("تم التحقق مؤخرًا — صالح 15 دقيقة", "Verified recently — valid 15 minutes")}
          </p>
        ) : (
          <div className="flex gap-2">
            <Input
              className="h-11"
              inputMode="numeric"
              dir="ltr"
              placeholder={bi("آخر 4 أرقام من هاتفك", "Last 4 digits of your phone")}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Button
              className="h-11"
              onClick={() => {
                if (driver && code.trim() === driver.phone.slice(-4)) {
                  markReauthenticated();
                  setReauthed(true);
                  toast.success(bi("تم التحقق", "Verified"));
                } else {
                  toast.error(bi("رمز غير صحيح", "Wrong code"));
                }
              }}
            >
              {t("common.confirm")}
            </Button>
          </div>
        )}
      </Surface>

      <Surface className="mt-4 space-y-3">
        <div className="flex items-center justify-between">
          <Label className="flex items-center gap-2 text-sm font-bold">
            <MapPin className="size-4 text-primary" />
            {bi("إذن الموقع", "Location permission")}
          </Label>
          <span className="text-xs font-semibold text-muted-foreground">{permission}</span>
        </div>
        {permission !== "granted" ? (
          <Button variant="outline" className="h-11 w-full" onClick={() => void requestLocationPermission()}>
            {bi("السماح بالوصول للموقع", "Allow location access")}
          </Button>
        ) : null}
        <Separator />
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-bold">{bi("إخفاء البيانات الحساسة", "Mask sensitive data")}</Label>
            <p className="text-xs text-muted-foreground">
              {bi("يخفي الأرقام والحسابات البنكية", "Hides phone and bank numbers")}
            </p>
          </div>
          <Switch
            checked={masked}
            onCheckedChange={(value) => {
              setMasked(value);
              setMaskSensitive(value);
            }}
          />
        </div>
        <p className="text-xs text-muted-foreground" dir="ltr">
          {maskValue(driver?.phone ?? "", masked)}
        </p>
      </Surface>

      <Surface className="mt-4 space-y-2 border-destructive/40">
        <p className="flex items-center gap-2 text-sm font-bold text-destructive">
          <ShieldAlert className="size-4" />
          {bi("منطقة الخطر", "Danger zone")}
        </p>
        <p className="text-xs text-muted-foreground">
          {bi(
            "طلب حذف الحساب يُراجع خلال 14 يوم عمل، وتُسوّى مستحقاتك أولاً.",
            "Deletion is reviewed within 14 business days after settling your balance.",
          )}
        </p>
        <Button variant="outline" className="h-11 w-full text-destructive" onClick={() => setConfirmDelete(true)}>
          <Trash2 className="size-4" />
          {bi("طلب حذف الحساب", "Request account deletion")}
        </Button>
      </Surface>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{bi("تأكيد حذف الحساب", "Confirm account deletion")}</AlertDialogTitle>
            <AlertDialogDescription>
              {bi(
                "سيتم إرسال الطلب للدعم ومسح بياناتك من هذا الجهاز فورًا.",
                "The request goes to support and local data is wiped immediately.",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={deleteAccount}>{t("common.confirm")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
