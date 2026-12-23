'use client';

import type { ReactNode } from 'react';
import { useLanguage } from '@/hooks/useLanguage';
import { t } from '@/lib/languageService';

interface FaqPageShellProps {
  children?: ReactNode;
}

export function FaqPageShell({ children }: FaqPageShellProps) {
  const { locale } = useLanguage();

  return (
    <section className="rounded-[2rem] border border-white/10 bg-slate-950/80 p-6 shadow-2xl shadow-black/30 backdrop-blur sm:p-8 lg:p-10">
      <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.35em] text-cyan-300">
            {t('supportCenter', locale)}
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {t('frequentlyAskedQuestions', locale)}
          </h2>
          <p className="mt-3 text-base leading-7 text-slate-300">
            {t('faqDescription', locale)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/80 px-4 py-4 text-sm text-slate-300">
          <p className="font-semibold text-white">{t('needTailoredAnswer', locale)}</p>
          <p className="mt-1">{t('supportResponseTime', locale)}</p>
        </div>
      </div>

      <div className="space-y-8">{children}</div>

      <div className="mt-10 rounded-[1.75rem] border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 via-slate-900 to-violet-500/10 p-8 sm:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.35em] text-cyan-300">
              {t('bottomCta', locale)}
            </p>
            <h3 className="mt-3 text-2xl font-semibold text-white">
              {t('readyToSecureShipments', locale)}
            </h3>
            <p className="mt-3 text-base leading-7 text-slate-300">
              {t('ctaDescription', locale)}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href="/support"
              className="inline-flex items-center justify-center rounded-full bg-cyan-400 px-5 py-3 font-semibold text-slate-950 transition hover:bg-cyan-300"
            >
              {t('bookDemo', locale)}
            </a>
            <a
              href="/support"
              className="inline-flex items-center justify-center rounded-full border border-slate-700 bg-slate-900/80 px-5 py-3 font-semibold text-slate-100 transition hover:border-cyan-400 hover:text-cyan-300"
            >
              {t('contactSupport', locale)}
            </a>
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-6 text-sm text-slate-400 sm:flex-row sm:items-center sm:justify-between">
        <p>{t('brandStatement', locale)}</p>
        <p>{t('copyright', locale)}</p>
      </div>
    </section>
  );
}
