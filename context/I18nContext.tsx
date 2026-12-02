"use client";
import { createContext, useContext, useEffect, useState, useMemo, useCallback, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { translations } from "@/i18n/translations";

type Language = "ar" | "en";
interface I18nValue { lang: Language; setLang: Dispatch<SetStateAction<Language>>; t(key: string): string; dir: "rtl" | "ltr" }
const I18nContext = createContext<I18nValue | null>(null);
const STORAGE_KEY = "lang";

function readStoredLang(): Language | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === "ar" || stored === "en" ? stored : null;
  } catch {
    return null;
  }
}

function writeStoredLang(lang: Language) {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota / private mode errors.
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>("ar");

  // Hydrate saved preference from localStorage on mount (and sync across tabs).
  useEffect(() => {
    const stored = readStoredLang();
    if (stored) setLangState(stored);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === "ar" || e.newValue === "en")) {
        setLangState(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Persist to localStorage only when the user updates the language, avoiding mount-time overwrite.
  const setLang = useCallback<Dispatch<SetStateAction<Language>>>((next) => {
    setLangState((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      writeStoredLang(resolved);
      return resolved;
    });
  }, []);

  useEffect(() => {
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
    document.body.classList.toggle("font-arabic", lang === "ar");
    document.body.classList.toggle("font-english", lang === "en");
  }, [lang]);

  const t = useCallback((key: string) => {
    const dictionaries = translations as Record<Language, Record<string, string>>;
    return dictionaries[lang]?.[key] ?? dictionaries.en[key] ?? key;
  }, [lang]);

  const value = useMemo<I18nValue>(() => ({ lang, setLang, t, dir: lang === "ar" ? "rtl" : "ltr" }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}

/** Non-throwing variant for shared UI primitives that may render outside the provider. */
export function useI18nOptional(): I18nValue | null {
  return useContext(I18nContext);
}
