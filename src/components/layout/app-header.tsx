import { Link } from "@tanstack/react-router";
import { LifeBuoy } from "lucide-react";
import { BackButton } from "./back-button";
import { SideMenu } from "./side-menu";
import { Button } from "@/components/ui/button";
import { AvailabilityBadge } from "@/components/common/status-badge";
import { AhoLogo } from "@/components/common/aho-logo";
import { useI18n } from "@/i18n/i18n-provider";
import { useSession } from "@/features/session/session-context";

export function AppHeader({ title, showBack = false }: { title: string; showBack?: boolean }) {
  const { locale } = useI18n();
  const { driver } = useSession();

  return (
    <header className="app-header sticky top-0 z-30 border-b-[3px] border-brand-accent bg-brand text-brand-foreground">
      <div className="flex items-center gap-1 px-2 py-2 sm:gap-2 sm:px-4">
        <BackButton header />
        {showBack ? null : <span className="hidden shrink-0 rounded-md bg-card p-1.5 sm:block"><AhoLogo className="h-7" /></span>}
        <h1 className="min-w-0 flex-1 text-sm font-bold text-brand-foreground sm:text-base">{title}</h1>
        {driver ? <AvailabilityBadge status={driver.availability} className="bg-card" /> : null}
        <Button asChild variant="header" size="icon" className="size-11 shrink-0">
          <Link to="/support" aria-label={locale === "ar" ? "الدعم" : "Support"}>
            <LifeBuoy className="size-5" />
          </Link>
        </Button>
        <SideMenu />
      </div>
    </header>
  );
}
