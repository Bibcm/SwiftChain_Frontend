/** @jest-environment node */

import { TrackingMap, calculateEstimatedDeliveryDate } from '../TrackingMap';

// react-leaflet/leaflet touch the DOM at import time, so they are stubbed to
// verify that the component module itself is safe to evaluate on the server.
jest.mock('react-leaflet', () => ({
  MapContainer: () => null,
  TileLayer: () => null,
  Marker: () => null,
  Popup: () => null,
  Polyline: () => null,
  useMap: () => ({}),
}));
jest.mock('leaflet', () => ({
  __esModule: true,
  default: { divIcon: jest.fn(), icon: jest.fn() },
}));
jest.mock('leaflet/dist/leaflet.css', () => ({}));

describe('TrackingMap server entry point', () => {
  it('can be imported before any browser globals are available', () => {
    expect(typeof window).toBe('undefined');
    expect(TrackingMap).toBeDefined();
    expect(calculateEstimatedDeliveryDate('2026-05-29T10:30:00Z', 25)).toBe(
      '2026-05-29T10:55:00.000Z',
    );
  });
});
