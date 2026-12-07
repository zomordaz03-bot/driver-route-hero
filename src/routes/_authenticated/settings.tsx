import { useLocalizedText } from "@/i18n/use-localized-text";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Bell, Megaphone, Package, Scale, ShieldCheck, Store, User, Wallet as WalletIcon, XCircle } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Surface, Section } from "@/components/common/section";
import { useI18n } from "@/i18n/i18n-provider";
import { useBi } from "@/i18n/bilingual";
import { useTheme } from "@/features/theme/theme-provider";
import { notificationService } from "@/features/notifications/notification-service";
import { useNotificationPreferences } from "@/features/notifications/preferences";
import type { NotificationPreferences } from "@/features/notifications/preferences";
import { Link } from "@tanstack/react-router";
import { useDriverConfig } from "@/features/config/use-driver-config";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "الإعدادات — مندوب أهو" },
      { name: "description", content: "اللغة، المظهر، وتفضيلات الإشعارات لكل نوع تنبيه." },
      { property: "og:title", content: "الإعدادات — مندوب أهو" },
      { property: "og:description", content: "تحكم كامل في تجربة التطبيق." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { text, display } = useLocalizedText();
  const { t, locale, setLocale } = useI18n();
  const bi = useBi();
  const { theme, setTheme } = useTheme();
  const { prefs, setPreference } = useNotificationPreferences();
  const { formatMoney } = useI18n();
  const { compensation: comp, salary } = useDriverConfig();

  const rows: { key: keyof NotificationPreferences; label: string; icon: React.ReactNode }[] = [
    { key: "order_new", label: bi("طلب توصيل جديد", "New delivery request"), icon: <Package className="size-4" /> },
    { key: "order_accepted", label: bi("قبول الطلب", "Order accepted"), icon: <Package className="size-4" /> },
    { key: "order_cancelled", label: bi("إلغاء الطلب", "Order cancelled"), icon: <XCircle className="size-4" /> },
    { key: "customer", label: bi("تحديثات العميل", "Customer updates"), icon: <User className="size-4" /> },
    { key: "restaurant", label: bi("تحديثات المتجر", "Restaurant updates"), icon: <Store className="size-4" /> },
    { key: "earnings", label: bi("تحديثات الأرباح", "Earnings updates"), icon: <WalletIcon className="size-4" /> },
    { key: "promo", label: bi("العروض والحوافز", "Promotions"), icon: <Megaphone className="size-4" /> },
    { key: "system", label: bi("إعلانات النظام", "System announcements"), icon: <Bell className="size-4" /> },
  ];

  return (
    <AppShell title={t("settings.title")}>
      <Surface className="space-y-4">
        <div>
          <Label className="text-sm font-bold">{t("settings.language")}</Label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button variant={locale === "ar" ? "default" : "outline"} onClick={() => setLocale("ar")}>
              {text("العربية")}</Button>
            <Button variant={locale === "en" ? "default" : "outline"} onClick={() => setLocale("en")}>
              English
            </Button>
          </div>
        </div>

        <Separator />

        <div className="flex items-center justify-between">
          <Label className="text-sm font-bold">{t("settings.theme")}</Label>
          <div className="grid grid-cols-2 gap-2">
            <Button
              size="sm"
              variant={theme === "light" ? "default" : "outline"}
              onClick={() => setTheme("light")}
            >
              {t("settings.themeLight")}
            </Button>
            <Button
              size="sm"
              variant={theme === "dark" ? "default" : "outline"}
              onClick={() => setTheme("dark")}
            >
              {t("settings.themeDark")}
            </Button>
          </div>
        </div>
      </Surface>

      <Section title={bi("نظام الأجر وعرض الإطلاق", "Compensation & launch offer")}>
        <Surface className="space-y-2 text-sm">
          <Row
            label={bi("نظام الأجر", "Model")}
            value={
              comp.model === "both" ? bi("مرتب ثابت + أرباح الطلبات", "Salary + order earnings") : comp.model === "launch"
                ? bi("مرتب شهري ثابت", "Fixed monthly salary")
                : bi("عائد لكل طلب", "Per-order payout")
            }
          />
          <Row label={bi("المرتب الشهري", "Monthly salary")} value={formatMoney(salary.monthlySalary)} />
          <Row
            label={bi("الوردية", "Shift")}
            value={`${salary.shiftHours} ${bi("ساعات", "hrs")} · ${comp.workingDaysPerMonth} ${bi("يوم/شهر", "days/mo")}`}
          />
          <Row
            label={bi("المستهدف اليومي", "Daily target")}
            value={`${salary.dailyOrdersTarget} ${bi("طلب", "orders")}`}
          />
          <Row
            label={bi("حافز فوق المستهدف", "Bonus per extra order")}
            value={formatMoney(salary.bonusPerExtraOrder)}
          />
          <Row
            label={bi("التوصيل للعميل", "Customer delivery fee")}
            value={comp.freeDeliveryForCustomer ? bi("مجاني (عرض الإطلاق)", "Free (launch)") : bi("مدفوع", "Paid")}
          />
          <p className="text-[11px] text-muted-foreground">
            {bi(
              "خلال مرحلة الإطلاق التوصيل مجاني للعميل والمندوب على مرتب شهري ثابت — تُدار هذه الإعدادات مركزيًا من الإدارة.",
              "During launch, delivery is free for customers and riders are on a fixed salary. Managed centrally.",
            )}
          </p>
        </Surface>
      </Section>

      <Section title={t("settings.notifications")}>
        <Surface className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {bi("فعّل إشعارات النظام لتصلك الطلبات فورًا.", "Enable system push to get orders instantly.")}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                const result = await notificationService.requestPermission();
                if (result !== "granted") {
                  toast.error(bi("تعذّر تفعيل الإشعارات — راجع إعدادات المتصفح", "Notifications blocked"));
                  return;
                }
                const { enableFcmPush, fcmStatusMessage } = await import("@/features/notifications/fcm");
                const fcm = await enableFcmPush();
                toast[fcm.status === "registered" ? "success" : "info"](text(fcmStatusMessage(fcm.status)));
              }}

            >
              {bi("تفعيل", "Enable")}
            </Button>
          </div>
          <Separator />
          {rows.map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-3">
              <Label className="flex items-center gap-2 text-sm">
                <span className="text-primary">{display(row.icon)}</span>
                {display(row.label)}
              </Label>
              <Switch
                checked={prefs[row.key]}
                onCheckedChange={(value) => setPreference(row.key, value)}
              />
            </div>
          ))}
          <Separator />
          <div className="flex items-center justify-between">
            <Label className="text-sm">{t("settings.sound")}</Label>
            <Switch checked={prefs.sound} onCheckedChange={(v) => setPreference("sound", v)} />
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-sm">{bi("الاهتزاز", "Vibration")}</Label>
            <Switch checked={prefs.vibrate} onCheckedChange={(v) => setPreference("vibrate", v)} />
          </div>
        </Surface>
      </Section>

      <Button asChild variant="outline" className="mt-4 h-11 w-full">
        <Link to="/security">
          <ShieldCheck className="size-4" />
          {bi("الأمان والخصوصية", "Safety & security")}
        </Link>
        </Button>

      <Section title={bi("سياسة أهو", "AHO policies")}>
        <Surface className="divide-y divide-border">
          <Link
            to="/privacy"
            className="flex items-center gap-2 py-3 text-sm font-semibold hover:underline"
          >
            <ShieldCheck className="size-4 text-primary" />
            {bi("سياسة الخصوصية", "Privacy policy")}
          </Link>
          <Link
            to="/terms"
            className="flex items-center gap-2 py-3 text-sm font-semibold hover:underline"
          >
            <Scale className="size-4 text-primary" />
            {bi("شروط الاستخدام", "Terms of service")}
          </Link>
        </Surface>
      </Section>
    </AppShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const { display } = useLocalizedText();
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{display(label)}</span>
      <span className="font-semibold">{display(value)}</span>
    </div>
  );
}
