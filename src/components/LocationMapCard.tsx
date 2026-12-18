import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, ExternalLink, Radio } from 'lucide-react';

interface LocationMapCardProps {
  latitude: number;
  longitude: number;
  locationName?: string;
  isLiveLocation?: boolean;
  dark: boolean;
}

export function LocationMapCard({
  latitude,
  longitude,
  locationName,
  isLiveLocation = false,
  dark,
}: LocationMapCardProps) {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!mapElRef.current) return;
    if (!mapInstanceRef.current) {
      const map = L.map(mapElRef.current, {
        center: [latitude, longitude],
        zoom: 14,
        zoomControl: false,
        attributionControl: false,
        dragging: true,
        scrollWheelZoom: false,
      });

      const tileUrl = dark
        ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
        : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

      L.tileLayer(tileUrl, { maxZoom: 19 }).addTo(map);

      const marker = L.circleMarker([latitude, longitude], {
        radius: 9,
        color: '#ffffff',
        weight: 3,
        fillColor: '#06b6d4',
        fillOpacity: 1,
      }).addTo(map);

      L.circle([latitude, longitude], {
        radius: 120,
        color: '#8b5cf6',
        weight: 1.5,
        fillColor: '#06b6d4',
        fillOpacity: 0.14,
      }).addTo(map);

      mapInstanceRef.current = map;
      markerRef.current = marker;
    } else {
      mapInstanceRef.current.setView([latitude, longitude], 14);
      markerRef.current?.setLatLng([latitude, longitude]);
    }

    return () => {
      // keep alive across re-renders unless unmount
    };
  }, [latitude, longitude, dark]);

  useEffect(() => {
    return () => {
      mapInstanceRef.current?.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  const mapsHref = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=15/${latitude}/${longitude}`;

  return (
    <div className="w-[240px] sm:w-[270px] rounded-2xl overflow-hidden border border-white/25 dark:border-white/15 bg-slate-100/90 dark:bg-slate-900/90">
      <div className="relative h-[145px] w-full bg-gradient-to-br from-cyan-500/20 via-blue-500/15 to-violet-500/20">
        <div ref={mapElRef} className="w-full h-full" />
        {isLiveLocation && (
          <div className="absolute top-2 left-2 z-[400] px-2.5 py-1 rounded-full bg-slate-950/75 text-cyan-300 text-[10px] font-semibold inline-flex items-center gap-1 backdrop-blur-md">
            <Radio className="w-3 h-3" />
            Live pin
          </div>
        )}
      </div>
      <div className="px-3 py-2.5 flex items-center justify-between gap-2 text-slate-900 dark:text-white">
        <div className="min-w-0">
          <div className="text-xs font-semibold flex items-center gap-1 truncate">
            <MapPin className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
            <span className="truncate">{locationName || 'Shared Location'}</span>
          </div>
          <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {latitude.toFixed(4)}, {longitude.toFixed(4)}
          </div>
        </div>
        <a
          href={mapsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="w-8 h-8 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0 hover:bg-cyan-500/25 transition-colors"
          aria-label="Open map location"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
