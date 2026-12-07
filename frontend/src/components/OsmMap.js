'use client';
import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { DF_CENTER, DF_ZOOM } from '@/lib/constants';
import { pinKind } from '@/lib/geo';

// Mapa gratuito (OpenStreetMap + Leaflet), sem chave. Usado quando o Google Maps não está disponível.
// Os blocos do OSM são de uso gratuito e razoável; a atribuição é obrigatória.
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

const pinIcon = (L, p, selected = false) => L.divIcon({
  html: `<div class="eco-pin eco-pin--${pinKind(p.materials)}${selected ? ' is-selected' : ''}"><span class="eco-pin__pulse"></span><span class="eco-pin__core"></span></div>`,
  className: 'eco-pin-wrap',
  iconSize: [34, 34],
  iconAnchor: [17, 17]
});

// O Leaflet e o plugin de clusters dependem de window: carregados só no navegador.
async function loadLeaflet() {
  const L = (await import('leaflet')).default;
  window.L = L; // o leaflet.markercluster se registra no L global
  await import('leaflet.markercluster');
  return L;
}

export default function OsmMap({ points, selectedId, onSelect, userPos, focus, route }) {
  const el = useRef(null);
  const ctx = useRef(null);
  const prevSelected = useRef(null);
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  onSelectRef.current = onSelect;

  // Inicialização.
  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !el.current) return;
        const map = L.map(el.current, { center: DF_CENTER, zoom: DF_ZOOM, minZoom: 8, zoomControl: false });
        L.control.zoom({ position: 'bottomright', zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' }).addTo(map);
        map.attributionControl.setPrefix(false);
        L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
        map.on('click', () => onSelectRef.current(null));

        const cluster = L.markerClusterGroup({
          showCoverageOnHover: false,
          maxClusterRadius: 50,
          iconCreateFunction: (c) => L.divIcon({
            html: `<div class="eco-cluster"><span>${c.getChildCount()}</span></div>`,
            className: 'eco-cluster-wrap',
            iconSize: [46, 46]
          })
        });
        map.addLayer(cluster);

        ctx.current = { L, map, cluster, markers: new Map(), user: null, routeLines: [] };
        setReady(true);
      })
      .catch(() => { if (!cancelled) setFailed(true); });

    return () => {
      cancelled = true;
      ctx.current?.map.remove();
      ctx.current = null;
      setReady(false);
    };
  }, []);

  // Marcadores + enquadramento.
  useEffect(() => {
    if (!ready) return;
    const { L, map, cluster, markers } = ctx.current;
    cluster.clearLayers();
    markers.clear();
    prevSelected.current = null;

    const list = points.map((p) => {
      const marker = L.marker([p.latitude, p.longitude], {
        title: p.name,
        icon: pinIcon(L, p)
      });
      marker.on('click', (e) => { L.DomEvent.stopPropagation(e); onSelectRef.current(p.id); });
      markers.set(p.id, { marker, point: p });
      return marker;
    });
    cluster.addLayers(list);

    const coords = points.map((p) => [p.latitude, p.longitude]);
    if (userPos) coords.push([userPos.lat, userPos.lng]);
    if (coords.length === 1) map.setView(coords[0], 15);
    else if (coords.length > 1) map.fitBounds(coords, { padding: [60, 60], maxZoom: 16 });
  }, [ready, points, userPos]);

  // Região sem pontos: centraliza se houver coordenadas cadastradas.
  useEffect(() => {
    if (!ready || !focus) return;
    ctx.current.map.setView([focus.lat, focus.lng], 13);
  }, [ready, focus]);

  // Seleção: abre o cluster, se preciso, e destaca o marcador.
  useEffect(() => {
    if (!ready) return;
    const { L, map, cluster, markers } = ctx.current;
    const prev = markers.get(prevSelected.current);
    if (prev) prev.marker.setIcon(pinIcon(L, prev.point));
    const cur = markers.get(selectedId);
    if (cur) {
      cur.marker.setIcon(pinIcon(L, cur.point, true));
      cluster.zoomToShowLayer(cur.marker, () => map.panTo([cur.point.latitude, cur.point.longitude]));
    }
    prevSelected.current = selectedId;
  }, [ready, selectedId]);

  // Posição do usuário.
  useEffect(() => {
    if (!ready) return;
    const c = ctx.current;
    if (c.user) { c.user.remove(); c.user = null; }
    if (userPos) {
      c.user = c.L.marker([userPos.lat, userPos.lng], {
        icon: c.L.divIcon({ html: '<div class="eco-user"></div>', className: 'eco-pin-wrap', iconSize: [18, 18], iconAnchor: [9, 9] }),
        zIndexOffset: 2000,
        interactive: false
      }).addTo(c.map);
    }
  }, [ready, userPos]);

  // Rota desenhada (brilho + linha), se algum dia for fornecida.
  useEffect(() => {
    if (!ready) return;
    const c = ctx.current;
    c.routeLines.forEach((l) => l.remove());
    c.routeLines = [];
    if (!route || route.length < 2) return;
    c.routeLines = [
      c.L.polyline(route, { color: '#00D9FF', opacity: 0.25, weight: 12, interactive: false }).addTo(c.map),
      c.L.polyline(route, { color: '#00D9FF', opacity: 0.95, weight: 4, interactive: false }).addTo(c.map)
    ];
    c.map.fitBounds(route, { paddingTopLeft: [60, 90], paddingBottomRight: [60, 260] });
  }, [ready, route]);

  return (
    <>
      <div ref={el} className="eco-map eco-map--osm" role="application" aria-label="Mapa interativo de pontos de coleta" />
      {failed && (
        <div className="eco-map-fallback" role="alert">
          <strong>Não foi possível carregar o mapa</strong>
          <span>Verifique sua conexão e recarregue a página. A lista de pontos continua disponível ao lado.</span>
        </div>
      )}
    </>
  );
}
