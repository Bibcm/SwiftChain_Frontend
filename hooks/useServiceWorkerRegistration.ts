'use client';

import { useEffect } from 'react';
import { serviceWorkerService } from '@/services/serviceWorkerService';

export function useServiceWorkerRegistration(): void {
  useEffect(() => {
    void serviceWorkerService.register().catch(() => {
      // Registration is an enhancement; it must never prevent the app from rendering.
    });
  }, []);
}
