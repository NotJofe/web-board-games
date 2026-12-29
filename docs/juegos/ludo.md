# Ludo: reglas

Id: `ludo`. De 2 a 4 jugadores. Cada quien tiene 4 fichas, una empieza ya fuera de casa, y gana quien primero lleve 3 a la meta.

Estado: **aprobada**, en su versión corta. Las variantes elegidas están en el apartado 9.

## 1. Preparación

- **R1.** Juegan de 2 a 4 jugadores.
- **R2.** El color lo da el puesto en la mesa (el orden en que se anotaron los jugadores). No se elige. Rojo, verde, amarillo y azul son nombres internos de cada esquina: en pantalla, cada jugador usa el color y la forma de su puesto en la mesa.

| Jugadores | 1.º de la mesa | 2.º | 3.º | 4.º |
|---|---|---|---|---|
| 2 | rojo | amarillo (enfrente) | | |
| 3 | rojo | verde | amarillo | |
| 4 | rojo | verde | amarillo | azul |

- **R3.** Cada jugador empieza con la ficha 0 en su casilla de salida (progreso 0) y las fichas 1, 2 y 3 en casa. Los colores que sobran no tienen fichas, pero sus casillas siguen en el tablero y funcionan igual (incluidas las seguras).
- **R4.** Los turnos siguen el orden de la mesa, que en el tablero es el sentido del reloj. Empieza el primero (rojo). No se sortea.

## 2. Componentes y tablero

- **R5.** Un tablero, un dado de 6 caras y 4 fichas por jugador (16 como máximo). Las 4 fichas de un color valen lo mismo; se numeran de 0 a 3 solo para distinguirlas en pantalla.

### Tablero

- **R6.** El tablero es una cuadrícula de 15 × 15. Cada celda se escribe `(columna, fila)`, de 0 a 14; `(0,0)` es la esquina de arriba a la izquierda. Tiene forma de cruz con una casa en cada esquina y la meta en el centro.

Dibujo (no es el diseño visual; solo dónde está cada cosa):

```
col    0  1  2  3  4  5  6  7  8  9 10 11 12 13 14
f0                       .  .  .
f1        o        o     .  v  V     o        o
f2                       *  v  .
f3                       .  v  .
f4        o        o     .  v  .     o        o
f5                       .  v  .
f6     .  R  .  .  .  .     M     .  .  .  *  .  .
f7     .  r  r  r  r  r  M  +  M  a  a  a  a  a  .
f8     .  .  *  .  .  .     M     .  .  .  .  A  .
f9                       .  z  .
f10       o        o     .  z  .     o        o
f11                      .  z  .
f12                      .  z  *
f13       o        o     Z  z  .     o        o
f14                      .  .  .
```

`R V A Z`: salidas (rojo, verde, amarillo, azul). `r v a z`: pasillos. `M`: meta de cada color. `+`: centro. `*`: estrellas. `.`: casillas comunes. `o`: lugares en casa (casa roja arriba a la izquierda, verde arriba a la derecha, amarilla abajo a la derecha, azul abajo a la izquierda).

- **R7. Recorrido común.** Son 52 casillas, numeradas de 0 a 51 en el sentido del reloj. La 0 es la salida roja. Después de la 51 viene la 0. La tabla se lee por filas: cada color repite el dibujo del rojo girado un cuarto de vuelta.

| Paso del tramo | Tramo rojo: n.º y celda | Tramo verde | Tramo amarillo | Tramo azul |
|---|---|---|---|---|
| 0 (salida) | 0 (1,6) | 13 (8,1) | 26 (13,8) | 39 (6,13) |
| 1 | 1 (2,6) | 14 (8,2) | 27 (12,8) | 40 (6,12) |
| 2 | 2 (3,6) | 15 (8,3) | 28 (11,8) | 41 (6,11) |
| 3 | 3 (4,6) | 16 (8,4) | 29 (10,8) | 42 (6,10) |
| 4 | 4 (5,6) | 17 (8,5) | 30 (9,8) | 43 (6,9) |
| 5 | 5 (6,5) | 18 (9,6) | 31 (8,9) | 44 (5,8) |
| 6 | 6 (6,4) | 19 (10,6) | 32 (8,10) | 45 (4,8) |
| 7 | 7 (6,3) | 20 (11,6) | 33 (8,11) | 46 (3,8) |
| 8 (estrella) | 8 (6,2) | 21 (12,6) | 34 (8,12) | 47 (2,8) |
| 9 | 9 (6,1) | 22 (13,6) | 35 (8,13) | 48 (1,8) |
| 10 | 10 (6,0) | 23 (14,6) | 36 (8,14) | 49 (0,8) |
| 11 | 11 (7,0) | 24 (14,7) | 37 (7,14) | 50 (0,7) |
| 12 | 12 (8,0) | 25 (14,8) | 38 (6,14) | 51 (0,6) |

