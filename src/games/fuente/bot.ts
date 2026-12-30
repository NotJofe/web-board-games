// Rivales de Pasa la fuente. Deciden solo con la vista y las jugadas ofrecidas, sin recordar
// fuentes anteriores (R32). Las citas (R#) son de docs/juegos/fuente.md.
import type { Bot, PlayerId } from '../../engine';
import {
  DECK_COMPOSITION,
  DISH_TYPE,
  HAND_SIZE_BY_COUNT,
  MAKI_PIECES,
  ROUNDS,
  makiPieces,
  makiPrizes,
  mochiPoints,
  passDirection,
} from './rules';
import type { Card, CardKind, DishType, FuenteMove, FuenteView } from './types';

const KINDS = Object.keys(DECK_COMPOSITION) as CardKind[];
const DISHES = [...new Set(KINDS.map((kind) => DISH_TYPE[kind]))];

const TUNING = {
  /** Escenarios sorteados para las carreras de maki y de mochi. */
  samples: 120,
  /** Cuánto más que su proporción en la baraja acaba tomando alguien lo que busca. */
  nigiriTaste: 2.4,
  sauceTaste: 0.8,
  makiTaste: 1.3,
  mochiTaste: 0.8,
  /** Probabilidad de poder quedarse la pareja de tempura cuando aparece. */
  partnerTake: 0.35,
  /** Lo mismo para un tipo nuevo que sume al jengibre. */
  varietyTake: 0.35,
  /** Peso de lo que se le deja a quien recibe la fuente, repartido entre los rivales. */
  denial: 0.6,
};

/** Lo que se sabe en esta elección. */
interface Context {
  view: FuenteView;
  me: PlayerId;
  /** Cartas que cada quien recibirá después de esta elección. */
  left: number;
  /** Proporción de cada carta entre las que no se han visto. */
  share: Record<CardKind, number>;
  /** Maki y mochis futuros sorteados: `[escenario][jugador]`. El último hueco es el propio. */
  maki: Race;
  mochi: Race;
}

/** Sorteos comunes a todas las cartas que se comparan, para no decidir por ruido. */
interface Race {
  /** Con las elecciones que les quedan a los rivales (incluida la de ahora). */
  rivals: number[][];
  /** Con las que quedan después de tomar la carta que se evalúa. */
  own: number[];
}

/** Cartas sin ver: la baraja menos lo ya servido (público) y la fuente propia. */
function unseenShare(view: FuenteView): Record<CardKind, number> {
  const count = { ...DECK_COMPOSITION } as Record<CardKind, number>;
  for (const event of view.log) {
    if (event.type !== 'revealed' && event.type !== 'lastCards') continue;
    for (const card of Object.values(event.cards)) count[card.kind] -= 1;
  }
  for (const card of view.hand) count[card.kind] -= 1;
  const total = KINDS.reduce((sum, kind) => sum + count[kind], 0);
  return Object.fromEntries(
    KINDS.map((kind) => [kind, total > 0 ? count[kind] / total : 0]),
  ) as Record<CardKind, number>;
}

function drawRace(
  rivals: number,
  picks: number,
  chance: number,
  value: (random: () => number) => number,
  random: () => number,
  ownPicks = picks,
): Race {
  const total = (times: number) => {
    let sum = 0;
    for (let i = 0; i < times; i++) if (random() < chance) sum += value(random);
    return sum;
  };
  const race: Race = { rivals: [], own: [] };
  for (let s = 0; s < TUNING.samples; s++) {
    race.rivals.push(Array.from({ length: rivals }, () => total(picks + 1)));
    race.own.push(total(ownPicks));
  }
  return race;
}

/** Premio esperado para quien tiene `mine` frente a las cantidades `others`. */
function expectedPrize(
  race: Race,
  mine: number,
  others: readonly number[],
  prizes: (values: number[]) => number[],
): number {
  let sum = 0;
  for (let s = 0; s < TUNING.samples; s++) {
    const draws = race.rivals[s] as number[];
    const values = others.map((value, i) => value + (draws[i] as number));
    values.push(mine + (race.own[s] as number));
    sum += prizes(values)[values.length - 1] as number;
  }
  return sum / TUNING.samples;
}

function count(table: readonly Card[], kind: CardKind): number {
  return table.filter((card) => card.kind === kind).length;
}

/** Probabilidad de acabar teniendo algo que ocupa `share` de la baraja. */
function reach(share: number, left: number, take: number): number {
  let miss = 1;
  for (let size = 1; size <= left; size++) miss *= 1 - take * (1 - (1 - share) ** size);
  return 1 - miss;
}

