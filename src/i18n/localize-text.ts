import { englishCopy } from "./english-copy";
import { savedLocale } from "./locale-policy";
import type { Locale } from "./translations";

/** Presentation only: never use translated values as API identifiers or payloads. */
export function localizeText(text: string, locale: Locale = savedLocale()): string {
  if (locale === "ar") return text;
  const normalized = text.replace(/\s+/g, " ").trim();
  return englishCopy[normalized] ?? text;
}

export function localizeTemplate(
  template: string,
  values: readonly (string | number)[],
  locale: Locale = savedLocale(),
): string {
  return localizeText(template, locale).replace(/\{\{(\d+)\}\}/g, (_, index: string) => {
    const value = values[Number(index)];
    return typeof value === "string" ? localizeText(value, locale) : String(value ?? "");
  });
}