# Vitral: reglas

Id: `vitral`. De 2 a 4 jugadores. Cada quien es aprendiz en un taller de vidrieras: toma vidrios de colores, los prepara en su banco y los monta en su ventanal. Gana quien junte más puntos.

Estado: **aprobada**. Las variantes elegidas están en el apartado 9. El nombre del juego es provisional.

### Nombres

| Nombre | Qué es | En el código |
|---|---|---|
| Vidrio | Cada pieza de color | `GlassColor` |
| Saco | De donde salen los vidrios al azar | `bag` |
| Horno | Donde van los vidrios descartados, para volver a usarse | `kiln` |
| Bandeja | Pequeño grupo de hasta 4 vidrios del que se toma | `trays` |
| Mesón | El centro, donde caen las sobras de las bandejas | `center` |
| Banco | Las 5 filas donde cada quien prepara sus vidrios | `rows` |
| Ventanal | La cuadrícula de 5 × 5 que cada quien va completando | `wall` |
| Cajón de roturas | Los vidrios que no caben; restan puntos | `broken` |
| Llave del taller | Marca de quién abre la ronda siguiente | `key` |

En el texto, filas, columnas y bandejas se cuentan desde 1. En el código (jugadas, estado y registro) se cuentan **desde 0**.

## 1. Preparación

- **R1.** Juegan de 2 a 4 jugadores, en el orden en que se anotaron (orden de la mesa).
- **R2.** El saco empieza con los 100 vidrios y el horno vacío.
- **R3.** Se preparan las bandejas según cuántos jueguen y se llenan como indica R27:

| Jugadores | Bandejas | Vidrios por ronda (como máximo) |
|---|---|---|
| 2 | 5 | 20 |
| 3 | 7 | 28 |
| 4 | 9 | 36 |

- **R4.** Cada jugador empieza con 0 puntos y con el banco, el ventanal y el cajón de roturas vacíos.
- **R5.** El mesón empieza sin vidrios y con la llave del taller. La primera ronda la abre el primero de la mesa. No se sortea.

## 2. Componentes

- **R6.** 100 vidrios de 5 colores, 20 de cada uno. Los vidrios del mismo color son iguales entre sí: no tienen identificador.

| Orden | Color | Aspecto | En el código |
|---|---|---|---|
| 1 | Ámbar | naranja | `amber` |
| 2 | Esmeralda | verde | `emerald` |
| 3 | Amatista | violeta | `amethyst` |
| 4 | Cuarzo | rosa | `quartz` |
| 5 | Perla | blanco lechoso | `pearl` |

Este orden se usa siempre que haya que recorrer los colores. Además del color, cada vidrio lleva en pantalla un símbolo propio, para distinguirlo sin ver colores (lo define la interfaz).

- **R7.** Bandejas (R3) y una llave del taller.
- **R8. Banco:** 5 filas. La fila 1 admite 1 vidrio; la 2, 2 vidrios; y así hasta la fila 5, que admite 5. En una fila solo hay vidrios de **un color** a la vez. La fila *n* del banco alimenta la fila *n* del ventanal.
- **R9. Ventanal:** cuadrícula de 5 × 5. Cada casilla tiene un color fijo, igual para todos los jugadores, y cada color aparece **una vez en cada fila y una vez en cada columna**:

| | Col. 1 | Col. 2 | Col. 3 | Col. 4 | Col. 5 |
|---|---|---|---|---|---|
| **Fila 1** | Ámbar | Esmeralda | Amatista | Cuarzo | Perla |
| **Fila 2** | Amatista | Cuarzo | Perla | Ámbar | Esmeralda |
| **Fila 3** | Perla | Ámbar | Esmeralda | Amatista | Cuarzo |
| **Fila 4** | Esmeralda | Amatista | Cuarzo | Perla | Ámbar |
| **Fila 5** | Cuarzo | Perla | Ámbar | Esmeralda | Amatista |

