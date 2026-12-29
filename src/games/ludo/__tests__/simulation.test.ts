// Propiedades en partidas completas con jugadas al azar: las posiciones se reconstruyen solo
// con el log (R36) y se comparan con el estado tras cada jugada.
import { describe, it } from 'vitest';
import { createRandom, nextInt, type PlayerId } from '../../../engine';
import { ludoGame } from '..';

const PLAYERS = ['ana', 'beto', 'caro', 'dani'];
const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
const START = { red: 0, green: 13, yellow: 26, blue: 39 };

function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function simulate(count: number, seed: number): void {
  const players = PLAYERS.slice(0, count);
  let state = ludoGame.setup(players, seed);
  // R3, escrito desde la especificación.
  const tokens = new Map<PlayerId, number[]>(players.map((p) => [p, [0, -1, -1, -1]]));
  const square = (player: PlayerId, progress: number) =>
    progress >= 0 && progress <= 50 ? (START[state.colors[player]!] + progress) % 52 : null;
  let chooser = createRandom(seed, 77);
  let seen = 0;

  for (let step = 0; !ludoGame.result(state); step++) {
    const context = () => `semilla ${seed}, ${count} jugadores, jugada ${step}`;
    check(step < 3000, `${context()}: no termina`);
    const player = state.current;
    const legal = ludoGame.legalMoves(state, player);
    check(legal.length > 0, `${context()}: sin jugadas`);
    const pick = nextInt(chooser, 0, legal.length - 1);
    chooser = pick.rng;
    const move = legal[pick.value]!;
    const next = ludoGame.applyMove(state, player, move);

    // R35: solo lanzar consume azar, y exactamente un número.
    if (move.type === 'roll') {
      const die = nextInt(state.rng, 1, 6);
      check(next.rng === die.rng && next.die === die.value, `${context()}: azar del lanzamiento`);
    } else check(next.rng === state.rng, `${context()}: ${move.type} consumió azar`);

    const added = next.log.slice(seen);
    seen = next.log.length;
    let destination: number | null = null;
    let eaten = 0;
    const victims = new Set<PlayerId>();
    for (const entry of added) {
      if (entry.type === 'moved') {
        const own = tokens.get(entry.player)!;
        check(entry.player === player && own[entry.token] === entry.from, `${context()}: moved.from`);
        const want: number = entry.from === -1 ? 0 : entry.from + state.die!;
        check(entry.to === want && (entry.from !== -1 || state.die === 6), `${context()}: moved.to`);
        own[entry.token] = entry.to;
        destination = square(player, entry.to);
      } else if (entry.type === 'captured') {
        const own = tokens.get(entry.player)!;
        check(entry.by === player && entry.player !== player, `${context()}: captured.by`);
        check(own[entry.token] === entry.from, `${context()}: captured.from`);
        check(entry.square === destination && square(entry.player, entry.from) === destination,
          `${context()}: captured.square`);
        check(!SAFE.includes(entry.square), `${context()}: captura en casilla segura`);
        own[entry.token] = -1;
        eaten++;
        victims.add(entry.player);
      }
    }
    // R18, R19: a una casilla no segura solo llegan fichas de un color sin capturarse.
    check(victims.size <= 1, `${context()}: capturas de ${[...victims].join()}`);
    // R18: tras mover a una casilla no segura no queda ningún rival en ella.
    if (destination !== null && !SAFE.includes(destination)) {
      for (const rival of players) {
        if (rival === player) continue;
        check(tokens.get(rival)!.every((p) => square(rival, p) !== destination),
          `${context()}: quedó un rival sin capturar`);
      }
    }
    check(eaten === 0 || next.current === player, `${context()}: captura sin tiro extra`);

    for (const p of players) {
      const own = next.tokens[p]!;
      check(own.length === 4, `${context()}: ${p} tiene ${own.length} fichas`);
      check(own.every((v) => Number.isInteger(v) && v >= -1 && v <= 56), `${context()}: ${own.join()}`);
      check(own.join() === tokens.get(p)!.join(),
        `${context()}: ${p} está en ${own.join()} y el log dice ${tokens.get(p)!.join()}`);
    }
    // R23, R24: el turno sigue o pasa al siguiente.
    const extra = added.some((e) => e.type === 'extraTurn');
    const passes = move.type !== 'roll' && !extra && !ludoGame.result(next);
    const turn = players[(players.indexOf(player) + (passes ? 1 : 0)) % count];
    check(next.current === turn, `${context()}: turno de ${next.current}, se esperaba ${turn}`);
    check(next.sixes >= 0 && next.sixes <= 3 && (!passes || next.sixes === 0), `${context()}: sixes`);
    state = next;
  }

  // R25, R26: un único jugador con 3 o más en la meta, y es el ganador.
  const done = players.filter((p) => tokens.get(p)!.filter((v) => v === 56).length >= 3);
  check(done.length === 1 && ludoGame.result(state)!.winners.join() === done[0],
    `semilla ${seed}, ${count} jugadores: ganador ${done.join()}`);
  check(tokens.get(done[0]!)!.filter((v) => v === 56).length === 3, `semilla ${seed}: más de 3`);
}

describe('R3, R18, R23 a R26, R30, R35, R36: partidas simuladas', () => {
  it.each([2, 3, 4])('200 partidas con %i jugadores', (count) => {
    for (let seed = 0; seed < 200; seed++) simulate(count, seed);
  }, 300_000);
});
