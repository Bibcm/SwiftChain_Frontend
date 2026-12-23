/**
 * FleetMapClient component tests.
 *
 * Covers the fleet manager live map: marker clustering as the manager zooms
 * out, re-clustering when driver telemetry arrives, and the empty/degenerate
 * data paths.
 *
 * React-Leaflet is mocked, but Leaflet and the marker cluster plugin are real,
 * so the assertions describe the markers that are actually on the map.
 */

import { render, screen, act, fireEvent } from '@testing-library/react';
import type L from 'leaflet';
import FleetMapClient from '@/components/fleet/FleetMapClient';
import {
  clusterCounts,
  createTestMap,
  driverMarkerNames,
  driverMarkerPositions,
} from '@/__tests__/__mocks__/leafletTestMap';
import type { Driver } from '@/types/fleet';

let mockMap: L.Map;

jest.mock('react-leaflet', () => {
  const React = require('react');
  return {
    __esModule: true,
    MapContainer: ({ children, center, zoom, ...rest }: any) =>
      React.createElement(
        'div',
        {
          'data-testid': 'map-container',
          'data-center': center.join(','),
          'data-zoom': String(zoom),
          'aria-label': rest['aria-label'],
        },
        children,
      ),
    TileLayer: ({ url }: any) =>
      React.createElement('div', {
        'data-testid': 'tile-layer',
        'data-url': url,
      }),
    useMap: () => mockMap,
  };
});

function driver(id: string, lat: number, lng: number): Driver {
  return {
    id,
    name: `Driver ${id}`,
    phone: '+2348000000000',
    vehicleType: 'Van',
    vehiclePlate: `PLATE-${id}`,
    status: 'active',
    rating: 4.5,
    activeDeliveries: 1,
    completedDeliveries: 10,
    location: { lat, lng, updatedAt: '2026-04-25T00:00:00Z' },
  };
}

/** The cluster plugin removes replaced icons after its transition timer. */
function settle() {
  act(() => {
    jest.advanceTimersByTime(1000);
  });
}

/** Simulates the manager zooming the map over Lagos. */
function zoomTo(level: number) {
  act(() => {
    mockMap.setView([6.55, 3.45], level, { animate: false });
  });
  settle();
}

// Two drivers a few km apart: distinct at street zoom, one pin at country zoom.
const LAGOS_A = driver('a', 6.51, 3.41);
const LAGOS_B = driver('b', 6.59, 3.49);
// A third, far away in Abuja, that must never merge with the Lagos pair.
const ABUJA = driver('c', 9.06, 7.49);

