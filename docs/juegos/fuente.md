# Pasa la fuente: reglas

Id: `fuente`. De 2 a 5 jugadores. En una barra de sushi las fuentes pasan de mano en mano: cada quien toma un plato y entrega el resto. Gana quien junte más puntos en 3 rondas. Dura de 10 a 15 minutos.

Estado: **aprobada**. Las variantes elegidas están en el apartado 10. El nombre del juego es provisional.

En este documento, **fuente** es la mano de cartas y **mesa** son los platos que cada jugador ya tomó y puso boca arriba.

## 1. Preparación

- **R1.** Juegan de 2 a 5 jugadores, en el orden en que se anotaron.
- **R2.** Se barajan las 112 cartas con la semilla y se forma el mazo.
- **R3.** Cada jugador recibe su fuente, según cuántos sean:

| Jugadores | Cartas por fuente | Elecciones por ronda | Cartas usadas en 3 rondas | Sobran |
|---|---|---|---|---|
| 2 | 8 | 7 | 48 | 64 |
| 3 | 8 | 7 | 72 | 40 |
| 4 | 7 | 6 | 84 | 28 |
| 5 | 7 | 6 | 105 | 7 |

- **R4.** Los puntos y los mochis de todos empiezan en 0. Las mesas empiezan vacías.

## 2. Componentes

- **R5.** 112 cartas de 7 tipos. No hay más componentes.

| Tipo | Cartas | En pocas palabras |
|---|---|---|
| Nigiri | 24 | Vale 2. |
| Salsa de soja | 10 | Cada salsa suma 2 a cada uno de tus nigiris. |
| Maki | 20: 12 de 2 piezas y 8 de 3 piezas | Premio para quien junte más piezas en la ronda. |
| Tempura | 20: 10 de langostino y 10 de verdura | Cada pareja langostino y verdura vale 8. |
| Jengibre | 10 | 1 punto por cada otro tipo de plato que tengas. |
| Pez globo | 12 | Uno solo vale 5; si tienes dos o más, cada uno resta 1. |
| Mochi | 16 | Postre: se guarda y puntúa al final de la partida. |

- **R6.** Cada carta tiene un identificador único, asignado **después** de barajar, para que no delate qué carta es.

## 3. Turno

- **R7. Elegir a la vez.** Todos eligen en secreto una carta de su fuente. La elección no se puede cambiar.

| Momento | `legalMoves` |
|---|---|
| No ha elegido | Una `{ type: 'pick', card }` por cada carta de su fuente, en el orden de la fuente (dos cartas iguales son dos jugadas) |
| Ya eligió, o la partida terminó | Lista vacía |

`activePlayers` son quienes aún no han elegido, en el orden de la mesa.

- **R8. Revelar.** Cuando elige la última persona, en ese mismo `applyMove` todas las cartas elegidas pasan a la vez a las mesas, boca arriba.
- **R9. Pasar las fuentes.** Lo que queda de cada fuente pasa entero a otra persona:

| Ronda | Sentido |
|---|---|
| 1 y 3 | Al siguiente de la mesa (del último al primero) |
| 2 | Al anterior de la mesa (del primero al último) |

- **R10. Con 2 jugadores** pasar en cualquier sentido es intercambiar las fuentes. No cambia ninguna otra regla, salvo que no hay segundo premio de maki (R17).
- **R11. La última carta no se elige.** Si tras pasar cada fuente tiene una sola carta, esa carta va directamente a la mesa de quien la recibió, en el mismo `applyMove`.
- **R12. Orden exacto** al elegir la última persona:
  1. Revelar las cartas elegidas (R8).
  2. Pasar las fuentes (R9).
  3. Si queda una carta por fuente, ponerla en la mesa (R11).
  4. Si las fuentes quedaron vacías, puntuar la ronda (apartado 5).
  5. Retirar de las mesas todo menos la cuenta de mochis (R21).
  6. Si era la ronda 1 o 2, repartir fuentes nuevas. Si era la 3, puntuar los mochis y terminar.

No hay un paso de "continuar" entre rondas. El resumen de la ronda se muestra a partir del registro (R33).

## 4. Las cartas

Los puntos se calculan al **final de la ronda**, con todo lo que hay en la mesa. El orden en que se tomaron los platos no importa.

