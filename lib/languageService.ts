import english from '@/locales/en.json';
import hausa from '@/locales/ha.json';
import igbo from '@/locales/ig.json';
import pidgin from '@/locales/pcm.json';
import yoruba from '@/locales/yo.json';
import type { Locale } from '@/contexts/LanguageContext';

export type TranslationKey = keyof typeof english;
type Dictionary = Record<TranslationKey, string>;

const dictionaries: Record<Locale, Dictionary> = {
  en: english,
  pcm: pidgin,
  ha: hausa,
  yo: yoruba,
  ig: igbo,
};

export function t(
  key: TranslationKey,
  locale: Locale = 'en',
  values: Record<string, string | number> = {},
): string {
  const template = dictionaries[locale][key] ?? english[key];
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (placeholder, name: string) =>
    String(values[name] ?? placeholder),
  );
}
