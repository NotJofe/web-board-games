/** Juegos anunciados en la portada. El que ya esté registrado deja de anunciarse. */
export const UPCOMING = [
  { id: 'damas', name: 'Damas', description: 'El clásico de capturas en diagonal, para dos.' },
  {
    id: 'plagas',
    name: 'Plagas en el huerto',
    description: 'Cuida tus cultivos y complica los del resto.',
  },
  {
    id: 'fuente',
    name: 'Pasa la fuente',
    description: 'Elige un plato, pasa el resto y arma la mejor mesa.',
  },
  {
    id: 'vitral',
    name: 'Vitral',
    description: 'Reparte cristales de colores y completa tu ventana.',
  },
] as const;
