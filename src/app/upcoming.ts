import type { Localized } from '../i18n';

/** Juegos anunciados en la portada. El que ya esté registrado deja de anunciarse. */
export const UPCOMING = [
  {
    id: 'damas',
    name: { es: 'Damas', en: 'Checkers' },
    description: {
      es: 'El clásico de capturas en diagonal, para dos.',
      en: 'The classic game of diagonal captures, for two.',
    },
  },
  {
    id: 'plagas',
    name: { es: 'Plagas en el huerto', en: 'Pests in the garden' },
    description: {
      es: 'Cuida tus cultivos y complica los del resto.',
      en: 'Look after your crops and make everyone else\'s harder.',
    },
  },
  {
    id: 'fuente',
    name: { es: 'Pasa la fuente', en: 'Pass the dish' },
    description: {
      es: 'Elige un plato, pasa el resto y arma la mejor mesa.',
      en: 'Pick a dish, pass the rest on and build the best table.',
    },
  },
  {
    id: 'vitral',
    name: { es: 'Vitral', en: 'Vitral' },
    description: {
      es: 'Reparte cristales de colores y completa tu ventana.',
      en: 'Deal out colored glass and complete your window.',
    },
  },
] as const satisfies readonly {
  id: string;
  name: Localized<string>;
  description: Localized<string>;
}[];