Con índices desde 0 (fila `r`, columna `c`, color `k` según R6): `k = (c + 2r) mod 5`, y la columna del color `k` en la fila `r` es `c = (k - 2r) mod 5`, siempre con resultado de 0 a 4 (en JavaScript, `((k - 2 * r) % 5 + 5) % 5`).

- **R10. Cajón de roturas:** 7 huecos que se llenan en orden. La llave del taller también ocupa un hueco.

| Hueco | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Resta | 1 | 1 | 2 | 2 | 2 | 3 | 3 |
| Resta acumulada | 1 | 2 | 4 | 6 | 8 | 11 | 14 |

## 3. Turno

La partida se juega por rondas. En cada ronda los jugadores toman vidrios por turnos, en el orden de la mesa (después del último va el primero), empezando por quien abre la ronda, hasta que no quede ningún vidrio en las bandejas ni en el mesón.

- **R11. Una jugada por turno.** Quien tiene el turno elige **de dónde** toma, **qué color** y **en qué fila** lo pone. Son una sola jugada:

```ts
{ type: 'take', source: number | 'center', color: GlassColor, row: number | null }
```

`source` es el número de bandeja (desde 0) o `'center'` (el mesón). `row` es la fila del banco (0 a 4) o `null`, que significa mandar todo al cajón de roturas.

- **R12. Se toman todos.** Se toman **todos** los vidrios de ese color que haya en esa fuente. No se puede tomar solo una parte.
- **R13. Desde una bandeja:** los vidrios de otros colores pasan al mesón y la bandeja queda vacía hasta la ronda siguiente.
- **R14. Desde el mesón:** los demás colores se quedan. La **primera persona** de la ronda que toma del mesón recibe además la llave del taller. Es obligatorio y no se puede rechazar. La llave ocupa el primer hueco libre del cajón de roturas **antes** que los vidrios sobrantes de esa misma jugada. Si el cajón está lleno, la persona tiene la llave igual, pero no ocupa hueco ni resta.
- **R15. Fila permitida.** Una fila del banco se puede elegir para un color solo si cumple las tres condiciones:
  1. está vacía, o ya tiene ese mismo color;
  2. no está llena;
  3. la fila correspondiente del ventanal **no tiene todavía** ese color.
- **R16. Sobrantes.** En la fila elegida se ponen todos los vidrios que quepan; no se puede poner menos. El resto va al cajón de roturas.
- **R17. Directo al cajón.** Elegir `row: null` está permitido **siempre**, aunque haya filas permitidas (ver P1). Si no hay ninguna fila permitida, es la única opción para ese color.
- **R18. Cajón lleno.** Los vidrios que no caben en los 7 huecos van directamente al horno y no restan.
- **R19. Jugadas legales.** `legalMoves` de quien tiene el turno: por cada bandeja con vidrios (de menor a mayor) y después el mesón; por cada color presente en esa fuente (orden de R6); cada fila permitida de menor a mayor y, al final, `null`. Dos bandejas con el mismo contenido dan jugadas distintas. Los demás jugadores, y todos cuando la partida terminó, tienen la lista vacía.
- **R20. Siempre hay jugada.** Mientras quede un vidrio en una bandeja o en el mesón, quien tiene el turno puede tomarlo y usar `row: null`. No existe la jugada de pasar. `activePlayers` es siempre una sola persona, o ninguna si la partida terminó.
- **R21. Cambio de turno.** Si tras la jugada quedan vidrios, le toca a la siguiente persona de la mesa. Si no queda ninguno, en ese mismo `applyMove` se resuelve el fin de ronda (apartado 4). No hay un paso de "continuar".

**Ejemplo.** La bandeja 2 tiene 2 amatistas, 1 ámbar y 1 cuarzo. Ana toma las amatistas y las pone en su fila 3, vacía: quedan 2 de 3. El ámbar y el cuarzo pasan al mesón.

