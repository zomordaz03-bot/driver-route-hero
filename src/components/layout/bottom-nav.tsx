import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Package, Wallet, Bell, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/i18n-provider";
import { activeBottomNavDestination, type BottomNavDestination } from "./bottom-nav-policy";

const items = [
  { to: "/home", labelKey: "nav.home", icon: Home },
  { to: "/orders/available", labelKey: "nav.orders", icon: Package },
  { to: "/earnings", labelKey: "nav.earnings", icon: Wallet },
  { to: "/notifications", labelKey: "nav.notifications", icon: Bell },
  { to: "/profile", labelKey: "nav.profile", icon: User },
] as const satisfies readonly { to: BottomNavDestination; labelKey: string; icon: typeof Home }[];

export function BottomNav() {
  const { t } = useI18n();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const activeDestination = activeBottomNavDestination(pathname);

  return (
    <nav aria-label={t("app.name")} className="app-bottom-nav fixed inset-x-0 z-30 mx-auto">
      <ul className="app-bottom-nav-surface backdrop-blur-xl">
        {items.map(({ to, labelKey, icon: Icon }) => {
          const active = activeDestination === to;
          return (
            <li key={to} className="app-bottom-nav-item">
              <Link
                to={to}
                aria-current={active ? "page" : undefined}
                data-active={active ? "true" : undefined}
                className={cn("app-bottom-nav-link", active && "is-active")}
              >
                <Icon aria-hidden="true" className="app-bottom-nav-icon" strokeWidth={active ? 2.5 : 2} />
                <span className="app-bottom-nav-label">{t(labelKey)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
