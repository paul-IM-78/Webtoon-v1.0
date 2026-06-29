"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { isLocale, Locale, MessageKey, messages } from "./messages";
import { dashboardMessages } from "./dashboardMessages";

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function getInitialLocale(): Locale {
  if (typeof window === "undefined") return "ko";

  const stored = window.localStorage.getItem("ktoon-locale");
  if (isLocale(stored)) return stored;

  const browserLocale = window.navigator.language.slice(0, 2);
  if (browserLocale === "ja") return "ja";
  if (browserLocale === "pt") return "pt";
  if (browserLocale === "en") return "en";

  return "ko";
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => getInitialLocale());

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = (nextLocale: Locale) => {
    setLocaleState(nextLocale);
    window.localStorage.setItem("ktoon-locale", nextLocale);
  };

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key) =>
        messages[locale][key] ??
        dashboardMessages[locale][key] ??
        messages.en[key] ??
        dashboardMessages.en[key] ??
        key,
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);

  if (!context) {
    throw new Error("useI18n must be used within I18nProvider");
  }

  return context;
}
