import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { dictionary, type Locale, type TranslationKey } from "./translations";
import { localStore } from "@/lib/storage";

type I18nValue = {
  locale: Locale;
  dir: "rtl" | "ltr";
  t: (key: TranslationKey) => string;
  setLocale: (locale: Locale) => void;
  formatMoney: (amount: number) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

const LOCALE_KEY = "driver.locale";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ar");

  useEffect(() => {
    const stored = localStore.get<Locale>(LOCALE_KEY);
    if (stored === "ar" || stored === "en") setLocaleState(stored);
  }, []);

  const dir = locale === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    localStore.set(LOCALE_KEY, next);
  }, []);

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      dir,
      setLocale,
      t: (key) => dictionary[locale][key] ?? key,
      formatMoney: (amount: number) =>
        `${new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US", {
          maximumFractionDigits: 2,
        }).format(amount)} ${dictionary[locale]["common.currency"]}`,
    }),
    [locale, dir, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
