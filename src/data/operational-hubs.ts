export const OPERATIONAL_CITIES = ["الجمالية", "المنزلة"] as const;
export function operationalCity(value: string | null | undefined): string | null {
  const name = value?.trim().toLowerCase();
  if (!name) return null;
  if (["الجمالية", "الجماليه", "gamaliya", "el-gamaliya", "al-gamaliya"].includes(name)) return "الجمالية";
  if (["المنزلة", "المنزله", "manzala", "el-manzala"].includes(name)) return "المنزلة";
  return null;
}
export function isOperationalHub(hub: { name: string; code?: string; id?: string }): boolean {
  return operationalCity(hub.name) !== null || operationalCity(hub.code ?? hub.id) !== null;
}