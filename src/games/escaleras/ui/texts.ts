import { useLanguage, type Localized } from '../../../i18n';

const es = {
  start: 'Salida',
  board: (squares: number) => `Tablero de ${squares} casillas`,
  positions: (list: string) => `Posiciones: ${list}.`,
  position: (name: string, square: number) =>
    `${name} ${square === 0 ? 'en la salida' : `en la casilla ${square}`}`,
  jump: (from: number, to: number) => `de la ${from} a la ${to}`,
  ladders: (list: string) => `Escaleras: ${list}.`,
  snakes: (list: string) => `Serpientes: ${list}.`,
  roll: 'Lanzar',
  over: 'Partida terminada',
  yourTurn: (name: string) => `Te toca, ${name}`,
  waitFor: (name: string) => `Espera: juega ${name}`,
};

const en: typeof es = {
  start: 'Start',
  board: (squares) => `Board with ${squares} squares`,
  positions: (list) => `Positions: ${list}.`,
  position: (name, square) => `${name} ${square === 0 ? 'at the start' : `on square ${square}`}`,
  jump: (from, to) => `from ${from} to ${to}`,
  ladders: (list) => `Ladders: ${list}.`,
  snakes: (list) => `Snakes: ${list}.`,
  roll: 'Roll',
  over: 'Game over',
  yourTurn: (name) => `Your turn, ${name}`,
  waitFor: (name) => `Wait: ${name} is playing`,
};

const TEXTS: Localized<typeof es> = { es, en };

export const useLaddersTexts = () => TEXTS[useLanguage().language];
