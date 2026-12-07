'use client';
import { useState } from 'react';
import GoogleMap from './GoogleMap';
import OsmMap from './OsmMap';
import { GOOGLE_KEY } from '@/lib/googleMaps';

// Usa o Google Maps quando há chave e o Google a aceita. Se a chave faltar, for recusada
// (cobrança inativa, endereço não liberado, chave inválida) ou o script não carregar,
// troca sozinho para o OpenStreetMap, que é grátis e não precisa de chave.
export default function CollectionMap(props) {
  const [provider, setProvider] = useState(GOOGLE_KEY ? 'google' : 'osm');

  const fallback = (reason) => {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`[EcoMapa] Google Maps indisponível (${reason}). Usando OpenStreetMap.`);
    }
    setProvider('osm');
  };

  return provider === 'google' ? <GoogleMap {...props} onFail={fallback} /> : <OsmMap {...props} />;
}