Cada casilla toca por un lado a la siguiente, salvo en las 4 esquinas del centro, donde el camino dobla en diagonal: 4→5, 17→18, 30→31 y 43→44.

- **R8. Progreso de una ficha.** Cada ficha se describe con un solo número, contado desde el punto de vista de su color:

| Progreso | Dónde está |
|---|---|
| -1 | En casa |
| 0 | En su casilla de salida |
| 1 a 50 | En el recorrido común |
| 51 a 55 | En su pasillo |
| 56 | En la meta |

- **R9. De progreso a casilla común.** Solo si el progreso está entre 0 y 50: `casilla = (salida + progreso) mod 52`, donde `mod` es el resto de la división entre 52.

| Color | Salida (casilla) | Última casilla común que pisa (progreso 50) | Casilla que nunca pisa |
|---|---|---|---|
| Rojo | 0 | 50 (0,7) | 51 |
| Verde | 13 | 11 (7,0) | 12 |
| Amarillo | 26 | 24 (14,7) | 25 |
| Azul | 39 | 37 (7,14) | 38 |

- **R10. Pasillos, meta y casas.** Al pasillo y a la meta solo entran las fichas de su color.

| Color | Pasillo, progreso 51, 52, 53, 54, 55 | Meta (56) | Lugares en casa, fichas 0, 1, 2, 3 |
|---|---|---|---|
| Rojo | (1,7) (2,7) (3,7) (4,7) (5,7) | (6,7) | (1,1) (4,1) (1,4) (4,4) |
| Verde | (7,1) (7,2) (7,3) (7,4) (7,5) | (7,6) | (10,1) (13,1) (10,4) (13,4) |
| Amarillo | (13,7) (12,7) (11,7) (10,7) (9,7) | (8,7) | (10,10) (13,10) (10,13) (13,13) |
| Azul | (7,13) (7,12) (7,11) (7,10) (7,9) | (7,8) | (1,10) (4,10) (1,13) (4,13) |

La meta se dibuja en el cuadro central de 3 × 3; la celda indicada es donde se colocan las fichas de ese color.

- **R11. Casillas seguras.** Son 8: las 4 salidas (0, 13, 26, 39) y las 4 estrellas (8, 21, 34, 47). El pasillo y la meta también son seguros, porque ningún rival entra.

## 3. Turno

- **R12. Dos pasos.** Primero se lanza el dado. Después, viendo el número, se elige qué hacer. En cada momento actúa una sola persona.

| Momento | `legalMoves` de quien tiene el turno |
|---|---|
| Antes de lanzar | Solo `{ type: 'roll' }` |
| Dado a la vista y hay fichas que pueden moverse | Una `{ type: 'move', token }` por cada ficha elegible (R14), ordenadas por `token` |
| Dado a la vista y no se puede mover (o es el tercer 6) | Solo `{ type: 'pass' }` |

Antes de lanzar, el número todavía no existe: se sortea al aplicar `roll`. Quien no tiene el turno no tiene jugadas.

- **R13. Qué ficha puede moverse** con un dado `d`:
  - En casa (-1): solo si `d` es 6. Va a la salida (progreso 0).
  - De 0 a 55: solo si `progreso + d` no pasa de 56. Avanza exactamente `d`.
  - En la meta (56): no se mueve más.
- **R14. Fichas en el mismo sitio.** Si varias fichas propias tienen el mismo progreso (por ejemplo, las que están en casa), mover una u otra da lo mismo: se ofrece una sola jugada, con el `token` más bajo de ese grupo. En pantalla, tocar cualquiera de ellas vale.
- **R15. Una sola opción.** También hay que elegirla: las reglas nunca mueven solas.
- **R16. Sin opciones.** Se usa "pasar". No se puede pasar por gusto: solo cuando no hay ninguna ficha elegible o es el tercer 6. Así el número queda a la vista antes de que cambie el turno. La pantalla puede pulsar "pasar" (o la única opción) por la persona tras una pausa, sin cambiar las reglas.