## 4. Fin de ronda

- **R22. Orden.** Se resuelve cada jugador en el orden de la mesa y, dentro de cada uno, sus filas **de la 1 a la 5**.
- **R23. Filas llenas.** De cada fila llena del banco, un vidrio pasa a la casilla de su color en esa fila del ventanal y **puntúa en ese momento** (R24), con el ventanal como esté entonces, incluidos los vidrios montados antes en esta misma resolución. Los demás vidrios de la fila (capacidad menos 1) van al horno y la fila queda vacía. Las filas **sin llenar se conservan** para la ronda siguiente.
- **R24. Puntos al montar un vidrio.** Sea `h` la cantidad de vidrios seguidos, sin huecos, en su fila del ventanal contando el nuevo; y `v`, lo mismo en su columna. Las diagonales no cuentan.

| Caso | Puntos |
|---|---|
| `h = 1` y `v = 1` | 1 |
| `h > 1` y `v = 1` | `h` |
| `h = 1` y `v > 1` | `v` |
| `h > 1` y `v > 1` | `h + v` |

- **R25. Roturas.** Después de montar, se resta la suma de los huecos ocupados (R10). La cuenta de la ronda es: `puntos = máximo(0, puntos anteriores + puntos de montaje - resta)`. El mínimo 0 se aplica **una sola vez**, al final. Los vidrios del cajón van al horno y el cajón queda vacío.
- **R26. Llave y siguiente ronda.** Quien tenga la llave abre la ronda siguiente; la llave vuelve al mesón. Si nadie la tomó (nadie tomó del mesón, porque no le llegó ningún vidrio), abre quien abrió esta ronda.

Después de R25 se comprueba si la partida termina (R29). Si no termina, empieza la ronda siguiente.

### Reposición

- **R27. Llenar bandejas.** Se llenan de la primera a la última, cada una hasta 4 vidrios, sacando **uno por uno** al azar del saco. Si el saco está vacío y todavía hacen falta vidrios, **todo** el horno pasa al saco y se sigue. Los vidrios que ya estaban en el saco se usan antes de vaciar el horno.
- **R28. Faltan vidrios.** Si saco y horno están vacíos, se deja de llenar: la última bandeja puede quedar incompleta y las siguientes vacías. La ronda se juega con lo que haya. Con 4 jugadores esto es normal hacia la ronda 5.

**Sorteo.** Cada vidrio consume exactamente un número: `nextInt(rng, 1, total)`, donde `total` son los vidrios del saco; se recorren los colores en el orden de R6, acumulando sus cantidades, hasta alcanzar el número. El saco se guarda como cantidades por color, así que no tiene orden. No hay otro azar en la partida.

**Nada se pierde ni se duplica.** En todo momento, para cada color: saco + horno + bandejas + mesón + bancos + ventanales + cajones de roturas = 20.

## 5. Final y puntaje

- **R29. Cuándo termina.** Solo al final de una ronda, después de montar y restar a **todos** los jugadores. Termina si ocurre alguna de estas cosas:
  1. alguien tiene al menos **una fila horizontal completa** en su ventanal (5 casillas);
  2. acaba de terminar la **ronda 10** (ver P2);
  3. no se puede empezar otra ronda porque, al llenar las bandejas, no hay ningún vidrio en el saco ni en el horno.

Montar una fila completa no corta la ronda en curso: la ronda ya terminó cuando se monta.

- **R30. Bonificaciones finales**, una sola vez, al terminar:

| Por cada... | Puntos |
|---|---|
| Fila horizontal completa del ventanal | 2 |
| Columna completa del ventanal | 7 |
| Color con sus 5 vidrios montados | 10 |

Se suman después de las roturas de la última ronda (el mínimo de R25 ya se aplicó). Las filas del banco sin llenar no valen ni restan.

