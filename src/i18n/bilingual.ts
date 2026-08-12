import { useI18n } from "./i18n-provider";

/**
 * Inline bilingual literal for screens whose copy is too screen-specific
 * to earn a shared translation key.
 */
export function useBi() {
  const { locale } = useI18n();
  return (ar: string, en: string) => (locale === "ar" ? ar : en);
}
