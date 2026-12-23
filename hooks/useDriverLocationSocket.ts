'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  driverTrackingService,
  type DriverLocationUpdate,
} from '@/services/driverTrackingService';

export type ConnectionStatus = 'connected' | 'reconnecting' | 'disconnected';

export interface InterpolatedLocation {
  lat: number;
  lng: number;
}

export interface DriverLocationSocketState {
  /** Current interpolated coordinates for the driver. */
  position: InterpolatedLocation;
  /**
   * True once a real location fix has been received for the current driver.
   * Until then `position` is a placeholder (0, 0) that must not be rendered.
   */
  hasLocation: boolean;
  /** Connection status to the tracking service. */
  connectionStatus: ConnectionStatus;
  /** Any error message from the connection. */
  error: string | null;
}

interface LocationState {
  current: InterpolatedLocation;
  target: InterpolatedLocation;
  lastUpdateTime: number;
  animationFrameId: number | null;
  /** Whether a first fix has arrived for the currently subscribed driver. */
  hasFix: boolean;
}

const ORIGIN_PLACEHOLDER: InterpolatedLocation = { lat: 0, lng: 0 };

function isFiniteLocation(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

const INTERPOLATION_DURATION_MS = 500; // Smoothly transition over 500ms

/**
 * useDriverLocationSocket — Hook layer for live driver location updates.
 *
 * Wraps the DriverTrackingService, exposing:
 * - Interpolated coordinates that smoothly animate between updates
 * - Connection status (connected/reconnecting/disconnected)
 * - Error state
 *
 * Owns interpolation logic via requestAnimationFrame.
 * Cleans up subscriptions and animation frames on unmount.
 *
 * Following Strict Layered Architecture:
 * Component -> Hook (this) -> Service (driverTrackingService).
 */
export function useDriverLocationSocket(
  driverId: string,
): DriverLocationSocketState {
  const [position, setPosition] = useState<InterpolatedLocation>({
    lat: 0,
    lng: 0,
  });
  // Driver the current `position` belongs to; null until the first fix.
  const [fixedFor, setFixedFor] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('disconnected');
  const [error, setError] = useState<string | null>(null);

  // Mutable state for interpolation — not exposed to caller
  const locationStateRef = useRef<LocationState>({
    current: { lat: 0, lng: 0 },
    target: { lat: 0, lng: 0 },
    lastUpdateTime: 0,
    animationFrameId: null,
    hasFix: false,
  });

  /**
   * Interpolates from current to target position linearly over INTERPOLATION_DURATION_MS.
   * Called on every animation frame.
   */
  const updateInterpolation = useCallback(function updateInterpolation() {
    const state = locationStateRef.current;
    const now = Date.now();
    const elapsed = now - state.lastUpdateTime;
    const progress = Math.min(elapsed / INTERPOLATION_DURATION_MS, 1);

    // Linear interpolation
    const newLat =
      state.current.lat +
      (state.target.lat - state.current.lat) * progress;
    const newLng =
      state.current.lng +
      (state.target.lng - state.current.lng) * progress;

    setPosition({ lat: newLat, lng: newLng });

    // If animation is still ongoing, schedule the next frame
    if (progress < 1) {
      state.animationFrameId = requestAnimationFrame(updateInterpolation);
    } else {
      // Animation complete — snap to target and stop
      state.current = { ...state.target };
      state.animationFrameId = null;
    }
  }, []);

  /**
   * Handles incoming location updates from the service.
   * Sets the target and triggers interpolation animation.
   */
  const handleLocationUpdate = useCallback(
    (update: DriverLocationUpdate) => {
      // Only process updates for this driver
      if (update.driverId !== driverId) return;

      // Drop malformed coordinates rather than moving the marker to NaN
      if (!isFiniteLocation(update.lat, update.lng)) return;

      const state = locationStateRef.current;

      // Cancel any ongoing animation
      if (state.animationFrameId !== null) {
        cancelAnimationFrame(state.animationFrameId);
        state.animationFrameId = null;
      }

      // The first fix snaps into place; animating from the (0, 0) placeholder
      // would sweep the marker across the globe.
      if (!state.hasFix) {
        state.hasFix = true;
        state.current = { lat: update.lat, lng: update.lng };
        state.target = { ...state.current };
        state.lastUpdateTime = Date.now();
        setPosition({ ...state.current });
        setFixedFor(driverId);
        return;
      }

      // Update timing and set new target
      state.lastUpdateTime = Date.now();
      state.target = { lat: update.lat, lng: update.lng };

      // Start interpolation animation
      state.animationFrameId = requestAnimationFrame(updateInterpolation);
    },
    [driverId, updateInterpolation],
  );

  /**
   * Handles connection status changes.
   *
   * On reconnect the socket may have missed location updates while the
   * transport was down, so the interpolation state is reset to the last
   * known target. The next fix then snaps into place instead of animating
   * across stale coordinates.
   */
  const handleConnectionStatusChange = useCallback(
    (status: ConnectionStatus) => {
      setConnectionStatus(status);
      if (status === 'connected') {
        setError(null);
      } else if (status === 'reconnecting') {
        const state = locationStateRef.current;
        if (state.animationFrameId !== null) {
          cancelAnimationFrame(state.animationFrameId);
          state.animationFrameId = null;
        }
        state.current = { ...state.target };
        state.hasFix = false;
      }
    },
    [],
  );

  /**
   * Handles error notifications.
   */
  const handleError = useCallback((errorMsg: string) => {
    setError(errorMsg);
  }, []);

  /**
   * Setup and teardown of the WebSocket subscription.
   */
  useEffect(() => {
    // A new driver must not inherit the previous driver's position or
    // in-flight animation.
    const locationState = locationStateRef.current;
    if (locationState.animationFrameId !== null) {
      cancelAnimationFrame(locationState.animationFrameId);
      locationState.animationFrameId = null;
    }
    locationState.hasFix = false;
    locationState.current = { ...ORIGIN_PLACEHOLDER };
    locationState.target = { ...ORIGIN_PLACEHOLDER };

    // Subscribe to service
    const unsubscribe = driverTrackingService.subscribe({
      onLocationUpdate: handleLocationUpdate,
      onConnected: () => handleConnectionStatusChange('connected'),
      onDisconnected: () => handleConnectionStatusChange('disconnected'),
      onReconnecting: () => handleConnectionStatusChange('reconnecting'),
      onError: handleError,
    });

    // Ensure the service is connected (reconnect is handled by the service)
    if (!driverTrackingService.isConnected) {
      driverTrackingService.connect();
    }

    // Cleanup on unmount
    return () => {
      // Cancel any pending animation frame
      if (locationState.animationFrameId !== null) {
        cancelAnimationFrame(locationState.animationFrameId);
        locationState.animationFrameId = null;
      }

      // Unsubscribe from service
      unsubscribe();
    };
  }, [handleLocationUpdate, handleConnectionStatusChange, handleError]);

  const hasLocation = fixedFor === driverId;

  return {
    position: hasLocation ? position : ORIGIN_PLACEHOLDER,
    hasLocation,
    connectionStatus,
    error,
  };
}
