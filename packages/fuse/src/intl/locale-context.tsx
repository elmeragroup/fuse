"use client";

import { createContext, use, useMemo } from "react";
import type { ReactNode } from "react";

import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

export type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

/** The locale and time zone shared by every string-bearing component. */
export type LocaleContextValue = {
  /** The locale that built-in strings, dates and numbers use. */
  locale: SupportedLocale;
  /** The IANA time zone dates format in, when the host supplied one. */
  timeZone?: string;
};

/** Props for `LocaleProvider`, the locale, time zone and child tree it supplies. */
export type LocaleProviderProps = {
  /** The locale of the built-in strings, and of the dates and numbers that components format. */
  locale: SupportedLocale;
  /**
   * The IANA time zone that dates and times format in, such as `"Europe/Oslo"`. Pass the zone of
   * the market the data describes, not the viewer's. It removes the differences that runtime zones
   * cause, so a server and a browser in different zones write the same dates. Without it,
   * `DataTable` date cells format in the runtime's zone. An invalid name throws a `RangeError`
   * when the provider renders.
   */
  timeZone?: string;
  /** The app that reads the locale and the time zone. */
  children: ReactNode;
};

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined);

/** A provider that gives the child component tree a supported locale and an optional time zone. */
export function LocaleProvider({ locale, timeZone, children }: LocaleProviderProps) {
  const value = useMemo((): LocaleContextValue => {
    // Intl throws a RangeError for a name that isn't an IANA zone, and accepts a missing one.
    Intl.DateTimeFormat("en-US", { timeZone });
    return { locale, timeZone };
  }, [locale, timeZone]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

/**
 * The active locale and time zone. It throws when the required `LocaleProvider` is missing.
 */
export function useLocale(): LocaleContextValue {
  const value = use(LocaleContext);
  if (value === undefined) {
    throw new Error("useLocale must be used within LocaleProvider");
  }
  return value;
}

/**
 * The active locale and time zone, or `undefined` without a `LocaleProvider`. The hook is
 * package-private. It is for a part whose message has a fallback in the browser's own language,
 * such as a `Field.Error` that shows the browser's constraint message without a provider.
 */
export function useOptionalLocale(): LocaleContextValue | undefined {
  return use(LocaleContext);
}