- **R13. Nigiri:** 2 puntos cada uno.
- **R14. Salsa de soja:** por sí sola no vale nada. Cada salsa suma 2 puntos a **cada** nigiri propio. Puntos de la salsa = `2 × salsas × nigiris`.
  - 1 salsa y 3 nigiris: 6 de nigiri + 6 de salsa = 12.
  - 2 salsas y 2 nigiris: 4 de nigiri + 8 de salsa = 12.
- **R15. Tempura:** cada pareja formada por **una de langostino y una de verdura** vale 8. Las sueltas valen 0. Con 3 de langostino y 1 de verdura hay una sola pareja: 8.
- **R16. Maki, piezas:** se suman las piezas (no las cartas) de cada jugador. Una carta de 3 piezas y otra de 2 son 5 piezas.
- **R17. Maki, premios:**

| Premio | Quién | Solo en primer lugar | Empate |
|---|---|---|---|
| Primero | Más piezas | 8 | 4 para cada empatado |
| Segundo (solo con 3 o más jugadores) | Siguiente cantidad de piezas | 4 | 2 para cada empatado |

  - Si hay empate en el primer premio, **no hay segundo**.
  - Con 0 piezas no se gana ningún premio. Si nadie tiene maki, no se reparte nada.
  - No hay redondeos: el premio de empate es fijo, sin importar cuántos empaten.
  - Ejemplos con 4 jugadores (piezas → puntos): `7, 5, 2, 0` → `8, 4, 0, 0`; `7, 5, 5, 0` → `8, 2, 2, 0`; `5, 5, 5, 3` → `4, 4, 4, 0`; `3, 0, 0, 0` → `8, 0, 0, 0`.
- **R18. Jengibre:** 1 punto por cada **otro** tipo distinto en la mesa (nigiri, salsa, maki, tempura, pez globo, mochi): 6 como máximo.
  - Solo cuenta **un** jengibre por ronda. Los demás valen 0.
  - Las dos clases de tempura son un solo tipo, igual que las de maki.
  - Cuentan los platos presentes, aunque valgan 0 (una salsa sin nigiri, una tempura suelta, un maki sin premio).
  - Con nigiri, maki, mochi y 2 jengibres: 3 puntos.
- **R19. Pez globo:** con exactamente **uno** en la mesa, 5 puntos. Con **dos o más**, cada uno resta 1: con 2 son -2 y con 3 son -3. La puntuación de una ronda, y por tanto el total, puede ser negativa.
- **R20. Mochi:** no puntúa en la ronda. Cuenta como tipo para el jengibre (R18) de la ronda en que se tomó.

## 5. Puntuación y final

- **R21. Fin de ronda:** cada jugador suma a su total `nigiri + salsa + tempura + maki + jengibre + pez globo`. Después suma a su cuenta los mochis de su mesa, y las mesas se vacían. Las cartas usadas salen de la partida: **no se vuelve a barajar**.
- **R22. El mazo siempre alcanza:** el caso mayor usa `5 × 7 × 3 = 105` de 112 cartas (R3).
- **R23. Mochis, al terminar la ronda 3:**
  - cada mochi vale 1 punto;
  - quien más mochis tenga suma además 6; si varios empatan en el máximo, cada uno suma 3;
  - si nadie tiene mochis, no hay premio.
- **R24. Ganador:** el mayor total. Si hay empate, gana quien tenga más mochis. Si persiste, comparten la victoria.
- **R25.** `result` es `null` hasta que termina la ronda 3. Después da `winners` según R24 y `scores` con el total de todos.

## 6. Casos límite

- **R26.** Nadie se queda sin jugada: quien está activo tiene siempre 2 cartas o más. No existe la jugada de pasar.
- **R27.** Siempre hay alguien activo mientras la partida sigue: la última elección resuelve todo y deja una fuente nueva o termina la partida.
- **R28.** Varios efectos a la vez no se interfieren: cada tipo se cuenta por separado sobre la misma mesa. Un nigiri suma a la vez por sí mismo, por las salsas y como tipo para el jengibre.
- **R29.** Se rechaza cualquier jugada que no esté en `legalMoves`: repetir elección, una carta que no está en la fuente, partida terminada o campos de más.
- **R30.** Si la persona recarga con elecciones a medias, se conservan.

## 7. Información y registro

- **R31.** `hasHiddenInfo` es `true`. El azar solo se usa en la preparación; `rng` nunca llega a la vista.

