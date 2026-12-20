'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet.markercluster';
import type { Driver } from '@/types/fleet';

const CLUSTER_RADIUS_PX = 60;

const driverIcon = L.divIcon({
  className: 'fleet-driver-marker',
  html: '<span style="display:block;width:16px;height:16px;border-radius:9999px;background:#34d399;border:2px solid #10b981"></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

// Leaflet renders string tooltips as HTML, so names from the API go in as text.
function tooltipFor(name: string): HTMLElement {
  const node = document.createElement('span');
  node.textContent = name;
  return node;
}

/**
 * Keeps a Leaflet marker cluster group on `map` in sync with `drivers`.
 *
 * Markers are reconciled by driver id so a telemetry update only touches the
 * drivers that changed, which keeps large fleets responsive.
 */
export function useDriverMarkerCluster(map: L.Map, drivers: Driver[]): void {
  const groupRef = useRef<L.MarkerClusterGroup | null>(null);
  const markersRef = useRef(new Map<string, { marker: L.Marker; name: string }>());

  useEffect(() => {
    const markers = markersRef.current;
    const group = L.markerClusterGroup({
      maxClusterRadius: CLUSTER_RADIUS_PX,
      chunkedLoading: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      spiderfyOnMaxZoom: true,
    });
    map.addLayer(group);
    groupRef.current = group;

    return () => {
      map.removeLayer(group);
      group.clearLayers();
      markers.clear();
      groupRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    const markers = markersRef.current;
    const seen = new Set<string>();
    const added: L.Marker[] = [];

    for (const driver of drivers) {
      const { lat, lng } = driver.location;
      seen.add(driver.id);
      const existing = markers.get(driver.id);

      if (!existing) {
        const marker = L.marker([lat, lng], {
          icon: driverIcon,
          title: driver.name,
          alt: driver.name,
        }).bindTooltip(tooltipFor(driver.name), { direction: 'top', offset: [0, -8] });
        markers.set(driver.id, { marker, name: driver.name });
        added.push(marker);
        continue;
      }

      const current = existing.marker.getLatLng();
      // The cluster group listens for `move` and re-buckets the marker itself.
      if (current.lat !== lat || current.lng !== lng) existing.marker.setLatLng([lat, lng]);
      if (existing.name !== driver.name) {
        existing.marker.setTooltipContent(tooltipFor(driver.name));
        existing.name = driver.name;
      }
    }

    const removed: L.Marker[] = [];
    markers.forEach(({ marker }, id) => {
      if (seen.has(id)) return;
      removed.push(marker);
      markers.delete(id);
    });

    if (removed.length) group.removeLayers(removed);
    if (added.length) group.addLayers(added);
  }, [map, drivers]);
}
