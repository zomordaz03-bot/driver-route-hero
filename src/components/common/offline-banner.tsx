import { WifiOff } from "lucide-react";
import { useI18n } from "@/i18n/i18n-provider";
import { useOnlineStatus } from "@/lib/use-online-status";

export function OfflineBanner() {
  const online = useOnlineStatus();
  const { t } = useI18n();
  if (online) return null;
  return (
    <div className="flex items-center justify-center gap-2 bg-warning px-3 py-2 text-xs font-medium text-warning-foreground">
      <WifiOff className="size-3.5" />
      {t("common.offline")}
    </div>
  );
}
