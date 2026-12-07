import type { Locale } from "./translations";
import { localStore } from "@/lib/storage";

export const LOCALE_KEY = "driver.locale";

export function normalizeLocale(value: unknown): Locale {
  return value === "en" ? "en" : "ar";
}

export function savedLocale(): Locale {
  return normalizeLocale(localStore.get<unknown>(LOCALE_KEY));
}

export function localeDirection(locale: Locale): "ltr" | "rtl" {
  return locale === "en" ? "ltr" : "rtl";
}