/** Cuántos tipos, sin contar el jengibre, se espera tener al cerrar la ronda (R18). */
function expectedVariety(context: Context, table: readonly Card[]): number {
  const present = new Set<DishType>(table.map((card) => DISH_TYPE[card.kind]));
  let total = 0;
  let hoped = 0;
  for (const dish of DISHES) {
    if (dish === 'ginger') continue;
    if (present.has(dish)) total += 1;
    else {
      const share = KINDS.filter((kind) => DISH_TYPE[kind] === dish).reduce(
        (sum, kind) => sum + context.share[kind],
        0,
      );
      hoped += reach(share, context.left, TUNING.varietyTake);
    }
  }
  return total + Math.min(hoped, context.left);
}

/** Puntos que se espera sacar de una mesa, contando lo que aún puede llegar. */
function tableValue(context: Context, player: PlayerId, table: readonly Card[]): number {
  const { view, share, left } = context;
  const others = view.players.filter((other) => other !== player);

  const nigiri = count(table, 'nigiri');
  const sauces = count(table, 'soySauce');
  const moreNigiri = left * share.nigiri * TUNING.nigiriTaste;
  const moreSauces = left * share.soySauce * TUNING.sauceTaste;
  // Los nigiris y salsas que faltan por llegar solo cuentan por lo que multiplican.
  let value = 2 * nigiri + 2 * (sauces * (nigiri + moreNigiri) + moreSauces * nigiri);

  const shrimp = count(table, 'shrimpTempura');
  const vegetable = count(table, 'vegetableTempura');
  value += 8 * Math.min(shrimp, vegetable);
  const loose = Math.abs(shrimp - vegetable);
  if (loose > 0) {
    const partner = shrimp > vegetable ? 'vegetableTempura' : 'shrimpTempura';
    const chance = reach(share[partner], left, TUNING.partnerTake);
    value += 8 * chance * (loose > 1 ? 1 + 0.3 * chance : 1);
  }

  const puffer = count(table, 'pufferfish');
  if (puffer === 1) value += 5 - (left > 0 ? 7 * share.pufferfish : 0);
  else if (puffer > 1) value -= puffer;

  if (count(table, 'ginger') > 0) value += expectedVariety(context, table);

  value += expectedPrize(
    context.maki,
    makiPieces(table),
    others.map((other) => makiPieces(view.tables[other] as Card[])),
    makiPrizes,
  );

  const mochis = (view.mochis[player] as number) + count(table, 'mochi');
  value +=
    count(table, 'mochi') +
    expectedPrize(
      context.mochi,
      mochis,
      others.map(
        (other) =>
          (view.mochis[other] as number) + count(view.tables[other] as Card[], 'mochi'),
      ),
      (values) => mochiPoints(values).map((points, i) => points - (values[i] as number)),
    );
  return value;
}

/** Cuánto mejora la mesa de `player` al tomar `card`. */
function gain(context: Context, player: PlayerId, card: Card, base: number): number {
  const table = context.view.tables[player] as Card[];
  return tableValue(context, player, table.concat(card)) - base;
}

function buildContext(view: FuenteView, random: () => number): Context {
  const share = unseenShare(view);
  // En la última elección, la carta que falta se conoce (ver `chooseNormal`): no se sortea otra.
  const forced = view.lastCardOptions ? 1 : 0;
  const picks = view.handSize - 1;
  const left = picks - forced;
  const rivals = view.players.length - 1;
  const futureRounds = ROUNDS - view.round;
  const perRound = (HAND_SIZE_BY_COUNT[view.players.length] as number) - 1;
  const makiShare = share.maki2 + share.maki3;
  const threes = makiShare > 0 ? share.maki3 / makiShare : 0;
  return {
    view,
    me: view.viewer,
    left,
    share,
    maki: drawRace(
      rivals,
      picks,
      makiShare * TUNING.makiTaste,
      (next) => (next() < threes ? (MAKI_PIECES.maki3 as number) : (MAKI_PIECES.maki2 as number)),
      random,
      left,
    ),
    mochi: drawRace(
      rivals,
      picks + futureRounds * perRound,
      share.mochi * TUNING.mochiTaste,
      () => 1,
      random,
      left + futureRounds * perRound,
    ),
  };
}

function cardOf(view: FuenteView, move: FuenteMove): Card {
  return view.hand.find((card) => card.id === move.card) as Card;
}