| Momento | Lo ve cada jugador | No lo ve |
|---|---|---|
| Eligiendo | Su fuente, su elección, quién ya eligió, todas las mesas, puntos, mochis, ronda, sentido, cartas por fuente y cartas en el mazo. En la última elección, además, lo que dice R32 | Fuentes ajenas (salvo R32), elecciones ajenas, contenido y orden del mazo |
| Al revelar | Las cartas elegidas por todos | Las fuentes que pasan |
| Tras pasar | La fuente que ahora tiene | La que entregó |
| Fin de ronda | Mesas completas y desglose de puntos (registro) | Las cartas que sobran en el mazo |

- **R32. Memoria.** La vista **no** recuerda las fuentes que ya pasaron. Recordarlas es parte de la habilidad. Los bots tampoco las reciben.
  - **Excepción: la última elección** (2 cartas por fuente). La vista dice qué dos cartas tiene quien le pasa la fuente a ese jugador (según el sentido, R9): una de ellas le llegará sola (R11). Salen en el orden de la tabla de R5, no en el de su fuente, para no insinuar cuál tomará; si son iguales, aparecen las dos. No dice identificadores ni si ya eligió.
- **R33. Registro (`log`).** Empieza vacío. Solo escribe la jugada que completa las elecciones (una elección suelta se ve en `chosen`, sin entrada). Todas las entradas son iguales para todos:

| Orden | Entrada | Cuándo | Datos |
|---|---|---|---|
| 1 | `revealed` | Siempre | Carta que tomó cada jugador |
| 2 | `lastCards` | Se aplica R11 | Carta que recibió cada jugador |
| 3 | `roundScored` | Fin de ronda | Ronda y, por jugador, su mesa, los puntos de cada tipo, piezas de maki y total acumulado |
| 4 | `dealt` | Empieza otra ronda | Ronda y cartas por fuente (sin contenido) |
| 4 | `gameScored` | Fin de partida | Por jugador: mochis, puntos de mochi y total |

El paso de fuentes no genera entrada: se deduce de la ronda (R9).

### Datos de la vista

| Dato | Contenido |
|---|---|
| `viewer` | De quién es la vista |
| `players` | Jugadores en el orden de la mesa |
| `round` | 1, 2 o 3 |
| `hand` | La fuente propia |
| `handSize` | Cartas en cada fuente (todas tienen las mismas) |
| `choice` | La carta propia elegida, o `null` |
| `chosen` | Por jugador, si ya eligió |
| `tables` | Platos de cada jugador en la ronda |
| `mochis` | Mochis de rondas ya puntuadas |
| `scores` | Puntos de rondas ya puntuadas |
| `deckSize` | Cartas que quedan en el mazo |
| `lastCardOptions` | Solo con 2 cartas por fuente: las dos clases de carta entre las que estará la última (R32); `null` en otro caso |
| `log` | Lo ocurrido |

### Una sola pantalla

- **R34.** Cada persona confirma "Pasa el dispositivo a [nombre]", toca un plato y la fuente se oculta. Las cartas elegidas se muestran juntas cuando elige la última. Con 5 personas son 30 turnos de dispositivo por ronda y 90 por partida; con 2, 14 y 42.

## 8. Ejemplo: ronda 1 con Ana y Beto

Cada uno recibe 8 cartas. N = nigiri, S = salsa, TL y TV = tempura de langostino y de verdura, M2 y M3 = maki, J = jengibre, G = pez globo, Mo = mochi.

| Elección | Fuente de Ana | Ana toma | Fuente de Beto | Beto toma |
|---|---|---|---|---|
| 1 | N, TL, M3, G, S, J, Mo, N | TL | TV, M2, N, G, TL, Mo, M2, S | M2 |
| 2 | TV, N, G, TL, Mo, M2, S | TV | N, M3, G, S, J, Mo, N | M3 |
| 3 | N, G, S, J, Mo, N | G | N, G, TL, Mo, M2, S | G |
| 4 | N, TL, Mo, M2, S | S | N, S, J, Mo, N | J |
| 5 | N, S, Mo, N | N | N, TL, Mo, M2 | M2 |
| 6 | N, TL, Mo | N | S, Mo, N | N |
| 7 | S, Mo | Mo | TL, Mo | Mo |
| Última | TL | (va a la mesa) | S | (va a la mesa) |

