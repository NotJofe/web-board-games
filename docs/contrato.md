# Contrato común de los juegos

El contrato es el acuerdo que cumplen todos los juegos para que el resto de la web (mesa, bots, guardado) los trate igual. Agregar un juego nuevo no debe obligar a cambiar nada de lo demás.

Los tipos exactos están en `src/engine/types.ts`. Si este documento y ese archivo se contradicen, manda el archivo. Una vez aprobado, cambiarlo exige una nueva aprobación.

## La idea en un minuto

Un juego es un conjunto de funciones sin memoria propia. Reciben la partida y responden preguntas:

| Función | Pregunta que responde |
|---|---|
| `setup` | ¿Cómo empieza la partida? |
| `activePlayers` | ¿Quién puede jugar ahora? |
| `legalMoves` | ¿Qué puede hacer esta persona? |
| `applyMove` | ¿Cómo queda la partida después de esta jugada? |
| `viewFor` | ¿Qué tiene derecho a ver esta persona? |
| `result` | ¿Terminó? ¿Quién ganó? |

Hay tres clases de datos:

- **Estado (`State`)**: la partida completa, con secretos incluidos. Solo lo manejan el motor y las reglas.
- **Jugada (`Move`)**: una acción, como `{ type: 'roll' }`. Siempre es un objeto.
- **Vista (`View`)**: lo que ve un jugador. Es lo único que reciben la pantalla y los bots, junto con las jugadas válidas.

El ciclo es siempre el mismo: se pregunta quién está activo, se le muestran su vista y sus jugadas, elige una y `applyMove` devuelve el estado siguiente. Se repite hasta que `result` deja de ser `null`.

Además, cada juego declara estos datos:

- `id`, `minPlayers` y `maxPlayers`.
- `hasHiddenInfo`: si hay cosas que unos ven y otros no. La mesa lo usa para saber si debe mostrar "Pasa el dispositivo a...".
- `stateVersion`: un número que se aumenta cuando cambia la forma del estado. Así se descartan solo las partidas guardadas de ese juego, no las de todos.

## Decisiones

### 1. El azar

Un generador con semilla es una lista de números que parece azarosa, pero que siempre sale igual si se empieza por el mismo sitio. Eso permite repetir una partida exacta para encontrar un error.

- `setup` recibe la semilla y crea el generador. El juego guarda su posición en el campo `rng` del estado.
- Cuando una jugada necesita azar, `applyMove` toma el número y guarda la nueva posición en el estado que devuelve.
- Un juego sin azar, como `damas`, no necesita `rng`.

**Cómo se evita que llegue a la vista.** Quien conozca `rng` puede predecir los dados y el mazo. Por eso:

1. `viewFor` construye la vista campo por campo. No se permite copiar el estado entero y borrar lo secreto (`{ ...state }`): un campo nuevo se filtraría sin que nadie lo note.
2. La semilla se queda en el motor. No se entrega a la pantalla ni a los bots, y el juego no la guarda aparte.
3. Una prueba común a todos los juegos cambia solo `rng` y comprueba que `viewFor` y `legalMoves` no cambian. Otra busca que no exista ningún campo `rng` dentro de la vista.

Los tipos por sí solos no detectan esta filtración; la detectan las pruebas. Y todo esto protege lo que muestran la pantalla y los bots, no de alguien que abra las herramientas del navegador: sin servidor, la partida completa está en su dispositivo.

### 2. Elegir a la vez

- La elección es una jugada normal. `applyMove` la guarda en el estado, en un campo privado del juego.
- Quien ya eligió deja de estar en `activePlayers`; los demás siguen. No se puede cambiar la elección.
- `viewFor` muestra a cada uno su propia elección. De los demás solo dice si ya eligieron.
- La jugada de la última persona guarda su elección y resuelve la ronda en el mismo paso. Nunca queda una ronda completa sin resolver.

En una sola pantalla las personas eligen por turnos, pero nadie ve lo que eligieron las anteriores.

### 3. Qué pasó en la última jugada

La posición de las fichas no basta: no dice qué salió en el dado ni quién atacó. Y entre dos turnos de una persona pueden jugar varios rivales. Por eso **toda vista incluye `log`**, una lista de lo ocurrido.

- El juego escribe las entradas dentro de `applyMove`. Cada juego define las suyas, por ejemplo `{ type: 'rolled', player: 'p1', value: 5 }`.
- El registro del estado puede tener secretos. `viewFor` entrega a cada jugador su versión: Ana lee "robaste un tomate" y Beto lee "Ana robó 1 carta".
- La lista solo crece, y una entrada ya mostrada nunca cambia. Si algo secreto se revela después, se agrega una entrada nueva.
- La mesa recuerda cuántas entradas vio cada persona y le muestra las siguientes. Eso sirve para animar, para el resumen de los bots y para continuar tras recargar.
- Las entradas llevan identificadores, no frases. Los textos en español salen de `content.ts`.

