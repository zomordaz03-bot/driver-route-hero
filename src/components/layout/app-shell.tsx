import { useLocalizedText } from "@/i18n/use-localized-text";
import type { ReactNode } from "react";
import { AppHeader } from "./app-header";
import { BottomNav } from "./bottom-nav";
import { OfflineBanner } from "@/components/common/offline-banner";
import { BackButton } from "./back-button";
import { isDemoMode } from "@/features/demo/demo-account";
import { Link, useNavigate } from "@tanstack/react-router";
import { useSession } from "@/features/session/session-context";
import { AhoLogo } from "@/components/common/aho-logo";

export function AppShell({
  title,
  showBack = false,
  hideNav = false,
  children,
}: {
  title: string;
  showBack?: boolean;
  hideNav?: boolean;
  children: ReactNode;
}) {
  const { text } = useLocalizedText();
  const { signOut } = useSession();
  const navigate = useNavigate();
  return (
    <div className="app-screen mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background">
      <OfflineBanner />
      <AppHeader title={title} showBack={showBack} />
      {isDemoMode() ? (
        <aside className="border-b border-warning/30 bg-warning/10 px-4 py-3 text-sm" role="status">
          <p className="font-bold text-foreground">{text("حساب مراجعة جوجل — بيانات تجريبية")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{text("الحساب ده مش بيستقبل طلبات العملاء الحقيقية.")}</p>
          <Link to="/login" onClick={async (event) => { event.preventDefault(); await signOut(); void navigate({ to: "/login", replace: true }); }} className="mt-2 inline-block font-semibold text-primary underline">{text("دخول بحساب مندوب حقيقي")}</Link>
        </aside>
      ) : null}
      <main className="app-content min-w-0 flex-1 px-4 pb-28 pt-4">{children}</main>
      {hideNav ? null : <BottomNav />}
    </div>
  );
}

/** Centered icon + title + subtitle, the same on every sign-in / sign-up screen. */
export function AuthHero({ icon, title, subtitle, children }: { icon?: ReactNode; title: ReactNode; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <div className="relative mb-6 mt-2 flex flex-col items-center gap-2 text-center">
      {icon ? <div className="auth-hero-icon" aria-hidden="true">{icon}</div> : null}
      <h1 className="text-2xl font-black leading-tight tracking-tight">{title}</h1>
      {subtitle ? <p className="max-w-sm text-sm leading-6 text-muted-foreground">{subtitle}</p> : null}
      {children}
    </div>
  );
}

export function AuthShell({ children, logo = true }: { children: ReactNode; logo?: boolean }) {
  return (
    <div className="app-screen auth-screen mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background px-5 pb-10 pt-4">
      <OfflineBanner />
      <header className="app-header auth-header mb-4 border-b-[3px] border-brand-accent bg-brand text-brand-foreground">
        <div className="flex min-h-16 items-center gap-3 px-3 py-2">
          <BackButton header />
          <span className="flex-1 text-base font-bold">AHO Driver</span>
          {logo ? <span className="shrink-0 rounded-md bg-card p-1.5"><AhoLogo className="h-8" /></span> : null}
        </div>
      </header>
      {children}
    </div>
  );
}
