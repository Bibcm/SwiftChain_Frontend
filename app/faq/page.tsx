export const dynamic = 'force-dynamic';

import { FaqHelpCenter } from '@/components/support/FaqHelpCenter';
import { FaqPageHeading } from '@/components/support/FaqPageHeading';
import { t } from '@/lib/languageService';

export const metadata = {
  title: `${t('pageTitle')} | SwiftChain`,
  description: t('pageSubtitle'),
};

export default function FaqPage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(34,211,238,0.18),_transparent_40%),linear-gradient(135deg,_#020617_0%,_#0f172a_70%,_#111827_100%)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <FaqPageHeading />

        <FaqHelpCenter />
      </div>
    </main>
  );
}