La lista completa ocupa poco: una partida larga tiene unos cientos de entradas pequeñas.

### 4. Que todo se pueda guardar

La partida se guarda como texto JSON, que no admite cualquier cosa. El tipo `Serializable` revisa estados, jugadas y vistas, también por dentro. Si alguien pone un `Map`, `Set`, `Date`, una función o `undefined`, `npm run typecheck` falla.

No hay que hacer nada especial: funciona igual con `interface` y con `type`. Dos detalles:

- Para "vacío" se usa `null`, no `undefined`. Un campo opcional (`campo?: string`) sí se admite.
- Los tipos no detectan `NaN` ni `Infinity`, que JSON convierte en `null`, ni lo que se declare como `any` u `object`. Lo cubre la prueba que convierte el estado a JSON y lo recupera.

### 5. El azar de los bots

El bot no trae su propio azar: el motor le pasa la función `random`.

- El motor usa para los bots **otro generador**, creado a partir de la semilla pero separado del `rng` del juego. Así un bot no gasta ni adivina los dados. Su posición se guarda con la partida, fuera del estado del juego.
- Si hay varios activos, primero juegan los bots, de uno en uno y en el orden de `activePlayers`; después, las personas. Así el orden no depende de la velocidad del dispositivo.
- La elección del bot se aplica como cualquier jugada. Con la semilla y la lista ordenada de jugadas se repite la partida sin necesidad de los bots.
- Con la misma semilla, los mismos bots y las mismas jugadas humanas, los bots deciden siempre igual.

### 6. El registro de juegos

Cada juego tiene tipos distintos, pero todos deben caber en una lista. `GameEntry` une las reglas de un juego con sus bots y comprueba que encajen. `AnyGameEntry` es la versión general para la lista:

```ts
const ludo: GameEntry<LudoState, LudoMove, LudoView> = {
  definition: ludoGame,
  bots: { easy: easyBot, normal: normalBot },
};

export const games: readonly AnyGameEntry[] = [escaleras, ludo];
```

No hace falta `any` ni convertir tipos. El precio es que, a través de la lista, TypeScript no puede impedir que se entregue el estado de un juego a otro. Lo evita una regla sencilla: quien usa el motor busca el juego por su `id`, y el motor rechaza una partida que sea de otro juego.

Esto depende de que las funciones del contrato se escriban como métodos (`setup(...): State`) y no como propiedades (`setup: (...) => State`). No hay que cambiar ese estilo.

El tablero de cada juego es de React, así que no aparece en el contrato. `src/games/registry.ts` puede agregarlo con la misma técnica.

### 7. Final, empates y puntajes

- `winners` tiene al menos un jugador. Si tiene varios, empataron entre ellos.
- `scores` solo aparece en juegos con puntos, y entonces incluye a todos.
- El juego decide quién gana, con sus desempates. La pantalla no debe deducirlo de los puntajes.
- Cuando `result` no es `null`, `activePlayers` queda vacío.

### 8. Sin opciones de partida

Ningún juego de la lista necesita que el usuario elija variantes. Las dudas, como la versión de `damas`, se resuelven una sola vez en su especificación.

## Reglas que los tipos no pueden comprobar

Las revisan las pruebas y el revisor:

1. `applyMove` no modifica el estado recibido.
2. `applyMove` acepta exactamente las jugadas de `legalMoves`, comparadas por su contenido. Con cualquier otra lanza un error.
3. `legalMoves` devuelve una lista vacía a quien no está activo.
4. Mientras la partida siga, hay alguien activo, y todo jugador activo tiene al menos una jugada. Si toca pasar, "pasar" es una jugada.
5. Cambiar algo oculto para un jugador no cambia su `viewFor` ni su `legalMoves`.
6. Si `hasHiddenInfo` es `false`, la vista es la misma para todos.
7. `log` solo crece.

## Validación en papel

Los datos y nombres son ejemplos. Las reglas definitivas se fijarán en la especificación de cada juego.

### `escaleras`: sin decisiones ni información oculta

Juegan Ana (`p1`) y un bot (`p2`). `hasHiddenInfo` es `false`.

