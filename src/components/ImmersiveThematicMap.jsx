import React, { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { optimizedImageUrl } from '../utils/images';

const escapeHtml = (value = '') =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

const categoryFallback = {
  murals: '🎨',
  beyond: '✦',
  parking: 'P',
  food: '🍴'
};

function markerIcon(item, active) {
  const hasImage = Boolean(item.image);
  const fallback = categoryFallback[item.category] || '•';
  const thumbnail = import.meta.env.PROD
    ? optimizedImageUrl(item.image, 160, import.meta.env.VITE_IMAGE_RELEASE || '')
    : item.image;
  const source = thumbnail !== item.image
    ? `<source type="image/webp" srcset="${escapeHtml(thumbnail)}" />` : '';

  const html = hasImage
    ? `<div class="leaflet-preview-marker ${escapeHtml(item.category)} ${active ? 'active' : ''}">
         <picture>${source}<img src="${escapeHtml(item.image)}" alt="" decoding="async" /></picture>
       </div>`
    : `<div class="leaflet-preview-marker icon-only ${escapeHtml(item.category)} ${active ? 'active' : ''}">
         <span>${escapeHtml(fallback)}</span>
       </div>`;

  return L.divIcon({
    className: 'leaflet-preview-marker-wrap',
    html,
    iconSize: active ? [58, 58] : [48, 48],
    iconAnchor: active ? [29, 58] : [24, 48]
  });

}

export default function ImmersiveThematicMap({ items, selectedKey, onSelect, offline = false, onTilesUnavailable, language }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const tileErrorRef = useRef(onTilesUnavailable);
  tileErrorRef.current = onTilesUnavailable;
  const markersRef = useRef(new Map());
  const lastBoundsRef = useRef(null);
  const onSelectRef = useRef(onSelect);
  const selectedRef = useRef(selectedKey);
  onSelectRef.current = onSelect;
  selectedRef.current = selectedKey;

  const validItems = useMemo(
    () => items.filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng)),
    [items]
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: true
    }).setView([43.3647, 10.5997], 16);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const invalidate = () => map.invalidateSize();
    window.addEventListener('resize', invalidate);
    const timer = setTimeout(invalidate, 80);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', invalidate);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markersRef.current.clear();
      lastBoundsRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || offline) return;
    let errors=0;
    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom:20, attribution:'&copy; OpenStreetMap contributors'
    }).addTo(map);
    tiles.on('tileerror', () => {if(++errors >= 3) tileErrorRef.current?.();});
    tiles.on('tileload', () => {errors=0;});
    return () => { tiles.off(); if(map.hasLayer(tiles)) map.removeLayer(tiles); };
  },[offline]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersRef.current.clear();
    if (!validItems.length) return;

    validItems.forEach((item) => {
      const icon = markerIcon(item, selectedRef.current === item.key);
      const marker = L.marker([item.lat, item.lng], {
        icon,
        riseOnHover: true,
        title: item.title
      }).addTo(layer);

      marker.on('click', () => onSelectRef.current(item.key));
      markersRef.current.set(item.key, { marker, item, active: selectedRef.current === item.key });
    });

    // Fit only when the set of geographical points changes, never on a marker tap.
    const signature = JSON.stringify(validItems.map(item => [item.key, item.lat, item.lng]));
    if (signature !== lastBoundsRef.current) {
      lastBoundsRef.current = signature;
      const bounds = L.latLngBounds(validItems.map(item => [item.lat, item.lng]));
      if (validItems.length === 1) {
        map.setView(bounds.getCenter(), 17, { animate: true });
      } else {
        map.fitBounds(bounds.pad(0.16), { animate: true, maxZoom: 17 });
      }
    }
    const timer = setTimeout(() => map.invalidateSize({ pan: false }), 50);
    return () => clearTimeout(timer);
  }, [validItems]);

  useEffect(() => {
    for (const [key, entry] of markersRef.current) {
      const active = key === selectedKey;
      if (entry.active !== active) {
        entry.marker.setIcon(markerIcon(entry.item, active));
        entry.active = active;
      }
      entry.marker.setZIndexOffset(active ? 100 : 0);
    }
  }, [selectedKey, validItems]);

  return <div ref={containerRef} className={'leaflet-thematic-map' + (offline ? ' offline-point-map' : '')} aria-label={offline ? (language === 'en' ? 'Geographical point map, no street tiles' : 'Mappa geografica dei punti, senza strade') : undefined}/>;
}