- **R31. Ganador:** más puntos. Si hay empate, gana quien tenga más filas horizontales completas. Si persiste, comparten la victoria.
- **R32.** `result` es `null` hasta que se cumple R29. Después devuelve `winners` (en el orden de la mesa) y `scores` con el total de todos, bonificaciones incluidas.

### La partida siempre termina

- Cada jugada saca al menos un vidrio de las bandejas y del mesón, y durante la ronda no entra ninguno. Una ronda tiene como máximo `4 × bandejas` jugadas: 20, 28 o 36.
- Sin más reglas, las rondas podrían no acabar nunca: si todos mandan siempre a roturas, nadie completa filas y los vidrios vuelven del horno una y otra vez. Tampoco bastaría prohibir R17, porque pueden quedar filas a medias esperando un color que ya no sale.
- Por eso existe el límite de **10 rondas** (R29.2). La partida más larga posible tiene 200 jugadas con 2 jugadores, 280 con 3 y 360 con 4.
- Una partida normal dura al menos 5 rondas, porque cada fila del ventanal recibe como mucho un vidrio por ronda.

## 6. Casos límite

- **R33.** Si ninguna bandeja deja sobras (todas de un solo color), nadie toma del mesón y se aplica R26.
- **R34.** Varios efectos en una misma jugada, en este orden: sacar los vidrios de la fuente, mover las sobras de la bandeja al mesón, asignar la llave, llenar la fila, llenar el cajón, mandar el excedente al horno, pasar el turno o resolver la ronda.
- **R35.** Se rechaza cualquier jugada que no esté en `legalMoves`: fuera de turno, con la partida terminada, fuente vacía, color ausente, fila no permitida o campos de más.

## 7. Ejemplos de puntuación

Las casillas se escriben F (fila) y C (columna). F3C3 es esmeralda.

| Caso | Ventanal antes | Vidrio montado | Cuenta | Puntos |
|---|---|---|---|---|
| E1. Aislado | Solo F2C2 (en diagonal) | F3C3 | `h = 1`, `v = 1` | 1 |
| E2. Fila | F2C1 y F2C2 | F2C3 | `h = 3`, `v = 1` | 3 |
| E3. Columna | F1C4 | F2C4 | `h = 1`, `v = 2` | 2 |
| E4. Fila y columna | F3C1, F3C2, F1C3 y F2C3 | F3C3 | `h = 3`, `v = 3`: 3 + 3 | 6 |
| E5. Une dos tramos | F4C1, F4C2, F4C4 y F4C5 | F4C3 | `h = 5`, `v = 1`. Completa la fila: la partida termina al acabar la ronda | 5 |

- **E6. Varias filas en orden.** Ventanal vacío y las filas 1, 2 y 3 del banco llenas con amatista, perla y esmeralda. Las tres caen en la columna 3. Se montan F1C3 (1 punto), F2C3 (2) y F3C3 (3): **6 puntos**. Al horno van 0 + 1 + 2 = 3 vidrios. El orden importa: montando la fila 2 al final serían 1 + 1 + 3 = 5, por eso R22 lo fija.
- **E7. Ronda completa.** Ana tenía 4 puntos, monta lo de E6 (+6) y tiene en el cajón la llave y 3 vidrios (4 huecos: resta 6). Queda con 4 + 6 - 6 = **4**.
- **E8. Mínimo 0.** Beto tenía 3 puntos, monta 1 vidrio aislado (+1) y tiene 5 huecos ocupados (resta 8). 3 + 1 - 8 = -4, queda con **0**.
- **E9. Sobra de una fila.** La fila 3 del banco tiene 2 amatistas y Ana toma 3 más para esa fila: entra 1 y 2 van al cajón.
- **E10. Desborde.** El cajón tiene 5 huecos ocupados y Beto manda 4 esmeraldas: entran 2, las otras 2 van al horno. La resta de la ronda es 14.
- **E11. Llave.** El cajón de Ana tiene 1 vidrio. Es la primera que toma del mesón y pone 3 esmeraldas en la fila 2, vacía: la llave ocupa el hueco 2, entran 2 en la fila y 1 va al hueco 3.
- **E12. Llave con 6 huecos ocupados.** Toma 3 vidrios para el cajón: la llave ocupa el hueco 7 y los 3 vidrios van al horno.
- **E13. Bonificaciones.** Ana tiene 40 puntos y en su ventanal la fila 1 completa, la columna 1 completa y los 5 ámbar (F1C1, F2C4, F3C2, F4C5 y F5C3): 40 + 2 + 7 + 10 = **59**.
- **E14. Empate.** Ana y Beto terminan con 59. Ana tiene 2 filas completas y Beto 1: gana Ana. Con las mismas filas, ganarían los dos.