| Paso | Qué ocurre |
|---|---|
| 1. `setup(['p1','p2'], 42)` | Estado: `rng`, `positions: { p1: 0, p2: 0 }`, `current: 'p1'`, `log: []`. |
| 2. `activePlayers` | `['p1']`. |
| 3. `legalMoves(p1)` | `[{ type: 'roll' }]`. No hay decisión, pero sí una jugada: la pantalla muestra el botón "Lanzar". Para `p2` es `[]`. |
| 4. `applyMove(p1, roll)` | Sale 4. Ana llega a la 4, hay una escalera y sube a la 14. Se guardan el nuevo `rng`, la posición y `current: 'p2'`. |
| 5. `log` | Dos entradas: `rolled` (valor 4) y `climbed` (de 4 a 14). La pantalla anima el dado y luego la subida. |
| 6. `viewFor` | Posiciones, turno y `log`. Sin `rng`. Igual para ambos. |
| 7. Turno del bot | Recibe una sola jugada y la devuelve. El dado lo lanza `applyMove`, no el bot. |
| 8. Final | Al llegar a la meta: `result` da `{ winners: ['p1'] }`, sin `scores`, y `activePlayers` queda vacío. |

**Conclusión:** encaja. "Lanzar" no revela el número antes de tiempo, porque el dado sale al aplicar la jugada.

### `plagas`: mano oculta, ataques, robar y descartar

Juegan Ana (`p1`), Beto (`p2`) y un bot (`p3`), con 3 cartas en la mano. `hasHiddenInfo` es `true`.

**1. Inicio.** `setup` baraja con la semilla y reparte. El estado guarda `rng`, `hands`, `deck`, `discard`, `gardens`, `current` y `log`.

**2. Lo que ve Ana.** Su mano, todos los huertos, el descarte visible, cuántas cartas tiene cada rival y cuántas quedan en el mazo. No ve manos ajenas, el orden del mazo ni `rng`.

**3. Sus jugadas.** `legalMoves(p1)` da opciones completas, con su objetivo:

- `{ type: 'play', card: 'c17', target: { player: 'p2', plant: 'tomato' } }`
- `{ type: 'discard', cards: ['c17'] }`, y las demás combinaciones de su mano: 7 como máximo con 3 cartas.

Todas salen de su mano y de lo que está en la mesa, así que no revelan nada. Preguntar por `p2` da `[]`. Los identificadores de carta tampoco deben delatar qué carta es a quien no la ve.

**4. Ataque.** Ana ataca el tomate de Beto. En un solo `applyMove`: la plaga llega al huerto de Beto, Ana roba una carta y el turno pasa a Beto. Beto no tenía que estar activo para recibir el ataque.

| Entrada en el estado | Lo que lee Ana | Lo que lee Beto |
|---|---|---|
| `attacked`: de `p1` a `p2`, tomate | Igual | Igual |
| `drew`: `p1`, carta `c30` | Robaste `c30` | Ana robó 1 carta |

**5. Cambio de persona.** Las cartas de Ana desaparecen y sale "Pasa el dispositivo a Beto". Cuando él confirma, la mesa pide `viewFor(p2)` y muestra las entradas que aún no ha visto: el ataque.

**6. Descarte.** Beto cambia 2 cartas. Su registro dice cuáles; el de los demás, solo la cantidad, si las reglas las descartan boca abajo.

**7. Mazo agotado.** Si falta mazo al robar, `applyMove` baraja el descarte con `rng` y guarda la nueva posición. Si tampoco hay descarte, se roba lo que haya. Quien se quede sin cartas tiene la jugada `{ type: 'pass' }`.

**8. Turno del bot.** Recibe `viewFor(p3)` y sus jugadas. Ve quién va ganando, pero no las manos. Si ataca a Ana, ella lo verá en su próximo turno aunque Beto juegue antes.

**9. Final.** Con un huerto completo: `{ winners: ['p2'] }`.

**Conclusión:** encaja, pero exigió dos agregados al borrador: `log`, porque sin él Ana no sabría qué hizo el bot antes del turno de Beto, y `hasHiddenInfo`, porque la mesa no tenía cómo saber cuándo ocultar la pantalla.

### `fuente`: elección simultánea

Tres jugadores, cada uno con su mano. El estado incluye `choices: { p1: null, p2: null, p3: null }`.

1. `activePlayers` da los tres. El bot `p3` elige primero; quedan `['p1','p2']`.
2. Ana elige `c5`. Quedan `['p2']`. La vista de Beto dice que Ana y el bot ya eligieron, pero no qué. Si se cambia la elección de Ana, la vista de Beto queda idéntica.
3. Beto elige. En ese mismo paso se revelan las tres cartas, se vacía `choices` y las manos pasan al siguiente. El `log` recibe una entrada `revealed` con las tres.
4. Al final, `scores` trae los puntos de todos y `winners` a quien gane tras el desempate, o a varios si persiste.

