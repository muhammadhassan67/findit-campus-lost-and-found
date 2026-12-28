import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';

const DEFAULT_CENTER = [33.6844, 73.0479];

export default function CampusMap({ items, onSelectItem }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const mappedItems = items.filter((i) => typeof i.lat === 'number' && typeof i.lng === 'number');

  useEffect(() => {
    if (!mapRef.current) return;

    if (!mapInstanceRef.current) {
      const center = mappedItems.length > 0 ? [mappedItems[0].lat, mappedItems[0].lng] : DEFAULT_CENTER;
      mapInstanceRef.current = L.map(mapRef.current).setView(center, 16);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(mapInstanceRef.current);
    }

    const map = mapInstanceRef.current;

    // Clear existing circleMarkers
    map.eachLayer((layer) => {
      if (layer instanceof L.CircleMarker) {
        map.removeLayer(layer);
      }
    });

    mappedItems.forEach((item) => {
      const isLost = item.type === 'lost';
      const marker = L.circleMarker([item.lat, item.lng], {
        radius: 10,
        fillColor: isLost ? '#1E1917' : '#DF5139',
        color: '#FFFFFF',
        weight: 2.5,
        opacity: 1,
        fillOpacity: 0.92,
      }).addTo(map);

      const popupEl = document.createElement('div');
      popupEl.className = 'text-xs space-y-1 min-w-[160px]';
      popupEl.innerHTML = `
        <div style="font-weight:700;text-transform:uppercase;color:${isLost ? '#1E1917' : '#C6402C'}">${item.type}</div>
        <div style="font-weight:700;font-size:13px;color:#1E1917">${item.title}</div>
        <div style="color:#6B5D57">${item.location}</div>
      `;
      const btn = document.createElement('button');
      btn.textContent = 'View Details & Matches';
      btn.style.cssText =
        'margin-top:6px;width:100%;padding:5px 8px;border-radius:999px;background:#DF5139;color:#fff;font-weight:600;border:none;cursor:pointer;';
      btn.onclick = () => onSelectItem(item.id);
      popupEl.appendChild(btn);

      marker.bindPopup(popupEl);
    });

    if (mappedItems.length > 1) {
      const bounds = L.latLngBounds(mappedItems.map((i) => [i.lat, i.lng]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 17 });
    }
  }, [items]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  return (
    <div className="glass-card space-y-4 rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="coral-gradient flex h-9 w-9 items-center justify-center rounded-xl text-white">
            <MapPin className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1E1917]">Interactive Campus Map</h2>
            <p className="text-xs text-[#6B5D57]">
              Showing {mappedItems.length} pinned item(s) across campus · Click any pin to inspect
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold text-[#1E1917]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border-2 border-white bg-[#1E1917]" /> Lost
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border-2 border-white bg-[#DF5139]" /> Found
          </span>
        </div>
      </div>

      <div
        ref={mapRef}
        className="h-[480px] w-full overflow-hidden rounded-2xl border border-white/50 shadow-inner"
      />
    </div>
  );
}
