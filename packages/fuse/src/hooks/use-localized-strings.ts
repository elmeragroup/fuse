"use client";

import { LocalizedStringFormatter } from "@internationalized/string";
import type { LocalizedString, LocalizedStringDictionary } from "@internationalized/string";

import { useLocale } from "../intl/locale-context";

const formattersByDictionary = new WeakMap<
  object,
  Map<string, LocalizedStringFormatter<string, LocalizedString>>
>();

/**
 * The string formatter for a dictionary in a given locale, cached per dictionary identity and
 * locale. The function is package-private. Use `useLocalizedStrings` in a component that needs a
 * `LocaleProvider`; this is for one that reads the locale from `useOptionalLocale`.
 *
 * @template K - The dictionary's keys.
 * @template T - The dictionary's string or function type.
 * @param dictionary - The dictionary.
 * @param locale - The locale to format in.
 * @returns The formatter.
 */
export function localizedStringsFor<K extends string, T extends LocalizedString>(
  dictionary: LocalizedStringDictionary<K, T>,
  locale: string
): LocalizedStringFormatter<K, T> {
  let byLocale = formattersByDictionary.get(dictionary);
  if (byLocale === undefined) {
    byLocale = new Map();
    formattersByDictionary.set(dictionary, byLocale);
  }
  const cached = byLocale.get(locale);
  if (cached !== undefined) {
    // SAFETY: stored under this dictionary, so the formatter's K/T match the caller.
    return cached as LocalizedStringFormatter<K, T>;
  }
  const formatter = new LocalizedStringFormatter(locale, dictionary);
  byLocale.set(locale, formatter);
  return formatter;
}

/**
 * The string formatter for a dictionary in the current locale. The hook is package-private. The
 * locale comes only from LocaleProvider. An explicit component string prop overrides the dictionary
 * at the call site: `override ?? strings.format(key)`. The hook caches formatters per dictionary
 * identity and locale, so chips, toasts and pagination edges share one instance.
 */
export function useLocalizedStrings<K extends string, T extends LocalizedString>(
  dictionary: LocalizedStringDictionary<K, T>
): LocalizedStringFormatter<K, T> {
  const { locale } = useLocale();
  return localizedStringsFor(dictionary, locale);
}
