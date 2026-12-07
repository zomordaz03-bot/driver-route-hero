import { useCallback } from "react";
import type { ReactNode } from "react";
import { useI18n } from "./i18n-provider";
import { localizeText, localizeTemplate } from "./localize-text";

export function useLocalizedText() {
  const { locale } = useI18n();
  const text = useCallback((value: string) => localizeText(value, locale), [locale]);
  const template = useCallback(
    (value: string, values: readonly (string | number)[]) => localizeTemplate(value, values, locale),
    [locale],
  );
  const display = useCallback((value: ReactNode): ReactNode => {
    const visit = (node: ReactNode): ReactNode => {
      if (typeof node === "string") return localizeText(node, locale);
      if (Array.isArray(node)) return node.map(visit);
      return node;
    };
    return visit(value);
  }, [locale]);
  return { text, template, display };
}