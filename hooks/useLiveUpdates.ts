import { useEffect } from 'react';
import { socketService } from '@/lib/websocket';
import { useWebSocketContext } from '@/lib/WebSocketProvider';
import { toast } from 'sonner';

export interface StatusUpdatePayload {
  trackingId: string;
  status: string;
  timestamp: number;
}

/**
 * useLiveUpdates — Subscribes to real-time status updates for a specific delivery.
 *
 * Following Strict Layered Architecture:
 * Component -> Hook (this) -> Service (socketService).
 *
 * socket.io-client v5 notes:
 * - This hook never imports socket.io-client directly; all socket access goes
 *   through socketService, which owns the v5 client instance.
 * - On a network drop or server restart, the v5 client reconnects automatically
 *   and emits a fresh `connect` event. `isConnected` from WebSocketProvider
 *   flips false -> true, which re-runs this effect and re-registers the
 *   STATUS_UPDATE listener on the (same) socket instance.
 * - The cleanup function always removes the exact handler reference, so
 *   resubscription after reconnect cannot leak duplicate listeners.
 */
export function useLiveUpdates(trackingId: string) {
  const { isConnected } = useWebSocketContext();

  useEffect(() => {
    if (!trackingId) return;

    const socket = socketService.socket;
    if (!socket || !isConnected) return;

    const handleStatusUpdate = (payload: StatusUpdatePayload) => {
      // Filter incoming events by the specific trackingId
      if (payload?.trackingId === trackingId) {
        toast.info(`Shipment Status: ${payload.status}`);
      }
    };

    socket.on('STATUS_UPDATE', handleStatusUpdate);

    return () => {
      socket.off('STATUS_UPDATE', handleStatusUpdate);
    };
  }, [trackingId, isConnected]);
}