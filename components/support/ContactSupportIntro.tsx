'use client';

import { useLanguage } from '@/hooks/useLanguage';
import { t } from '@/lib/languageService';

export function ContactSupportIntro() {
  const { locale } = useLanguage();

  return (
    <>
      <h1
        style={{
          fontSize: '1.875rem',
          fontWeight: 800,
          color: '#111827',
          marginBottom: '0.5rem',
        }}
      >
        {t('contactPageTitle', locale)}
      </h1>
      <p style={{ color: '#6b7280', marginBottom: '2rem', fontSize: '1rem' }}>
        {t('contactPageDescription', locale)}
      </p>
    </>
  );
}