## 4. Efectos

- **R17. Salir.** Con un 6, la ficha pasa de casa a su salida. Gasta todo el dado. No captura, porque la salida es segura: si hay rivales allí, conviven.
- **R18. Capturar.** Si una ficha **termina** en una casilla común que no es segura y allí hay fichas rivales, todas ellas vuelven a casa (progreso -1). Pasar por encima no captura.
- **R19. Casillas seguras.** En ellas nadie captura. Pueden convivir varias fichas de cualquier color.
- **R20. Fichas propias juntas.** Pueden compartir casilla sin límite. **No forman barrera**: cualquiera pasa por encima, y si un rival cae allí (casilla no segura) se lleva todas.
- **R21. Meta exacta.** Para llegar a la meta hace falta el número justo. Si sobra, esa ficha no puede moverse (R13).
- **R22. Tiro extra.** La misma persona vuelve a lanzar si ocurre cualquiera de estas cosas:
  1. Sacó un 6 (aunque no haya podido mover).
  2. Capturó una o más fichas.
  3. Una ficha suya llegó a la meta.

  Aunque se cumplan varias a la vez, es **un solo** tiro extra. No se acumulan.
- **R23. Tres seises seguidos.** El tercer 6 seguido del mismo turno no vale: no se mueve nada, la única jugada es pasar y el turno cambia. Lo hecho con los dos primeros se queda. Cualquier número que no sea 6 (por ejemplo, en un tiro extra por captura) reinicia la cuenta, y también el cambio de turno.
- **R24. Cambio de turno.** Si no hay tiro extra, le toca al siguiente de la mesa; después del último va el primero.

## 5. Final

- **R25.** Gana quien primero tenga **3 fichas** en la meta, sean cuales sean. La cuarta puede estar en cualquier sitio. La partida termina en ese instante, sin tiro extra.
- **R26.** Hay un solo ganador: **no hay empates**, porque se mueve una ficha cada vez.
- **R27.** No se juegan los demás puestos ni hay puntajes.
- **R28.** Terminada la partida, nadie tiene jugadas.

## 6. Casos límite

- **R29.** No hay mazo que se agote.
- **R30.** Nunca se traba: quien tiene el turno siempre puede lanzar, mover o pasar. Con una ficha muy cerca de la meta puede pasar varios turnos esperando el número justo.
- **R31.** Varios efectos a la vez: se resuelven en este orden: mover, capturar, llegar a la meta, comprobar victoria y, si no ganó, tiro extra. Una ficha no puede capturar y llegar a la meta a la vez.
- **R32.** Se rechaza cualquier jugada que no esté en `legalMoves`: fuera de turno, con la partida terminada, en el paso equivocado, con una ficha no elegible o con campos de más.
- **R33.** No hay límite de turnos.

## 7. Información, azar y registro

- **R34.** Todo es público (`hasHiddenInfo` es `false`) y todos ven lo mismo. Nunca aparece "Pasa el dispositivo".
- **R35.** Lo único oculto es `rng`. Se crea en la preparación con la semilla. Cada `roll` consume exactamente un número, `nextInt(rng, 1, 6)`. `move` y `pass` no consumen ninguno.

### Qué ve cada jugador

| Dato | Contenido |
|---|---|
| `players` | Jugadores en orden de turno |
| `colors` | Color de cada jugador |
| `tokens` | Progreso de las 4 fichas de cada jugador |
| `current` | Quién tiene el turno; `null` si terminó |
| `phase` | `'roll'` (toca lanzar) o `'move'` (toca elegir o pasar) |
| `die` | El número en juego; `null` antes de lanzar y al terminar (con la partida terminada, `phase` es `'roll'`) |
| `lastRoll` | Último lanzamiento, `{ player, value }`, o `null` al empezar. Sirve para que el dado siga visible después de cambiar el turno |
| `sixes` | Seises seguidos del turno actual; 0 al terminar |
| `log` | Lo ocurrido |

### Registro (`log`)

- **R36.** Empieza vacío. Cada jugada agrega sus entradas **en este orden**:

**Al lanzar**

| Orden | Entrada | Cuándo | Datos |
|---|---|---|---|
| 1 | `rolled` | Siempre | `player`, `value` |
| 2 | `threeSixes` | Es el tercer 6 seguido | `player` |
| 2 | `noMoves` | No es el tercer 6 y ninguna ficha puede moverse | `player` |