**Conclusión:** encaja sin agregar nada más.

### `damas`: capturas en cadena

Cada salto es una jugada.

1. Ana captura con `{ from: 'c3', to: 'e5' }`. La misma ficha puede capturar otra vez, así que el estado guarda `chainFrom: 'e5'`.
2. `activePlayers` sigue siendo `['p1']`, y `legalMoves` da solo los saltos desde `e5`. "Un turno" y "una jugada" no son lo mismo: el turno pasa cuando el juego lo decide.
3. Sin más capturas, `chainFrom` vuelve a `null` y juega el rival.
4. Si la especificación obliga a elegir la cadena más larga, `legalMoves` ofrece solo los saltos que la siguen.
5. Quien no puede mover pierde: `result` ya no es `null`, así que no hace falta "pasar". Un empate es `{ winners: ['p1','p2'] }`.

**Conclusión:** encaja. El `log` lleva una entrada por salto y se anima uno a uno.

## Qué cambió respecto al borrador

| Cambio | Motivo |
|---|---|
| `log` obligatorio en la vista (`BaseView`) | Mostrar dados, ataques y turnos de bots sin revelar secretos. |
| `hasHiddenInfo` | Saber cuándo mostrar "Pasa el dispositivo". |
| `stateVersion` | Descartar partidas guardadas antiguas de un solo juego. |
| `Serializable` | Detectar al compilar lo que no se puede guardar. |
| `RandomState` | Dar nombre al dato que va en `rng`. |
| `GameEntry` y `AnyGameEntry` | Registrar juegos distintos sin `any`, con bots normal y fácil. |
| `GameResult` | Dar nombre al resultado. Su contenido es el del borrador. |

Las seis funciones del juego y la del bot conservan la forma del borrador.

## Cómo usar el motor

Todo se importa desde `src/engine`. Una partida (`Match`) reúne el estado del juego, los jugadores, la semilla, el azar de los bots y cuánto ha visto cada persona. Las funciones no la modifican: devuelven una nueva.

La pantalla guarda la `Match`, pero no lee su `state` ni su `seed`. Pregunta con estas funciones:

| Para... | Función |
|---|---|
| Empezar | `createMatch(game, seats, newSeed())` |
| Saber quién actúa, con los bots primero | `getNextSeat` (`null` si terminó) |
| Dibujar la mesa de alguien | `getView` y `getLegalMoves` |
| Aplicar la jugada de una persona | `playMove` |
| Jugar **un** turno de bot | `playBotMove` |
| Mostrar lo nuevo y anotarlo como visto | `getUnseenLog` y `markLogSeen` |
| Conocer el resultado | `getResult` |
| Guardar, recuperar y borrar | `saveMatch`, `loadMatch` y `deleteMatch` |

- **Pausas de los bots.** El motor no usa temporizadores. Mientras `getNextSeat` dé un bot, la mesa espera un momento, llama a `playBotMove` y repite. Si la persona sale de la mesa, basta con cancelar esa espera.
- **Lo ya visto** está dentro de la partida, así que se conserva al recargar.
- **Guardado.** Hay una partida guardada por juego. `saveMatch` devuelve `false` si no pudo guardar. `loadMatch` borra lo que no puede usar y devuelve `null`: datos dañados, otra versión o un estado que las reglas no logran leer. Un daño que deje un estado creíble, como una ficha en otra casilla, no se detecta. Tampoco si se alteran a la vez los puestos y `seen` (lo que ha visto cada persona) de forma que coincidan. Si por eso las reglas fallan durante la partida, la mesa captura el error y ofrece empezar otra.

En `rules.ts`, cada función de azar devuelve el valor y la nueva posición, que hay que guardar:

```ts
const rng = createRandom(seed); // en setup
const roll = nextInt(state.rng, 1, 6); // en applyMove
return { ...state, rng: roll.rng, lastRoll: roll.value };
```

También están `shuffle`, que devuelve una copia barajada, y `nextNumber`.

## Qué falta

La base ya está: motor, azar, guardado, batería de pruebas común (`src/engine/__tests__/contract.ts`) y pantallas comunes (`src/app/`, `src/components/` y `src/games/registry.ts`). Faltan los juegos, empezando por `escaleras`.

Un juego con información oculta debe pasar `alterHidden` a la batería, una función que cambia lo que un jugador no ve; sin ella, la batería falla.
