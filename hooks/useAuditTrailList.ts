'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { endOfDay, isAfter, isBefore, isValid, parseISO, startOfDay } from 'date-fns';
import { toast } from 'sonner';
import { auditTrailService } from '@/services/auditTrailService';
import type { AuditTrailEvent, AuditTrailSortOrder } from '@/types/auditTrail';

const COPIED_RESET_MS = 2000;

export const auditTrailKeys = {
  delivery: (deliveryId: string) => ['auditTrail', deliveryId] as const,
};

export interface UseAuditTrailResult {
  /** Events ordered by {@link sortOrder}. */
  events: AuditTrailEvent[];
  sortOrder: AuditTrailSortOrder;
  setSortOrder: (_order: AuditTrailSortOrder) => void;
  toggleSortOrder: () => void;
  /** Inclusive start of the date filter (`YYYY-MM-DD`), or an empty string. */
  startDate: string;
  setStartDate: (_date: string) => void;
  /** Inclusive end of the date filter (`YYYY-MM-DD`), or an empty string. */
  endDate: string;
  setEndDate: (_date: string) => void;
  /** True when either end of the date range is set. */
  hasDateFilter: boolean;
  resetDateRange: () => void;
  isLoading: boolean;
  isRefetching: boolean;
  error: string | null;
  retry: () => void;
  /** Event ID most recently copied, cleared after a short delay. */
  copiedEventId: string | null;
  copyEventId: (_eventId: string) => Promise<void>;
}

/** Unparseable timestamps sort after every valid event in both directions. */
function timeOf(event: AuditTrailEvent): number | null {
  const ms = Date.parse(event.timestamp);
  return Number.isNaN(ms) ? null : ms;
}

export function sortAuditEvents(
  events: AuditTrailEvent[],
  order: AuditTrailSortOrder,
): AuditTrailEvent[] {
  return [...events].sort((a, b) => {
    const ta = timeOf(a);
    const tb = timeOf(b);
    if (ta === null || tb === null) return ta === tb ? 0 : ta === null ? 1 : -1;
    return order === 'newest' ? tb - ta : ta - tb;
  });
}

/** Keeps events inside the inclusive `[startDate, endDate]` day range. */
function inDateRange(event: AuditTrailEvent, from: Date | null, through: Date | null): boolean {
  const timestamp = parseISO(event.timestamp);
  if (!isValid(timestamp)) return !from && !through;
  if (from && isBefore(timestamp, from)) return false;
  if (through && isAfter(timestamp, through)) return false;
  return true;
}

/**
 * useAuditTrailList — immutable blockchain events for a delivery, in chronological order.
 *
 * Follows the Component → Hook → Service pattern:
 *   AuditTrailList → useAuditTrailList → auditTrailService → /api/audit/delivery/{id}/events
 */
export function useAuditTrailList(deliveryId: string | null): UseAuditTrailResult {
  const [sortOrder, setSortOrder] = useState<AuditTrailSortOrder>('newest');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [copiedEventId, setCopiedEventId] = useState<string | null>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const query = useQuery({
    queryKey: auditTrailKeys.delivery(deliveryId ?? ''),
    queryFn: ({ signal }) => auditTrailService.getDeliveryEvents(deliveryId as string, signal),
    enabled: !!deliveryId,
  });

  const events = useMemo(() => {
    const from = startDate ? startOfDay(parseISO(startDate)) : null;
    const through = endDate ? endOfDay(parseISO(endDate)) : null;
    const filtered = (query.data ?? []).filter((event) => inDateRange(event, from, through));
    return sortAuditEvents(filtered, sortOrder);
  }, [query.data, startDate, endDate, sortOrder]);

  const toggleSortOrder = useCallback(() => {
    setSortOrder((order) => (order === 'newest' ? 'oldest' : 'newest'));
  }, []);

  const resetDateRange = useCallback(() => {
    setStartDate('');
    setEndDate('');
  }, []);

  const { refetch } = query;
  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const copyEventId = useCallback(async (eventId: string) => {
    try {
      await navigator.clipboard.writeText(eventId);
    } catch {
      toast.error('Could not copy the event ID');
      return;
    }
    setCopiedEventId(eventId);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCopiedEventId(null), COPIED_RESET_MS);
  }, []);

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );

  return {
    events,
    sortOrder,
    setSortOrder,
    toggleSortOrder,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    hasDateFilter: Boolean(startDate || endDate),
    resetDateRange,
    isLoading: query.isLoading,
    isRefetching: query.isRefetching,
    error: query.error ? query.error.message : null,
    retry,
    copiedEventId,
    copyEventId,
  };
}