**Al mover**

| Orden | Entrada | Cuándo | Datos |
|---|---|---|---|
| 1 | `moved` | Siempre | `player`, `token`, `from`, `to` (progresos). Salir de casa es `from` -1, `to` 0 |
| 2 | `captured` | Una por cada ficha capturada, agrupadas por jugador en orden de turno y, dentro de cada uno, por `token` ascendente. En una partida real todas son del mismo rival, porque dos rivales no pueden coincidir en una casilla no segura. | `player` (dueño de la ficha comida), `token`, `from` (su progreso), `by` (quien captura), `square` (casilla común) |
| 3 | `finished` | La ficha llegó a la meta | `player`, `token` |
| 4 | `won` | Fue la tercera ficha suya en la meta | `player` |
| 4 | `extraTurn` | Hay tiro extra | `player`, `reasons`: lista con `'six'`, `'capture'`, `'goal'`, en ese orden |

**Al pasar**

| Orden | Entrada | Cuándo | Datos |
|---|---|---|---|
| 1 | `passed` | Siempre | `player` |
| 2 | `extraTurn` | El dado era un 6 y no era el tercero | `player`, `reasons: ['six']` |

El cambio de turno no genera entrada. Para animar: una ficha recorre una a una las casillas desde `from` hasta `to` (salir de casa es un salto), y después cada ficha capturada vuelve desde su casilla hasta su casa.

### Datos para el bot

Todo sale de la vista y de R8 a R11. Para cada ficha elegible:

- **Destino:** 0 si sale de casa; si no, `progreso + die`.
- **Captura:** el destino es común, no es seguro y allí hay rivales.
- **Queda a salvo:** el destino es casilla segura, pasillo o meta.
- **En peligro:** una ficha en una casilla común no segura `c` está amenazada si algún rival, con salida `s` y una ficha con progreso `q` (0 a 50), cumple que `p = (c - s + 52) mod 52` es como máximo 50 y `p - q` está entre 1 y 6. Es una estimación de un solo tiro. Las fichas en casa no amenazan, porque salen a una casilla segura.
- **Avance:** progreso ganado, lo que falta para 56 y cuántas fichas faltan para las 3 que ganan.

## 8. Ejemplos resueltos

Ana es roja y Beto es amarillo (casilla común de Beto = `(26 + progreso) mod 52`). En todos tiene el turno Ana. Las listas de fichas son los progresos de las fichas 0, 1, 2 y 3. Un solo número es el progreso de la ficha 0. Las fichas que no se mencionan están en casa (las comidas vuelven allí).

| Caso | Situación | Dado | Jugadas ofrecidas | Resultado | Entradas tras lanzar y elegir |
|---|---|---|---|---|---|
| E1. Salir | Inicio: Ana `[0, -1, -1, -1]` | 6 | `move` 0, `move` 1 | Con la 1: sale a progreso 0. Sigue Ana | `rolled`; `moved` -1→0, `extraTurn` [six] |
| E2. Sin jugadas | Ana toda en casa (le comieron la ficha) | 3 | `pass` | Sigue Beto | `rolled`, `noMoves`; `passed` |
| E3. Captura | Ana 10. Beto 40 (casilla 14) | 4 | `move` 0 | Ana en 14; Beto vuelve a -1. Sigue Ana | `rolled`; `moved` 10→14, `captured` (from 40, square 14), `extraTurn` [capture] |
| E4. Captura con 6 | Ana 3. Beto 35 (casilla 9) | 6 | `move` 0, `move` 1 | Con la ficha 0: llega a 9 y come. Un solo tiro extra | `rolled`; `moved` 3→9, `captured`, `extraTurn` [six, capture] |
| E5. Casilla segura | Ana 5. Beto 34 (casilla 8) | 3 | `move` 0 | Las dos en la 8. Sigue Beto | `rolled`; `moved` 5→8 |
| E6. Salida ocupada | Ana toda en casa. Beto 26 (casilla 0) | 6 | `move` 0 | Las dos en la 0, sin captura. Sigue Ana | `rolled`; `moved` -1→0, `extraTurn` [six] |
| E7. Comer dos | Ana 10. Beto `[40, -1, 40, -1]` | 4 | `move` 0 | Las dos de Beto a casa. Un tiro extra | `rolled`; `moved`, `captured` (token 0), `captured` (token 2), `extraTurn` [capture] |
| E8. Pasar por encima | Ana 10. Beto 38 (casilla 12) | 5 | `move` 0 | Ana en 15; Beto no se mueve. Sigue Beto | `rolled`; `moved` 10→15 |
| E9. Pasillo | Ana 48 | 4 | `move` 0 | Progreso 52, celda (2,7). Sigue Beto | `rolled`; `moved` 48→52 |
| E10. Meta | Ana 53 | 3 | `move` 0 | Ficha en 56. Sigue Ana | `rolled`; `moved` 53→56, `finished`, `extraTurn` [goal] |
| E11. Número que sobra | Ana 53 | 4 | `pass` | No se mueve. Sigue Beto | `rolled`, `noMoves`; `passed` |
| E12. Tres seises | Ana 12, `sixes` 2 | 6 | `pass` | La ficha sigue en 12. Sigue Beto | `rolled`, `threeSixes`; `passed` |
| E13. 6 sin jugadas | Ana `[55, 56, 56, 54]` | 6 | `pass` | Sigue Ana | `rolled`, `noMoves`; `passed`, `extraTurn` [six] |
| E14. Fichas juntas | Ana `[20, -1, 20, -1]` | 6 | `move` 0, `move` 1 | Con la 0: progreso 26. Con la 1: sale. Las fichas 2 y 3 no se ofrecen | |
| E15. Victoria | Ana `[56, 56, 50, -1]` | 6 | `move` 2, `move` 3 | Con la 2: gana Ana, sin tiro extra, con una ficha en casa | `rolled`; `moved` 50→56, `finished`, `won` |

