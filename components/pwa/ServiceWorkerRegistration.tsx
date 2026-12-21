'use client';

import { useServiceWorkerRegistration } from '@/hooks/useServiceWorkerRegistration';

export function ServiceWorkerRegistration() {
  useServiceWorkerRegistration();
  return null;
}