## 8. Información, estado y contrato

### Público y oculto

- **R36.** Todo lo que hay sobre el taller es público: bandejas, mesón, bancos, ventanales, cajones, puntos, llave, ronda y turno. `hasHiddenInfo` es `false`: la vista es **idéntica** para todos y nunca aparece "Pasa el dispositivo".
- **R37.** La vista incluye **cuántos vidrios de cada color** quedan en el saco y en el horno. No es un secreto: son 20 de cada color menos los que están a la vista, así que ocultarlo solo premiaría a quien lleve la cuenta a mano. La pantalla puede mostrarlo en un detalle plegado.
- **R38.** Lo único oculto es `rng`: nadie sabe qué colores saldrán, y no hay un orden guardado que revelar, porque el saco son cantidades.

### Estado y vista

Los tipos están en `src/games/vitral/types.ts`. Todo es JSON.

```ts
type Glass = Record<GlassColor, number>;           // cantidad por color
interface Board {
  rows: ({ color: GlassColor; count: number } | null)[]; // 5 filas del banco
  wall: boolean[][];                                // 5 x 5; el color lo da R9
  broken: (GlassColor | 'key')[];                   // 0 a 7
  score: number;
}
```

| Campo | Contenido | En la vista |
|---|---|---|
| `rng` | Posición del azar | No |
| `players` | Orden de la mesa | Sí |
| `round` | 1 a 10 | Sí |
| `starter` | Quién abrió la ronda | Sí |
| `current` | Quién tiene el turno; `null` si terminó | Sí |
| `trays` | Una `Glass` por bandeja (vacía: todo en 0) | Sí |
| `center` | `Glass` | Sí |
| `keyHolder` | Quién tiene la llave en esta ronda; `null` si está en el mesón | Sí |
| `boards` | Un `Board` por jugador | Sí |
| `bag`, `kiln` | `Glass` | Sí |
| `log` | Lo ocurrido | Sí, completo |

Terminada la partida, `current` es `null`, `round` y `starter` se quedan con los de la última ronda jugada (`starter` no pasa a quien tenía la llave) y `keyHolder` es `null`, porque la llave vuelve al mesón (R26). La vista no incluye de quién es (no hay `viewer`), para que sea igual para todos. Los bots solo necesitan la vista y R9, R10, R15 y R24.

`viewFor` rechaza con un error un estado que las reglas no podrían haber producido (tamaños de listas, colores o cantidades imposibles, o un color que no sume 20), para que una partida guardada dañada se descarte. No revisa el contenido del registro.

### Registro (`log`)

- **R39.** Empieza vacío y es igual para todos. Cada jugada agrega, en este orden:

