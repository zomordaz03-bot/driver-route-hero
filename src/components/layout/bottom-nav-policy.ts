export const bottomNavDestinations = ["/home", "/orders/available", "/earnings", "/notifications", "/profile"] as const;

export type BottomNavDestination = (typeof bottomNavDestinations)[number];

const sectionPrefixes: Record<BottomNavDestination, readonly string[]> = {
  "/home": ["/home"],
  "/orders/available": ["/orders"],
  "/earnings": ["/earnings", "/wallet"],
  "/notifications": ["/notifications"],
  "/profile": ["/profile"],
};

function matchesPath(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function activeBottomNavDestination(pathname: string): BottomNavDestination | null {
  return bottomNavDestinations.find((destination) =>
    sectionPrefixes[destination].some((prefix) => matchesPath(pathname, prefix)),
  ) ?? null;
}