describe('FleetMapClient', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockMap = createTestMap();
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  describe('base rendering', () => {
    it('renders the map shell and OpenStreetMap tiles', () => {
      render(<FleetMapClient drivers={[LAGOS_A]} />);

      expect(screen.getByTestId('map-container')).toBeInTheDocument();
      expect(screen.getByTestId('tile-layer')).toHaveAttribute(
        'data-url',
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      );
    });

    it('centres the map on the mean driver position', () => {
      render(<FleetMapClient drivers={[LAGOS_A, LAGOS_B]} />);

      const [lat, lng] = screen
        .getByTestId('map-container')
        .getAttribute('data-center')!
        .split(',')
        .map(Number);

      expect(lat).toBeCloseTo(6.55, 5);
      expect(lng).toBeCloseTo(3.45, 5);
    });

    it('skips drivers with invalid coordinates so the map still renders', () => {
      const broken = driver('bad', NaN, 3.4);
      const outOfRange = driver('oor', 120, 3.4);

      render(<FleetMapClient drivers={[LAGOS_A, broken, outOfRange]} />);

      expect(driverMarkerNames(mockMap)).toEqual(['Driver a']);
      // Centre is unaffected by the dropped drivers
      expect(screen.getByTestId('map-container')).toHaveAttribute(
        'data-center',
        '6.51,3.41',
      );
    });

    it('falls back to the default centre when there are no drivers', () => {
      render(<FleetMapClient drivers={[]} />);

      expect(screen.getByTestId('map-container')).toHaveAttribute(
        'data-center',
        '9.082,8.6753',
      );
    });

    it('renders one marker per driver when they are far apart', () => {
      render(<FleetMapClient drivers={[LAGOS_A, ABUJA]} />);

      expect(driverMarkerPositions(mockMap).sort()).toEqual(['6.51,3.41', '9.06,7.49']);
    });
  });

  describe('marker clustering', () => {
    it('merges nearby drivers when zoomed out and splits them when zoomed in', () => {
      render(<FleetMapClient drivers={[LAGOS_A, LAGOS_B, ABUJA]} />);

      expect(clusterCounts(mockMap)).toEqual([2]);
      expect(driverMarkerNames(mockMap)).toEqual(['Driver c']);

      zoomTo(13);

      expect(clusterCounts(mockMap)).toEqual([]);
      expect(driverMarkerNames(mockMap)).toEqual(['Driver a', 'Driver b']);
    });

    it('expands a cluster into individual drivers when it is clicked', () => {
      render(<FleetMapClient drivers={[LAGOS_A, LAGOS_B]} />);
      const cluster = mockMap.getContainer().querySelector('.marker-cluster')!;

      act(() => {
        fireEvent.click(cluster);
      });
      settle();

      expect(clusterCounts(mockMap)).toEqual([]);
      expect(driverMarkerNames(mockMap)).toEqual(['Driver a', 'Driver b']);
    });

    it('accounts for every driver in a fleet of over 1,000', () => {
      const fleet = Array.from({ length: 1200 }, (_, i) =>
        driver(String(i), 6.5 + (i % 40) * 0.001, 3.4 + Math.floor(i / 40) * 0.001),
      );

      render(<FleetMapClient drivers={fleet} />);

      const counts = clusterCounts(mockMap);
      expect(counts.reduce((sum, n) => sum + n, 0)).toBe(1200);
      expect(driverMarkerNames(mockMap)).toEqual([]);
    });
  });

  describe('live driver updates', () => {
    it('re-clusters when a driver location update arrives', () => {
      const { rerender } = render(<FleetMapClient drivers={[LAGOS_A, ABUJA]} />);
      expect(clusterCounts(mockMap)).toEqual([]);

      rerender(
        <FleetMapClient
          drivers={[LAGOS_A, { ...ABUJA, location: { ...LAGOS_A.location } }]}
        />,
      );

      expect(clusterCounts(mockMap)).toEqual([2]);
    });

    it('adds and removes markers as drivers come and go', () => {
      const { rerender } = render(<FleetMapClient drivers={[LAGOS_A]} />);

      rerender(<FleetMapClient drivers={[LAGOS_A, ABUJA]} />);
      expect(driverMarkerNames(mockMap)).toEqual(['Driver a', 'Driver c']);

      rerender(<FleetMapClient drivers={[]} />);
      expect(driverMarkerNames(mockMap)).toEqual([]);
    });

    it('updates the label when a driver is renamed', () => {
      const { rerender } = render(<FleetMapClient drivers={[LAGOS_A]} />);

      rerender(<FleetMapClient drivers={[{ ...LAGOS_A, name: 'Renamed' }]} />);
      act(() => {
        fireEvent.mouseOver(mockMap.getContainer().querySelector('.fleet-driver-marker')!);
      });

      expect(mockMap.getContainer().querySelector('.leaflet-tooltip')).toHaveTextContent('Renamed');
    });
  });

  describe('empty and edge cases', () => {
    it('renders no markers for an empty fleet', () => {
      render(<FleetMapClient drivers={[]} />);

      expect(driverMarkerNames(mockMap)).toEqual([]);
      expect(screen.getByTestId('tile-layer')).toBeInTheDocument();
    });

    it('does not interpret driver names as HTML', () => {
      render(<FleetMapClient drivers={[{ ...LAGOS_A, name: '<img src=x>' }]} />);
      act(() => {
        fireEvent.mouseOver(mockMap.getContainer().querySelector('.fleet-driver-marker')!);
      });

      const tooltip = mockMap.getContainer().querySelector('.leaflet-tooltip')!;
      expect(tooltip.querySelector('img')).toBeNull();
      expect(tooltip).toHaveTextContent('<img src=x>');
    });

    it('removes the cluster layer on unmount', () => {
      const { unmount } = render(<FleetMapClient drivers={[LAGOS_A]} />);

      unmount();

      expect(driverMarkerPositions(mockMap)).toEqual([]);
    });
  });
});