/** La jugada de mayor nota; los empates se sortean. */
function pickBest(
  legalMoves: FuenteMove[],
  random: () => number,
  score: (move: FuenteMove) => number,
): FuenteMove {
  let best: FuenteMove[] = [];
  let bestScore = -Infinity;
  for (const move of legalMoves) {
    const value = score(move);
    if (value > bestScore + 1e-9) {
      best = [move];
      bestScore = value;
    } else if (value >= bestScore - 1e-9) best.push(move);
  }
  const move = best[best.length > 1 ? Math.floor(random() * best.length) : 0];
  if (!move) throw new Error('El bot de Pasa la fuente no recibió ninguna jugada válida');
  return move;
}

function chooseNormal(
  view: FuenteView,
  legalMoves: FuenteMove[],
  random: () => number,
): FuenteMove {
  const context = buildContext(view, random);
  const { me } = context;
  const step = passDirection(view.round) === 'next' ? 1 : -1;
  const count = view.players.length;
  const receiver = view.players[(view.players.indexOf(me) + step + count) % count] as PlayerId;
  const ownBase = tableValue(context, me, view.tables[me] as Card[]);
  const theirBase = tableValue(context, receiver, view.tables[receiver] as Card[]);
  const theirs = view.hand.map((card) => ({
    id: card.id,
    gain: gain(context, receiver, card, theirBase),
  }));
  // En la última elección llega una de dos cartas conocidas: se promedian las dos.
  const coming = view.lastCardOptions?.map((kind): Card => ({ id: -1, kind }));
  const ownGain = (card: Card) => {
    if (!coming) return gain(context, me, card, ownBase);
    const table = (view.tables[me] as Card[]).concat(card);
    const total = coming.reduce(
      (sum, next) => sum + tableValue(context, me, table.concat(next)),
      0,
    );
    return total / coming.length - ownBase;
  };
  return pickBest(legalMoves, random, (move) => {
    const left = Math.max(0, ...theirs.filter((item) => item.id !== move.card).map((i) => i.gain));
    return ownGain(cardOf(view, move)) - (TUNING.denial / (count - 1)) * left;
  });
}

/** Cuánto se deja llevar el bot fácil por una corazonada. */
const EASY_NOISE = 4;

/** Valor a ojo: mira solo su mesa y no calcula carreras ni lo que deja pasar. */
function roughValue(view: FuenteView, table: readonly Card[], card: Card): number {
  const left = view.handSize - 1;
  switch (card.kind) {
    case 'nigiri':
      return 2 + 2 * count(table, 'soySauce');
    case 'soySauce':
      return 2 * count(table, 'nigiri') + (left >= 3 ? 2 : 0);
    case 'maki2':
    case 'maki3':
      return (MAKI_PIECES[card.kind] as number) * 1.2;
    case 'shrimpTempura':
    case 'vegetableTempura': {
      const partner = card.kind === 'shrimpTempura' ? 'vegetableTempura' : 'shrimpTempura';
      if (count(table, partner) > count(table, card.kind)) return 8;
      return left >= 2 ? 3 : 0;
    }
    case 'ginger':
      if (count(table, 'ginger') > 0) return 0;
      return new Set(table.map((item) => DISH_TYPE[item.kind])).size + Math.min(2, left);
    case 'pufferfish': {
      const have = count(table, 'pufferfish');
      return have === 0 ? 4 : have === 1 ? -7 : -1;
    }
    case 'mochi':
      return 2;
  }
}

function chooseEasy(
  view: FuenteView,
  legalMoves: FuenteMove[],
  random: () => number,
): FuenteMove {
  const table = view.tables[view.viewer] as Card[];
  const spoils = (move: FuenteMove) =>
    cardOf(view, move).kind === 'pufferfish' && count(table, 'pufferfish') === 1;
  // Ni distraído se arruina un pez globo si hay otra cosa que tomar.
  const sensible = legalMoves.filter((move) => !spoils(move));
  return pickBest(sensible.length > 0 ? sensible : legalMoves, random, (move) => {
    return roughValue(view, table, cardOf(view, move)) + random() * EASY_NOISE;
  });
}

export const fuenteNormalBot: Bot<FuenteView, FuenteMove> = {
  chooseMove: (view, legalMoves, random) =>
    legalMoves.length < 2
      ? pickBest(legalMoves, random, () => 0)
      : chooseNormal(view, legalMoves, random),
};

export const fuenteEasyBot: Bot<FuenteView, FuenteMove> = {
  chooseMove: (view, legalMoves, random) =>
    legalMoves.length < 2
      ? pickBest(legalMoves, random, () => 0)
      : chooseEasy(view, legalMoves, random),
};
