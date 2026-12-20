import L from 'leaflet';

/**
 * A real Leaflet map for jsdom, which has no layout engine: the container is
 * given a fixed size so the marker cluster plugin can work out what is visible.
 */
export function createTestMap(): L.Map {
  const container = document.createElement('div');
  Object.defineProperty(container, 'clientWidth', { value: 800 });
  Object.defineProperty(container, 'clientHeight', { value: 600 });
  document.body.appendChild(container);
  return L.map(container, { maxZoom: 19, zoomAnimation: false }).setView([7.8, 5.4], 6);
}

export function driverMarkerNames(map: L.Map): string[] {
  return Array.from(map.getContainer().querySelectorAll('.fleet-driver-marker'))
    .map((el) => el.getAttribute('title') ?? '')
    .sort();
}

export function clusterCounts(map: L.Map): number[] {
  return Array.from(map.getContainer().querySelectorAll('.marker-cluster'))
    .map((el) => Number(el.textContent))
    .sort();
}

export function driverMarkerPositions(map: L.Map): string[] {
  const positions: string[] = [];
  map.eachLayer((layer) => {
    if (layer instanceof L.Marker && layer.options.icon?.options.className === 'fleet-driver-marker') {
      const { lat, lng } = layer.getLatLng();
      positions.push(`${lat},${lng}`);
    }
  });
  return positions;
}
