'use client';

import { useLanguage } from '@/hooks/useLanguage';
import { t } from '@/lib/languageService';

export function FaqPageHeading() {
  const { locale } = useLanguage();

  return (
    <header className="max-w-3xl">
      <p className="text-sm font-semibold uppercase tracking-[0.35em] text-cyan-300">
        {t('supportHub', locale)}
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
        {t('pageTitle', locale)}
      </h1>
      <p className="mt-4 text-lg leading-8 text-slate-300">{t('pageSubtitle', locale)}</p>
    </header>
  );
}
