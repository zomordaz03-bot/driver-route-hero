/** Bound decoded tile memory; HTTP cache expiry remains provider-controlled. */
export const MAP_PERFORMANCE = {
  minTileCacheSize: 32,
  maxTileCacheSize: 128,
  refreshExpiredTiles: true,
  fadeDuration: 150,
  renderWorldCopies: false,
} as const;

export function browserMapToken(value: unknown): string {
  if (typeof value !== "string") return "";
  const token = value.trim();
  return token.startsWith("pk.") || token.startsWith("tk.") ? token : "";
}