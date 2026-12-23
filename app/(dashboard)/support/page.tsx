import { ContactForm } from '@/features/support/components/ContactForm';
import { ContactSupportIntro } from '@/components/support/ContactSupportIntro';
import { t } from '@/lib/languageService';

export const metadata = {
  title: `${t('contactPageTitle')} | SwiftChain`,
  description: t('contactPageDescription'),
};

export default function SupportPage() {
  return (
    <main style={{ maxWidth: '640px', margin: '0 auto', padding: '2rem 1rem' }}>
      <ContactSupportIntro />
      <ContactForm />
    </main>
  );
}