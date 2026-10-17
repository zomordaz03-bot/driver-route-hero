import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Package, Wallet, Bell, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/i18n-provider";

const items = [
  { to: "/home", labelKey: "nav.home", icon: Home },
  { to: "/orders/available", labelKey: "nav.orders", icon: Package },
  { to: "/earnings", labelKey: "nav.earnings", icon: Wallet },
  { to: "/notifications", labelKey: "nav.notifications", icon: Bell },
  { to: "/profile", labelKey: "nav.profile", icon: User },
] as const;

export function BottomNav() {
  const { t } = useI18n();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav aria-label={t("app.name")} className="app-bottom-nav fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg border-t border-border bg-card/95 backdrop-blur">
      <ul className="grid grid-cols-5">
        {items.map(({ to, labelKey, icon: Icon }) => {
          const active = pathname === to || pathname.startsWith(`${to}/`);
          return (
            <li key={to}>
              <Link
                to={to}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 items-center justify-center rounded-xl transition-colors",
                    active && "bg-primary/12",
                  )}
                >
                  <Icon className="size-5" />
                </span>
                {t(labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
