import { Link } from "@tanstack/react-router";
import { LifeBuoy, Settings } from "lucide-react";
import { BackButton } from "./back-button";
import { Button } from "@/components/ui/button";
import { AvailabilityBadge } from "@/components/common/status-badge";
import { AhoLogo } from "@/components/common/aho-logo";
import { useI18n } from "@/i18n/i18n-provider";
import { useSession } from "@/features/session/session-context";

export function AppHeader({ title, showBack = false }: { title: string; showBack?: boolean }) {
  const { locale } = useI18n();
  const { driver } = useSession();

  return (
    <header className="app-header sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
      <div className="flex items-center gap-1 px-2 py-2 sm:gap-2 sm:px-4">
        <BackButton />
        {showBack ? null : <AhoLogo className="hidden h-7 sm:block" />}
        <h1 className="min-w-0 flex-1 text-sm font-bold text-foreground sm:text-base">{title}</h1>
        {driver ? <AvailabilityBadge status={driver.availability} /> : null}
        <Button asChild variant="ghost" size="icon" className="size-11 shrink-0">
          <Link to="/support" aria-label={locale === "ar" ? "الدعم" : "Support"}>
            <LifeBuoy className="size-5" />
          </Link>
        </Button>
        <Button asChild variant="ghost" size="icon" className="size-11 shrink-0">
          <Link to="/settings" aria-label={locale === "ar" ? "الإعدادات" : "Settings"}>
            <Settings className="size-5" />
          </Link>
        </Button>
      </div>
    </header>
  );
}