| | Ana: TL, TV, G, S, N, N, Mo, TL | Beto: M2, M3, G, J, M2, N, Mo, S |
|---|---|---|
| Nigiri | 2 × 2 = 4 | 1 × 2 = 2 |
| Salsa | 2 × 1 × 2 = 4 | 2 × 1 × 1 = 2 |
| Tempura | 1 pareja = 8 (sobra una TL) | 0 |
| Maki | 0 piezas = 0 | 7 piezas = 8 |
| Jengibre | 0 | nigiri, salsa, maki, pez globo y mochi = 5 |
| Pez globo | uno = 5 | uno = 5 |
| **Total** | **21** | **22** |

Cada uno guarda 1 mochi. Si así quedara al final de la partida, ambos sumarían 1 + 3 = 4.

## 9. Equilibrio

Simulación con semilla fija y jugadores sencillos: un **codicioso** toma lo que más puntos le da en ese momento (con pesos ajustados), y cada **especialista** es un codicioso que fuerza o evita un tipo. El índice compara sus victorias con las de un codicioso más (1,00 = igual); se midió con 2 000 partidas por casilla.

| Jugadores | Nigiri | Maki | Tempura | Salsa | Jengibre | Pez globo | Mochi |
|---|---|---|---|---|---|---|---|
| **Sin** ese tipo, 2 / 3 / 4 / 5 | 0,66 / 0,65 / 0,83 / 0,78 | 0,60 / 0,97 / 1,19 / 1,63 | 1,05 / 0,99 / 0,99 / 1,03 | 0,87 / 0,72 / 0,76 / 0,66 | 1,12 / 1,04 / 1,01 / 1,02 | 1,64 / 1,58 / 0,94 / 0,68 | 0,57 / 0,60 / 0,77 / 0,85 |
| **Forzando** ese tipo, 2 / 3 / 4 / 5 | 0,66 / 0,75 / 0,73 / 0,79 | 0,88 / 0,17 / 0,18 / 0,08 | 0,45 / 0,42 / 0,54 / 0,58 | 0,78 / 0,88 / 0,67 / 0,64 | 0,82 / 0,59 / 0,61 / 0,44 | 1,04 / 1,04 / 1,01 / 0,98 | 0,35 / 0,03 / 0,01 / 0,00 |

- **Ningún tipo domina:** obsesionarse con uno nunca da una ventaja clara.
- **Ninguno sobra:** por puntos, en una partida cada tipo aporta entre el 8 % y el 19 % del total. Un jugador al azar gana mucho menos (índice de 0,06 a 0,40).
- **Depende de cuántos jueguen:** el pez globo conviene dejarlo pasar con 2 o 3 y buscarlo con 5; el maki se disputa mucho con 5, y allí renunciar a él puede ser buena idea.
- **Límite:** estos jugadores no recuerdan fuentes ni toman cartas para estorbar. Conviene revisar los números tras jugar con personas.

**Para las pruebas.** Una partida tiene como máximo 90 jugadas (5 jugadores), así que basta el límite de la batería común. `alterHidden` puede intercambiar cartas entre fuentes ajenas y el mazo; con 2 cartas por fuente debe dejar intactas las clases de la fuente de quien pasa a ese jugador (R32).

## 10. Variantes elegidas

### Decidido

- No se vuelve a barajar entre rondas: 112 cartas bastan y es más simple (R21).
- Sentido alterno por ronda, para que no te alimente siempre la misma persona (R9).
- La última carta va sola, para ahorrar un turno de dispositivo por persona y ronda (R11).
- Solo un jengibre por ronda, porque sin ese límite dominaba (R18).
- **Sin carta para tomar dos platos (palillos):** agregaba un paso más en pantalla pequeña y al pasar el dispositivo, y complicaba las jugadas. Se puede añadir después.
- **La pantalla no muestra las fuentes ya vistas** (R32): ocuparía mucho espacio a 360 px y quitaría la gracia de recordar.
- **En la última elección sí se muestran las dos cartas que pueden llegar** (R32), pedido por el usuario el 2026-12-30, para decidir con información. No revela nada nuevo: quien recuerde todo lo visto siempre puede deducirlas (la fuente que vio hace n−1 pases, menos lo revelado desde entonces), comprobado por simulación en 6 300 de 6 300 casos con 2 a 5 jugadores.
- **Siempre 3 rondas**, también con 4 o 5 personas en un solo dispositivo (hasta 90 turnos de dispositivo, unos 12 a 15 minutos): con 2 rondas los mochis y el cambio de sentido perdían peso.
