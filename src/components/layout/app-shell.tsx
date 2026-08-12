import type { ReactNode } from "react";
import { AppHeader } from "./app-header";
import { BottomNav } from "./bottom-nav";
import { OfflineBanner } from "@/components/common/offline-banner";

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
    <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col bg-background">
      <OfflineBanner />
      <AppHeader title={title} showBack={showBack} />
      <main className="flex-1 px-4 pb-28 pt-4">{children}</main>
      {hideNav ? null : <BottomNav />}
    </div>
  );
}

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col bg-background px-5 pb-10 pt-10">
      <OfflineBanner />
      {children}
    </div>
  );
}
