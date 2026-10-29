export function backDestination(pathname: string, canGoBack: boolean) {
  if (pathname === "/") return { kind: "replace", to: "/login" } as const;
  if (canGoBack) return { kind: "history" } as const;
  if (pathname === "/home") return { kind: "root" } as const;
  if (pathname === "/login") return { kind: "replace", to: "/onboarding" } as const;
  if (["/register", "/otp", "/forgot-password", "/onboarding", "/privacy", "/terms"].includes(pathname)) {
    return { kind: "replace", to: "/login" } as const;
  }
  return { kind: "replace", to: "/home" } as const;
}