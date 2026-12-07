/** Entry never inserts a splash or delays the requested first screen. */
export function startupDestination(token: string | null): "/home" | "/onboarding" {
  return token ? "/home" : "/onboarding";
}