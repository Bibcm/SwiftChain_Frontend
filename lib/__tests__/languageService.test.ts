import { t } from '@/lib/languageService';

describe('languageService translations', () => {
  it('returns localized support copy for every supported locale', () => {
    expect(t('offlineTitle', 'en')).toBe('You’re offline');
    expect(t('offlineTitle', 'pcm')).not.toBe(t('offlineTitle', 'en'));
    expect(t('offlineTitle', 'ha')).not.toBe(t('offlineTitle', 'en'));
    expect(t('offlineTitle', 'yo')).not.toBe(t('offlineTitle', 'en'));
    expect(t('offlineTitle', 'ig')).not.toBe(t('offlineTitle', 'en'));
  });

  it('interpolates values without changing backend-provided data', () => {
    expect(t('ticketIdLabel', 'en', { ticketId: 'TKT-123' })).toBe('Ticket ID: TKT-123');
    expect(t('selectedFile', 'yo', { fileName: 'evidence.pdf' })).toContain('evidence.pdf');
  });
});
