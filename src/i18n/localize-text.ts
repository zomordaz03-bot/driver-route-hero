import { englishCopy } from "./english-copy";
import { savedLocale } from "./locale-policy";
import type { Locale } from "./translations";

const patterns = Object.entries(englishCopy)
  .filter(([key]) => key.includes("{{"))
  .sort(([a], [b]) => b.length - a.length)
  .map(([key, translation]) => {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return { expression: new RegExp(`^${escaped.replace(/\\\{\\\{\d+\\\}\\\}/g, "(.+?)")}$`), translation };
  });

function english(text: string, depth = 0): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  const exact = englishCopy[normalized];
  if (exact) return exact;
  if (depth < 3 && normalized.length < 4000) {
    for (const { expression, translation } of patterns) {
      const match = expression.exec(normalized);
      if (match) return translation.replace(/\{\{(\d+)\}\}/g, (_, index: string) => english(match[Number(index) + 1] ?? "", depth + 1));
    }
    if (/ [·—] /.test(normalized)) {
      return normalized.split(/( [·—] )/).map((part) => / [·—] /.test(part) ? part : english(part, depth + 1)).join("");
    }
    const formatted = normalized.split(/(\s+|[،,:/])/).map((part) => englishCopy[part] ?? part.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 1632))).join("");
    if (!/[\u0621-\u064a]/.test(formatted)) return formatted.replace(/،/g, ",");
  }
  // Unknown customer/server free text is preserved, never fabricated or discarded.
  return text;
}

/** Presentation only: never use translated values as API identifiers or payloads. */
export function localizeText(text: string, locale: Locale = savedLocale()): string {
  if (locale === "ar") return text;
  return english(text);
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