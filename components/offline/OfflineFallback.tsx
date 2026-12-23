import { t } from '@/lib/languageService';

export function OfflineFallback() {
  return (
    <main
      style={{
        alignItems: 'center',
        background: '#050816',
        boxSizing: 'border-box',
        color: '#e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        minHeight: '100vh',
        padding: '2rem 1rem',
        textAlign: 'center',
      }}
    >
      <p style={{ color: '#67e8f9', fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.2em' }}>
        SWIFTCHAIN
      </p>
      <h1 style={{ color: '#f8fafc', fontSize: 'clamp(2rem, 8vw, 3rem)', margin: '1rem 0' }}>
        {t('offlineTitle')}
      </h1>
      <p style={{ lineHeight: 1.7, margin: 0, maxWidth: '34rem' }}>
        {t('offlineDescription')} {t('offlineNoActions')}
      </p>
      <a
        href="/"
        style={{
          border: '1px solid #38bdf8',
          borderRadius: '9999px',
          color: '#bae6fd',
          marginTop: '1.5rem',
          padding: '0.75rem 1.25rem',
          textDecoration: 'none',
        }}
      >
        {t('returnHome')}
      </a>
    </main>
  );
}
