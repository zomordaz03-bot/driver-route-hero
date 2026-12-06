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
    <nav aria-label={t("app.name")} className="app-bottom-nav fixed inset-x-0 z-30 mx-auto">
      <ul className="app-bottom-nav-surface grid grid-cols-5 rounded-full border p-1.5 backdrop-blur-xl">
        {items.map(({ to, labelKey, icon: Icon }) => {
          const active = pathname === to || pathname.startsWith(`${to}/`);
          return (
            <li key={to} className="min-w-0">
              <Link
                to={to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-[68px] min-w-0 flex-col items-center justify-center gap-1 rounded-full text-[11px] font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent motion-reduce:transition-none",
                  active ? "bg-brand-accent text-brand-accent-foreground" : "text-brand-foreground/70 hover:bg-brand-foreground/10 hover:text-brand-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-6 shrink-0" strokeWidth={active ? 2.5 : 2} />
                <span className="max-w-full truncate px-1">{t(labelKey)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
