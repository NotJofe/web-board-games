// Contrato común de los juegos. Explicación y ejemplos en docs/contrato.md.
// Este archivo solo contiene tipos: ni código ejecutable ni juegos concretos.

/** Identificador de un jugador, persona o bot. No es el nombre que se muestra. */
export type PlayerId = string;

/**
 * Estado del generador de azar. Se guarda en el estado de la partida, en un campo
 * llamado `rng`, y nunca se copia a la vista.
 */
export type RandomState = number;

/**
 * Comprueba que los campos de un objeto sobreviven a JSON. Lo que no se puede guardar
 * (funciones, `undefined`, `Map`, `Set`, `Date`, `bigint`) se vuelve `never` y no compila.
 * Un campo opcional (`campo?: T`) sí vale; para "vacío" usa `null`.
 */
export type Serializable<T> = { [K in keyof T]: SerializableValue<T[K]> };

type SerializableValue<T> = T extends string | number | boolean | null
  ? T
  : T extends (...args: never[]) => unknown
    ? never
    : T extends object
      ? Serializable<T>
      : never;

/** Lo que toda vista debe traer. Cada juego la amplía con sus propios datos. */
export interface BaseView {
  /**
   * Lo ocurrido desde el inicio, en orden y según lo que este jugador puede saber.
   * Solo crece: una entrada ya mostrada no cambia ni desaparece.
   */
  log: readonly object[];
}

/** Reglas de un juego. Todas sus funciones son puras. */
export interface GameDefinition<
  State extends Serializable<State>,
  Move extends Serializable<Move>,
  View extends BaseView & Serializable<View>,
> {
  id: string;
  /** Se aumenta al cambiar la forma de `State`: descarta partidas guardadas antiguas. */
  stateVersion: number;
  minPlayers: number;
  maxPlayers: number;
  /** `true` si algún jugador ve algo que otro no. Activa "Pasa el dispositivo". */
  hasHiddenInfo: boolean;
  /** Crea la partida. `players` viene en el orden de la mesa. */
  setup(players: PlayerId[], seed: number): State;
  /** Quiénes pueden actuar ahora. Varios si eligen a la vez; ninguno si terminó. */
  activePlayers(state: State): PlayerId[];
  /** Todas las jugadas válidas de ese jugador. Vacío si no está activo. */
  legalMoves(state: State, player: PlayerId): Move[];
  /** Devuelve un estado nuevo, o lanza un error si la jugada no está en `legalMoves`. */
  applyMove(state: State, player: PlayerId, move: Move): State;
  /** Solo lo que ese jugador tiene derecho a ver. Nunca incluye `rng`. */
  viewFor(state: State, player: PlayerId): View;
  /** `null` mientras la partida continúa. */
  result(state: State): GameResult | null;
}

export interface GameResult {
  /** Al menos uno. Varios significa empate entre ellos. */
  winners: PlayerId[];
  /** Puntaje de todos los jugadores, si el juego usa puntos. Es solo informativo. */
  scores?: Record<PlayerId, number>;
}

export interface Bot<View, Move> {
  /** Devuelve una de `legalMoves`, que nunca llega vacío. `random` da un número en [0, 1). */
  chooseMove(view: View, legalMoves: Move[], random: () => number): Move;
}

/** Un juego con sus bots, tal como se guarda en el registro. */
export interface GameEntry<
  State extends Serializable<State>,
  Move extends Serializable<Move>,
  View extends BaseView & Serializable<View>,
> {
  definition: GameDefinition<State, Move, View>;
  /** `easy` se omite si el juego no tiene decisiones. */
  bots: { normal: Bot<View, Move>; easy?: Bot<View, Move> };
}

/**
 * Cualquier juego, sin conocer sus tipos concretos. Quien lo usa solo transporta los
 * estados y las jugadas: nunca los inventa ni los pasa de un juego a otro.
 */
export type AnyGameEntry = GameEntry<object, object, BaseView>;
