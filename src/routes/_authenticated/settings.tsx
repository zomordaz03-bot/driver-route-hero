import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/i18n-provider";
import { useTheme } from "@/features/theme/theme-provider";
import { notificationService } from "@/features/notifications/notification-service";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "الإعدادات — مندوب أهو" },
      { name: "description", content: "غيّر اللغة، المظهر، وإعدادات التنبيهات." },
      { property: "og:title", content: "الإعدادات — مندوب أهو" },
      { property: "og:description", content: "تحكم كامل في تجربة التطبيق." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const { theme, setTheme } = useTheme();
  const [sound, setSound] = useState(true);

  return (
    <AppShell title={t("settings.title")}>
      <section className="space-y-4 rounded-2xl border border-border bg-card p-4">
        <div>
          <Label className="text-sm font-bold">{t("settings.language")}</Label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button
              variant={locale === "ar" ? "default" : "outline"}
              onClick={() => setLocale("ar")}
            >
              العربية
            </Button>
            <Button
              variant={locale === "en" ? "default" : "outline"}
              onClick={() => setLocale("en")}
            >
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

        <Separator />

        <div className="flex items-center justify-between">
          <Label className="text-sm font-bold">{t("settings.notifications")}</Label>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              const result = await notificationService.requestPermission();
              toast[result === "granted" ? "success" : "error"](result);
            }}
          >
            {t("common.confirm")}
          </Button>
        </div>

        <div className="flex items-center justify-between">
          <Label className="text-sm font-bold">{t("settings.sound")}</Label>
          <Switch checked={sound} onCheckedChange={setSound} />
        </div>
      </section>
    </AppShell>
  );
}
