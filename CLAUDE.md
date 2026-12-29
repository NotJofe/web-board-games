# Web de juegos de mesa

Web para jugar juegos de mesa desde el navegador. Proyecto personal, no comercial.

## Alcance actual

- Modo solitario contra bots.
- Modo multijugador en una sola pantalla, con varias personas en el mismo dispositivo.
- Sin servidor, base de datos ni cuentas. Las partidas se guardan en el navegador.
- El modo en línea queda para después. No lo implementes, pero no lo impidas: las reglas nunca deben depender de la pantalla ni del navegador.

## Juegos

| Orden | id | Nombre provisional | Mecánica de referencia | Jugadores |
|---|---|---|---|---|
| 1 | `escaleras` | Escaleras y serpientes | Tradicional | 2 a 6 |
| 2 | `ludo` | Ludo | Tradicional | 2 a 4 |
| 3 | `damas` | Damas | Tradicional | 2 |
| 4 | `plagas` | Plagas en el huerto | Tipo Virus! | 2 a 6 |
| 5 | `fuente` | Pasa la fuente | Tipo Sushi Go! | 2 a 5 |
| 6 | `vitral` | Vitral | Tipo Azul | 2 a 4 |

Los nombres de los tres últimos son provisionales. Hay que comprobar que no estén en uso antes de publicar.

### Contenido propio

En los juegos 4, 5 y 6 solo se toma como referencia la mecánica general:

- No uses el nombre comercial en la interfaz, el código, los archivos ni la promoción.
- No copies ni parafrasees de cerca el manual original.
- No imites ilustraciones, iconos, personajes ni diseño de cartas.
- La temática, los nombres de las cartas y los textos deben ser propios.

## Tecnología

- TypeScript en modo `strict`, React y Vite.
- Vitest y React Testing Library para las pruebas.
- CSS Modules. Sin librería de componentes ni motor gráfico.
- No agregues dependencias sin justificarlo y sin aprobación del usuario.
- Identificadores del código en inglés; textos de la interfaz y documentación en español.

Scripts que debe tener el proyecto: `npm run dev`, `build`, `test`, `lint` y `typecheck`.

## Estructura y responsables

| Ruta | Contenido | Responsable |
|---|---|---|
| `src/engine/` | Contrato, motor, azar y guardado | `arquitecto` |
| `docs/contrato.md` | Explicación del contrato | `arquitecto` |
| `docs/juegos/<id>.md` | Especificación de reglas | `reglas` |
| `src/games/<id>/types.ts`, `rules.ts`, `index.ts` | Lógica del juego | `reglas` |
| `src/games/<id>/bot.ts` | Rivales | `bots` |
| `src/games/<id>/ui/` | Tablero y cartas del juego | `interfaz` |
| `src/app/`, `src/components/` | Catálogo, configuración, mesa y piezas compartidas | `interfaz` |
| `src/games/<id>/content.ts` | Textos y manual para jugadores | `contenido` |
| `src/**/__tests__/` | Pruebas | `pruebas` |
| `src/games/registry.ts` y configuración raíz | Registro de juegos y configuración | conversación principal |

Cada rol modifica solo sus rutas. Si necesita un cambio en otra, lo informa en su resultado y no lo hace.

## Contrato común (borrador)

El arquitecto parte de este borrador y puede mejorarlo. Desde que el usuario lo apruebe, la fuente de verdad es `src/engine/types.ts`, y cambiarlo exige una nueva aprobación.

```ts
export type PlayerId = string;

export interface GameDefinition<State, Move, View> {
  id: string;
  minPlayers: number;
  maxPlayers: number;
  /** Crea la partida. El estado incluye el estado del generador de azar. */
  setup(players: PlayerId[], seed: number): State;
  /** Quiénes pueden actuar ahora. Más de uno si el turno es simultáneo. */
  activePlayers(state: State): PlayerId[];
  legalMoves(state: State, player: PlayerId): Move[];
  /** Función pura: devuelve un estado nuevo o lanza un error si la jugada no es válida. */
  applyMove(state: State, player: PlayerId, move: Move): State;
  /** Solo lo que ese jugador tiene derecho a ver. */
  viewFor(state: State, player: PlayerId): View;
  /** null mientras la partida continúa. Admite empates. */
  result(state: State): { winners: PlayerId[]; scores?: Record<PlayerId, number> } | null;
}

export interface Bot<View, Move> {
  chooseMove(view: View, legalMoves: Move[], random: () => number): Move;
}
```

### Reglas que no se rompen

1. El estado es serializable a JSON: sin clases, funciones, `Map`, `Set` ni `Date`.
2. `applyMove` no modifica el estado recibido.
3. Nada de `Math.random()` en motor, reglas o bots. La misma semilla y las mismas jugadas dan siempre la misma partida.
4. `src/engine/`, `rules.ts` y `bot.ts` no importan React ni usan el DOM. La única excepción es el módulo de guardado, que accede a `localStorage`.
5. La interfaz y los bots reciben `viewFor`, nunca el estado completo.
6. `viewFor` y `legalMoves` no revelan información oculta, como cartas ajenas o el orden del mazo.
7. Mientras la partida no termine, siempre hay algún jugador activo con al menos una jugada válida. Si el juego obliga a pasar, "pasar" es una jugada.

## Una sola pantalla

- En juegos con información oculta, entre dos personas aparece "Pasa el dispositivo a [nombre]". Las cartas se muestran solo cuando esa persona confirma.
- Con turnos simultáneos, cada persona elige por separado y todo se revela a la vez.
- Si solo juega una persona contra bots, esa pantalla no aparece.

## Coordinación (solo para la conversación principal)

Si eres un subagente, ignora esta sección y limítate a tu tarea.

La conversación principal reparte el trabajo, integra los resultados y consulta al usuario. Al delegar, indica siempre el juego, la tarea exacta, los archivos que debe leer y cuándo se considera terminada: el subagente no ve esta conversación.

### Fase 0: base

1. Prepara el proyecto con Vite, los scripts y la configuración de pruebas.
2. Delega en `arquitecto` el contrato y `docs/contrato.md`, validados en papel con `escaleras` y `plagas`.
3. **Detente y pide aprobación del contrato al usuario.**
4. Delega en `arquitecto` el motor y el guardado; luego en `pruebas` y `revisor`.
5. Delega en `interfaz` el catálogo, la configuración de partida y la mesa.

### Ciclo por juego

1. `reglas` escribe `docs/juegos/<id>.md`. **Detente y pide aprobación al usuario**, sobre todo si hay variantes posibles.
2. `reglas` programa la lógica.
3. `bots`, `interfaz` y `contenido` trabajan en paralelo. Usa Opus para `bots` en `damas` y `vitral`.
4. Agrega el juego a `src/games/registry.ts`.
5. `pruebas` prueba el juego a partir de la especificación.
6. `revisor` revisa. Pásale la lista de archivos modificados.
7. Devuelve cada fallo al rol responsable y repite los pasos 5 y 6. Si tras 3 vueltas sigue sin resolverse, consulta al usuario.

Completa `escaleras` de principio a fin antes de empezar otro juego. No trabajes en dos juegos a la vez salvo que el usuario lo pida.

## Un juego está terminado cuando

- `typecheck`, `lint`, `test` y `build` pasan.
- Se puede jugar una partida completa contra bots y otra entre personas en la misma pantalla.
- Al recargar la página, la partida continúa.
- Funciona en celular (360 px de ancho) y con teclado.
- El revisor no deja problemas bloqueantes.