describe('FleetMapClient waypoint drag-and-drop reordering (Issue #832)', () => {
  const routeWaypoints = [
    {
      id: 'wp-1',
      coordinate: { latitude: 6.5244, longitude: 3.3792 },
      label: 'Apapa Port',
    },
    {
      id: 'wp-2',
      coordinate: { latitude: 6.6018, longitude: 3.3515 },
      label: 'Ikeja Hub',
    },
    {
      id: 'wp-3',
      coordinate: { latitude: 6.4281, longitude: 3.4219 },
      label: 'Victoria Island',
    },
  ];

  it('displays connection lines between waypoints and shows dashed drop zone preview while dragging', () => {
    const { fireEvent } = require('@testing-library/react');
    render(
      <FleetMapClient drivers={[LAGOS_A]} waypoints={routeWaypoints} />,
    );

    const connectionLine = screen.getByTestId('waypoint-connection-line');
    expect(connectionLine).toBeInTheDocument();
    expect(connectionLine).toHaveAttribute(
      'data-waypoint-order',
      'wp-1,wp-2,wp-3',
    );

    const waypointMarkers = screen.getAllByTestId('waypoint-marker');
    expect(waypointMarkers).toHaveLength(3);

    // Start dragging the first marker
    fireEvent.dragStart(waypointMarkers[0]);

    // Dashed drop preview appears
    const preview = screen.getByTestId('dashed-drop-preview');
    expect(preview).toBeInTheDocument();
    expect(preview).toHaveClass('border-dashed');

    // Drop zones highlight valid positions (positions 1 and 2 are valid drop targets for marker 0)
    const dropZones = screen.getAllByTestId('waypoint-drop-zone');
    expect(dropZones[0]).toHaveAttribute('data-valid-drop', 'false');
    expect(dropZones[1]).toHaveAttribute('data-valid-drop', 'true');
    expect(dropZones[2]).toHaveAttribute('data-valid-drop', 'true');
  });

  it('highlights the hovered drop zone and updates connection lines in real-time during drag', () => {
    const { fireEvent } = require('@testing-library/react');
    render(
      <FleetMapClient drivers={[LAGOS_A]} waypoints={routeWaypoints} />,
    );

    const waypointMarkers = screen.getAllByTestId('waypoint-marker');
    const dropZones = screen.getAllByTestId('waypoint-drop-zone');

    fireEvent.dragStart(waypointMarkers[0]);
    fireEvent.dragOver(dropZones[2]);

    // Drop zone 2 is highlighted
    expect(dropZones[2]).toHaveAttribute('data-highlighted', 'true');

    // Connection line updates in real-time to reflect the preview order (wp-2, wp-3, wp-1)
    const connectionLine = screen.getByTestId('waypoint-connection-line');
    expect(connectionLine).toHaveAttribute(
      'data-waypoint-order',
      'wp-2,wp-3,wp-1',
    );
    expect(connectionLine).toHaveAttribute(
      'data-positions',
      '6.6018,3.3515;6.4281,3.4219;6.5244,3.3792',
    );
  });

  it('snaps marker smoothly to valid drop position and updates route visualization after reorder', () => {
    const { fireEvent } = require('@testing-library/react');
    const onWaypointReorder = jest.fn();

    render(
      <FleetMapClient
        drivers={[LAGOS_A]}
        waypoints={routeWaypoints}
        onWaypointReorder={onWaypointReorder}
      />,
    );

    const waypointMarkers = screen.getAllByTestId('waypoint-marker');
    const dropZones = screen.getAllByTestId('waypoint-drop-zone');

    fireEvent.dragStart(waypointMarkers[0]);
    fireEvent.dragOver(dropZones[2]);
    fireEvent.drop(dropZones[2]);

    // Dashed preview disappears after drop
    expect(screen.queryByTestId('dashed-drop-preview')).not.toBeInTheDocument();

    // Callback received reordered array and route optimization result
    expect(onWaypointReorder).toHaveBeenCalledTimes(1);
    const [reordered] = onWaypointReorder.mock.calls[0];
    expect(reordered.map((w: { id: string }) => w.id)).toEqual([
      'wp-2',
      'wp-3',
      'wp-1',
    ]);

    // Updated markers and snapped state
    const updatedMarkers = screen.getAllByTestId('waypoint-marker');
    expect(updatedMarkers[2]).toHaveAttribute('data-waypoint-id', 'wp-1');
    expect(updatedMarkers[2]).toHaveAttribute('data-snapped', 'true');
  });
});
