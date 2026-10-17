import type { ReactNode } from "react";
import { AppHeader } from "./app-header";
import { BottomNav } from "./bottom-nav";
import { OfflineBanner } from "@/components/common/offline-banner";
import { BackButton } from "./back-button";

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
  return (
    <div className="app-screen mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background">
      <OfflineBanner />
      <AppHeader title={title} showBack={showBack} />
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
