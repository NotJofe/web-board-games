import { joinNames, useLanguage, type Localized } from '../../../i18n';

const es = {
  board: 'Tablero de Ludo',
  goalCount: (done: number, total: number) => `Meta ${done}/${total}`,
  roll: 'Lanzar',
  options: 'Opciones de jugada',
  over: 'Partida terminada',
  yourTurn: (name: string) => `Te toca, ${name}`,
  waitFor: (name: string) => `Espera: juega ${name}`,
  chooseToken: (name: string) => `Elige una ficha, ${name}`,
  threeSixes: 'Tres 6 seguidos: esta tirada no vale',
  noMoves: 'No puedes mover',
  onlyOption: 'Única opción',
  // Opciones de jugada.
  pass: 'Pasar',
  option: (token: number, action: string) => `Ficha ${token}: ${action}`,
  moves: (steps: number) => `avanza ${steps}`,
  leavesHome: 'sale de casa',
  captures: (rivals: readonly string[], tokens: number) =>
    `captura a ${joinNames('es', rivals)}${tokens > 1 ? ` (${tokens} fichas)` : ''}`,
  reachesGoal: 'llega a la meta',
  entersLane: (steps: number) => `avanza ${steps} y entra al pasillo`,
  safe: ' (segura)',
  // Descripción del tablero para lectores de pantalla.
  summary: (name: string, home: number, track: number, lane: number, goal: number) =>
    `${name}: ${home} en casa, ${track} en juego, ${lane} en el pasillo, ${goal} en la meta.`,
  tokenInfo: (tokens: readonly number[], left: number, safe: boolean) => {
    const who = `${tokens.length > 1 ? 'Fichas' : 'Ficha'} ${joinNames('es', tokens.map(String))}`;
    const steps = `${left} ${left === 1 ? 'paso' : 'pasos'}`;
    return `${who}: a ${steps} de la meta${safe ? ', en casilla segura' : ''}.`;
  },
};

export type LudoTexts = typeof es;

const en: LudoTexts = {
  board: 'Ludo board',
  goalCount: (done, total) => `Goal ${done}/${total}`,
  roll: 'Roll',
  options: 'Move options',
  over: 'Game over',
  yourTurn: (name) => `Your turn, ${name}`,
  waitFor: (name) => `Wait: ${name} is playing`,
  chooseToken: (name) => `Choose a token, ${name}`,
  threeSixes: "Three 6s in a row: this roll doesn't count",
  noMoves: "You can't move",
  onlyOption: 'Only option',
  pass: 'Pass',
  option: (token, action) => `Token ${token}: ${action}`,
  moves: (steps) => `moves ${steps}`,
  leavesHome: 'leaves home',
  captures: (rivals, tokens) =>
    `captures ${joinNames('en', rivals)}${tokens > 1 ? ` (${tokens} tokens)` : ''}`,
  reachesGoal: 'reaches the goal',
  entersLane: (steps) => `moves ${steps} into the home lane`,
  safe: ' (safe)',
  summary: (name, home, track, lane, goal) =>
    `${name}: ${home} at home, ${track} in play, ${lane} in the home lane, ${goal} in the goal.`,
  tokenInfo: (tokens, left, safe) => {
    const who = `${tokens.length > 1 ? 'Tokens' : 'Token'} ${joinNames('en', tokens.map(String))}`;
    const steps = `${left} ${left === 1 ? 'step' : 'steps'}`;
    return `${who}: ${steps} from the goal${safe ? ', on a safe square' : ''}.`;
  },
};

const TEXTS: Localized<LudoTexts> = { es, en };

export const useLudoTexts = () => TEXTS[useLanguage().language];
