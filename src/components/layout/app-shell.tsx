import type { ReactNode } from "react";
import { AppHeader } from "./app-header";
import { BottomNav } from "./bottom-nav";
import { OfflineBanner } from "@/components/common/offline-banner";
import { BackButton } from "./back-button";
import { isDemoMode } from "@/features/demo/demo-account";
import { Link, useNavigate } from "@tanstack/react-router";
import { useSession } from "@/features/session/session-context";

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
  const { signOut } = useSession();
  const navigate = useNavigate();
  return (
    <div className="app-screen mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background">
      <OfflineBanner />
      <AppHeader title={title} showBack={showBack} />
      {isDemoMode() ? (
        <aside className="border-b border-warning/30 bg-warning/10 px-4 py-3 text-sm" role="status">
          <p className="font-bold text-foreground">حساب مراجعة جوجل — بيانات تجريبية</p>
          <p className="mt-1 text-xs text-muted-foreground">الحساب ده مش بيستقبل طلبات العملاء الحقيقية.</p>
          <Link to="/login" onClick={async (event) => { event.preventDefault(); await signOut(); void navigate({ to: "/login", replace: true }); }} className="mt-2 inline-block font-semibold text-primary underline">دخول بحساب مندوب حقيقي</Link>
        </aside>
      ) : null}
      <main className="app-content min-w-0 flex-1 px-4 pb-28 pt-4">{children}</main>
      {hideNav ? null : <BottomNav />}
    </div>
  );
}

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-screen auth-screen mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background px-5 pb-10 pt-4">
      <OfflineBanner />
      <div className="mb-3 -ms-2"><BackButton /></div>
      {children}
    </div>
  );
}