- **E16.** Una ficha amarilla con progreso 30 está en la casilla `(26 + 30) mod 52 = 4`, celda (5,6).
- **E17. Primer turno.** Con las fichas del inicio y un 3, la única jugada es `move` 0: la ficha pasa de 0 a 3 y le toca a Beto.

## 9. Variantes elegidas

### P1. Con qué número se sale de casa: solo con 6

Es la regla más conocida y hace que el 6 se espere. La alternativa descartada era salir con 1 o con 6.

### P2. Dos fichas propias en la misma casilla: nada especial

No se protegen ni forman barrera. Se descartaron ambas: la barrera alargaba mucho la partida.

### P3. Entrada en la meta: número exacto

Si sobra, la ficha no se mueve. Se descartó el rebote, que alargaba la partida.

### P4. Puestos: no se juegan

Gana el primero y la partida termina.

### P5. Duración: versión corta

Cada jugador empieza con una ficha ya en la salida y bastan 3 en la meta. Frente a la clásica (las 4 en casa y las 4 en la meta) dura cerca de un 25 % menos y hay muchos menos turnos sin jugar.

### Decidido sin preguntar

- El 6 da tiro extra, y también capturar y llegar a la meta: es lo más extendido y premia el riesgo (R22).
- El tercer 6 seguido solo anula esa tirada; no castiga fichas ya movidas (R23).
- Todas las seguras protegen a cualquier color, y salir de casa no come: una sola regla para las 8 (R17, R19).
- No hay bonos de casillas extra por comer o llegar (eso es del parchís).

## 10. Duración estimada

Simulación con las reglas programadas y una estrategia sencilla (comer, meter, salir, protegerse, avanzar), 8 000 partidas por caso. Cada celda es **media / percentil 95** (el 95 % de las partidas no pasa de ese número). "Turnos" son los de quien más turnos jugó; un turno incluye sus tiros extra.

| | 2 jugadores | 3 jugadores | 4 jugadores |
|---|---|---|---|
| Lanzamientos de la partida | 128 / 166 | 209 / 288 | 313 / 454 |
| Turnos por jugador | 51 / 66 | 55 / 75 | 61 / 87 |
| Turnos sin poder mover nada | 2 % | 5 % | 8 % |
| Victorias por puesto (%) | 50 – 50 | 34 – 33 – 33 | 26 – 25 – 25 – 24 |

El orden de turno prácticamente no da ventaja. Con otra estrategia las cifras cambian un poco.

**Para las pruebas.** Cada lanzamiento son 2 jugadas (`roll` y luego `move` o `pass`). El límite de 1000 jugadas de la batería común no alcanza con 4 jugadores; la partida más larga observada tuvo unas 1 450. Se usa `maxMoves: 3000`.