| Orden | Entrada | Cuándo | Datos |
|---|---|---|---|
| 1 | `took` | Siempre | `player`, `source`, `color`, `count` (vidrios tomados), `row`, `placed` (a la fila), `broken` (al cajón), `discarded` (directo al horno), `key` (recibió la llave), `leftovers` (`Glass` que pasó al mesón) |
| 2 | `tiled` | Por cada fila montada, en el orden de R22 | `player`, `row`, `col`, `color`, `h`, `v`, `points` |
| 3 | `roundScored` | Después de las `tiled` de cada jugador | `player`, `round`, `gained`, `penalty` (suma de los huecos), `score` |
| 4 | `roundStarted` | No termina la partida | `round`, `starter`, `trays`, `refilled` (el horno pasó al saco) |
| 4 | `bonus` | Termina la partida; una por jugador | `player`, `rows`, `columns`, `colors` (cantidades), `points`, `score` |
| 5 | `gameEnded` | Termina la partida | `reason`: `'row'`, `'roundLimit'` o `'noGlass'`; si se cumplen varias, la primera de esta lista |

`tiled` y `roundScored` van intercaladas por jugador. Después va `roundStarted`, o bien las `bonus` y `gameEnded` si la partida termina. La preparación no escribe entradas: la ronda 1 se ve en las bandejas.

### Cumplimiento del contrato

| Regla | Cómo se cumple |
|---|---|
| Estado en JSON | Solo objetos, listas, números, textos, booleanos y `null` |
| `applyMove` no modifica | Devuelve copias de lo que cambia |
| Sin `Math.random()` | Solo `nextInt` con `rng` (R27) |
| Sin React ni DOM | Lógica pura |
| `viewFor` | Campo por campo, sin `rng` (R36 a R38) |
| Nada oculto en vista o jugadas | Solo `rng` es secreto y no afecta a `legalMoves`; no hace falta `alterHidden` |
| Siempre hay jugada | R20 y R29.3 |
| Final garantizado | R29.2; 360 jugadas como máximo, dentro del límite común de 1000 |

No se necesita cambiar el contrato ni el motor.

**Una sola pantalla.** Se juega por turnos a la vista de todos. La pantalla indica a quién le toca; puede dividir la jugada en dos toques (color en una fuente y después fila o cajón).

## 9. Variantes elegidas

### P1. ¿Se puede mandar vidrios al cajón habiendo una fila permitida?

**Decidido: sí (R17).** Da una salida táctica para no ensuciar el banco y deja la jugada igual en todos los casos; la alternativa, permitirlo solo si no hay fila, obliga a veces a empezar filas que no se quieren.

### P2. ¿Límite de rondas?

**Decidido: 10 (R29.2).** Garantiza que la partida acaba y casi nunca se alcanza (apartado 10); un límite más bajo, como 8, cortaría más partidas de principiantes.

### P3. ¿Ofrecer también un ventanal libre (sin colores fijos por casilla)?

**Decidido: no.** Añadiría una opción de partida que el contrato no tiene, más reglas, otra pantalla de montaje y otro bot, a cambio de una variante para expertos.

### Decidido sin preguntar

- Abre la primera ronda el primero de la mesa, como en `ludo` (R5).
- Las cantidades del saco y del horno se muestran (R37).
- Colores y disposición del ventanal propios (R6, R9).

## 10. Duración estimada

Simulación de estas reglas con semilla fija, 4 000 partidas por caso. El **codicioso** elige en cada turno la mejor jugada inmediata; el **azaroso**, cualquiera de las legales.

| | 2 jugadores | 3 jugadores | 4 jugadores |
|---|---|---|---|
| Codicioso: rondas (95 % de las partidas) | 5 | 5 | 5 |
| Codicioso: jugadas (mediana / máximo) | 54 / 63 | 71 / 83 | 87 / 101 |
| Azaroso: rondas (mediana / 95 %) | 6 / 9 | 7 / 9 | 7 / 9 |
| Azaroso: partidas que llegan a pasar de 10 rondas sin el límite | 1,1 % | 0,6 % | 0,5 % |

Una partida entre personas dura unos 20 a 40 minutos (estimación, sin probar).

**Para las pruebas.** Basta el límite común de jugadas. Conviene comprobar el invariante de 20 vidrios por color en cada paso, y los casos E1 a E14.
