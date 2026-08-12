import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, LifeBuoy, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AvailabilityBadge } from "@/components/common/status-badge";
import { AhoLogo } from "@/components/common/aho-logo";
import { useI18n } from "@/i18n/i18n-provider";
import { useSession } from "@/features/session/session-context";

export function AppHeader({ title, showBack = false }: { title: string; showBack?: boolean }) {
  const { dir } = useI18n();
  const { driver } = useSession();
  const router = useRouter();
  const BackIcon = dir === "rtl" ? ArrowRight : ArrowLeft;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
      <div className="flex items-center gap-2 px-4 py-3">
        {showBack ? (
          <Button
            variant="ghost"
            size="icon"
            className="-ms-2 size-9"
            onClick={() => router.history.back()}
            aria-label="back"
          >
            <BackIcon className="size-5" />
          </Button>
        ) : null}
        {showBack ? null : <AhoLogo className="h-7" />}
        <h1 className="flex-1 truncate text-base font-bold text-foreground">{title}</h1>
        {driver ? <AvailabilityBadge status={driver.availability} /> : null}
        <Button asChild variant="ghost" size="icon" className="size-9">
          <Link to="/support" aria-label="support">
            <LifeBuoy className="size-5" />
          </Link>
        </Button>
        <Button asChild variant="ghost" size="icon" className="size-9">
          <Link to="/settings" aria-label="settings">
            <Settings className="size-5" />
          </Link>
        </Button>
      </div>
    </header>
  );
}
