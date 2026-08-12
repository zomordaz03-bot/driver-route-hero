import { localStore } from "@/lib/storage";
import type { Driver } from "./types";

const KEY = "driver.profileOverrides";

export type ProfileOverrides = {
  fullName?: string;
  phone?: string;
  email?: string;
  avatarUrl?: string | null;
  vehicle?: string;
  plateNumber?: string;
  city?: string;
};

export function readProfileOverrides(): ProfileOverrides {
  return localStore.get<ProfileOverrides>(KEY) ?? {};
}

export function saveProfileOverrides(next: ProfileOverrides) {
  localStore.set(KEY, { ...readProfileOverrides(), ...next });
}

/** Local edits win over the backend snapshot until the backend catches up. */
export function mergeProfile(driver: Driver): Driver {
  const overrides = readProfileOverrides();
  return { ...driver, ...overrides } as Driver;
}
