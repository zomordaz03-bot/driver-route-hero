import { getGlobalSupervisor, getRemoteHubs } from "@/data/remote-config";
import { operationalCity } from "@/data/operational-hubs";
import { DRIVER_SUPPORT_PHONE, DRIVER_SUPPORT_PHONE_DISPLAY } from "@/lib/support-contact";

/**
 * Who the driver calls when a delivery is stuck (customer unreachable, refused
 * order). The number belongs to the dashboard: the admin sets it per hub, or one
 * number for all hubs, and the app picks it up on its next config sync. Until a
 * number is set, the call goes to the official operations line.
 */

export type SupervisorContact = {
  tel: string;
  display: string;
  name: string | null;
  /** "hub" / "global": set in the dashboard; "operations": official fallback line. */
  source: "hub" | "global" | "operations";
};

/** Accepts Egyptian mobiles in local or international form, and E.164 landlines. */
export function normalizeSupervisorPhone(value: string | null | undefined): { tel: string; display: string } | null {
  const digits = (value ?? "").replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632)).replace(/[^\d+]/g, "");
  const mobile = /^(?:\+?20|0020|0)?(1[0125]\d{8})$/.exec(digits);
  if (mobile) return { tel: `+20${mobile[1]}`, display: `0${mobile[1]}` };
  if (/^\+[1-9]\d{7,14}$/.test(digits)) return { tel: digits, display: digits };
  return null;
}

export function supervisorContact(driverCity: string | null | undefined): SupervisorContact {
  const city = operationalCity(driverCity);
  // Only the driver's real operating hub: an unrelated hub's supervisor is never guessed.
  const hub = city ? getRemoteHubs().find((h) => operationalCity(h.name) === city || operationalCity(h.code) === city) : undefined;
  const fromHub = normalizeSupervisorPhone(hub?.supervisorPhone);
  if (fromHub) return { ...fromHub, name: hub?.supervisorName ?? null, source: "hub" };
  const global = getGlobalSupervisor();
  const fromGlobal = normalizeSupervisorPhone(global.supervisorPhone);
  if (fromGlobal) return { ...fromGlobal, name: global.supervisorName ?? null, source: "global" };
  return { tel: DRIVER_SUPPORT_PHONE, display: DRIVER_SUPPORT_PHONE_DISPLAY, name: null, source: "operations" };
}
