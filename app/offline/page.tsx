import { OfflineFallback } from '@/components/offline/OfflineFallback';

export const dynamic = 'force-static';

export const metadata = {
  title: 'Offline | SwiftChain',
  description: 'SwiftChain is offline. Reconnect and retry your request.',
};

export default function OfflinePage() {
  return <OfflineFallback />;
}
