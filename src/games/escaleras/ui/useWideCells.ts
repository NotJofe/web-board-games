import { useSyncExternalStore } from 'react';

/** El mismo corte que usa la hoja de estilos para las pantallas anchas. */
const QUERY = '(min-width: 52rem)';

const media = () =>
  typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null;

function subscribe(onChange: () => void) {
  const list = media();
  list?.addEventListener?.('change', onChange);
  return () => list?.removeEventListener?.('change', onChange);
}

/** `true` si hay sitio para casillas más anchas que altas. Sin `matchMedia`, cuadradas. */
export const useWideCells = () => useSyncExternalStore(subscribe, () => media()?.matches === true);
