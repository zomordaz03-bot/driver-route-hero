import { OPERATIONAL_CITIES } from "@/data/operational-hubs";

export const REGISTRATION_AREAS = OPERATIONAL_CITIES;

/** Explicit selection, not an inferred assignment or an invented server zone. */
export function registrationAreaFields(area: string): { city: string; center: string } | null {
  if (!REGISTRATION_AREAS.some((available) => available === area)) return null;
  return { city: "الدقهلية", center: area };
}