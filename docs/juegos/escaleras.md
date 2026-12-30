# Escaleras y serpientes: reglas

Id: `escaleras`. De 2 a 6 jugadores. Es un juego de puro azar: nadie toma decisiones.

Estado: **aprobada**. Las variantes elegidas están en el apartado 9.

## 1. Preparación

- **R1.** Juegan de 2 a 6 jugadores, cada uno con una ficha.
- **R2.** Todas las fichas empiezan fuera del tablero. Esa posición se llama casilla 0.
- **R3.** Los turnos siguen el orden de la mesa (la lista de jugadores al crear la partida). Empieza el primero de la lista.
- **R4.** La preparación es igual con cualquier número de jugadores. El tablero varía un poco en cada partida: se sortea al prepararla, con la semilla (R7).

## 2. Componentes

- **R5.** Un tablero, un dado de 6 caras, 6 fichas como máximo (una por jugador), 9 escaleras y 9 serpientes.
- **R6.** El tablero tiene 100 casillas en 10 filas de 10. La numeración va en zigzag: la casilla 1 está abajo a la izquierda, la primera fila avanza hacia la derecha, la segunda hacia la izquierda, y así sucesivamente. La casilla 100 queda arriba a la izquierda.

| Fila (de arriba abajo) | De izquierda a derecha |
|---|---|
| 10 | 100 a 91 |
| 9 | 81 a 90 |
| 8 | 80 a 71 |
| 7 | 61 a 70 |
| 6 | 60 a 51 |
| 5 | 41 a 50 |
| 4 | 40 a 31 |
| 3 | 21 a 30 |
| 2 | 20 a 11 |
| 1 | 1 a 10 |

- **R7.** El **tablero original** es este. Lo usan las partidas guardadas antes de que el tablero variara y los ejemplos del apartado 8:

| Escalera (sube de → a) | Casillas que sube | Serpiente (cabeza → cola) | Casillas que baja |
|---|---|---|---|
| 4 → 25 | 21 | 23 → 5 | 18 |
| 9 → 31 | 22 | 34 → 12 | 22 |
| 18 → 39 | 21 | 47 → 26 | 21 |
| 28 → 55 | 27 | 57 → 38 | 19 |
| 36 → 52 | 16 | 64 → 45 | 19 |
| 42 → 63 | 21 | 69 → 48 | 21 |
| 51 → 72 | 21 | 83 → 61 | 22 |
| 66 → 87 | 21 | 90 → 70 | 20 |
| 74 → 92 | 18 | 97 → 76 | 21 |
| **Total** | **188** | **Total** | **183** |

  Cada partida nueva sortea su tablero a partir de la **base del sorteo**, que es el original retocado en 13 de sus 36 números (todos en su misma fila; 11 se mueven 1 o 2 casillas, el 34 pasa a 31 y el 55 a 51). Se retocó porque el original tiene 13 extremos tapados por otro salto y 7 parejas pegadas, y sus variantes heredaban el enredo.

| Escalera (sube de → a) | Serpiente (cabeza → cola) |
|---|---|
| 4 → 24 | 25 → 5 |
| 9 → 33 | 31 → 11 |
| 18 → 39 | 47 → 26 |
| 29 → 51 | 58 → 38 |
| 36 → 54 | 64 → 45 |
| 41 → 63 | 68 → 48 |
| 52 → 72 | 83 → 61 |
| 66 → 87 | 90 → 70 |
| 73 → 92 | 97 → 76 |
| Suben 187 en total | Bajan 183 en total |

  En cada partida, **cada extremo** (inicio y final) se desplaza de −2 a +2 casillas respecto a la base del sorteo **sin salir de su fila**. Cómo se sortea:

  1. Los extremos se colocan de uno en uno al azar (primero las escaleras, luego las serpientes, en el orden de la tabla; inicio y después final), entre las casillas permitidas que sigan libres. Si alguno se queda sin casilla, se descarta el intento.
  2. Se desenreda: hasta 150 veces se prueba a mover un extremo, de preferencia de un salto que estorba, y el cambio se conserva si el enredo no empeora. Puede parar antes, tras 20 pruebas, si ya está limpio.
  3. El **enredo** se mide entre cada par de saltos, como segmentos rectos entre centros de casilla (casilla = 1). Pesa mucho que un extremo quede a menos de 0,57 de otro salto (tapa una cabeza, un pie o una cola) o que más de 0,98 casillas de un salto vayan a menos de 0,62 del otro (pegados, con casillas 1,3 veces más anchas que altas). Pesa poco pasar a menos de 0,85, para dejar aire a las ondas de las serpientes; por eso un cruce en ángulo abierto casi no cuenta y un tramo en paralelo sí.
  4. Se queda el primer intento sin extremos tapados ni saltos pegados que cumpla R8.6. Tras 12 intentos sin uno limpio, el menos enredado; si ninguno fuera válido, la base del sorteo.

  El tablero no cambia durante la partida.
- **R8.** Todo tablero (el original, la base del sorteo y los sorteados) cumple estas condiciones, que una prueba puede comprobar recorriéndolo:
  1. Hay 9 escaleras y 9 serpientes. Toda escalera termina en un número mayor que el inicial, y toda serpiente en uno menor.
  2. Los 36 números (18 inicios y 18 finales) son todos distintos. Así no hay inicios ni finales compartidos, ni cadenas (el final de una nunca es el inicio de otra).
  3. Ninguna empieza ni termina en la 1 o en la 100.
  4. Ninguna termina en la misma fila en que empieza. La fila de la casilla `n` es la parte entera de `(n - 1) / 10`.
  5. No hay 6 casillas seguidas con cabeza de serpiente. De hecho, no hay ni 2 seguidas. Además, la 99 no es cabeza de serpiente.
  6. Desde cualquier casilla a la que se puede llegar, sigue siendo posible alcanzar la 100.

## 3. Turno

- **R9.** En cada momento juega una sola persona. Su única jugada posible es **lanzar** (`{ type: 'roll' }`). Los demás no tienen jugadas. No existe "pasar", porque siempre se puede lanzar.
- **R10.** Al lanzar, todo se resuelve solo y en este orden:
  1. Sale un número del 1 al 6.
  2. La ficha avanza esa cantidad desde su casilla.
  3. Si se pasa de la 100, rebota (R13).
  4. Si la casilla donde queda es el inicio de una escalera, sube. Si es la cabeza de una serpiente, baja.
  5. Si queda en la 100, gana (R16). Si no, se decide a quién le toca (R15).
- **R11.** Las escaleras y serpientes solo actúan si la ficha **termina** su movimiento allí. Pasar por encima no hace nada. Caer en el final de una escalera o en la cola de una serpiente tampoco.
- **R12.** Varias fichas pueden compartir casilla. No se comen, no se bloquean ni se empujan.

## 4. Efectos

- **R13. Rebote.** Para ganar hay que llegar a la 100 con el número exacto. Si sobra, la ficha llega a la 100 y retrocede lo que sobra: queda en `200 - casilla - dado`. Por ejemplo, desde la 98 con un 5 queda en la 97.
- **R14.** Si tras rebotar cae en una cabeza de serpiente, baja. En el tablero original, de la 97 a la 76.
- **R15. Turno extra con 6.** Quien saca un 6 vuelve a lanzar, también si en esa tirada subió, bajó o rebotó. No hay límite de seises seguidos. Con cualquier otro número, el turno pasa al siguiente de la lista; después del último va el primero.

## 5. Final

- **R16.** Gana quien primero quede en la casilla 100. La partida termina en ese instante: no hay turno extra aunque haya salido un 6.
- **R17.** Hay un solo ganador y **no hay empates**, porque las fichas se mueven de una en una.
- **R18.** **No se juegan los demás puestos.** No hay puntajes, segundo lugar ni desempates.
- **R19.** Terminada la partida, nadie puede lanzar.

## 6. Casos límite

- **R20.** No hay mazo que se agote ni situaciones en las que nadie pueda mover.
- **R21.** En una tirada se aplica como máximo una escalera o una serpiente, porque no hay cadenas. Puede combinarse con el rebote (R14) y con el turno extra (R15).
- **R22.** No hay límite de turnos. Una partida sin fin es prácticamente imposible.
- **R23.** Solo se acepta "lanzar" hecha por quien tiene el turno. Se rechaza todo lo demás: cualquier jugada fuera de turno o con la partida terminada, y cualquier otro tipo de jugada.

## 7. Información y azar

- **R24.** Todo es público (`hasHiddenInfo` es `false`): posiciones, turno, dado, registro y ganador. Todos ven lo mismo y nunca aparece "Pasa el dispositivo".
- **R25.** Lo único que no se muestra es el generador de azar. `rng` se crea en la preparación a partir de la semilla, se guarda en el estado y no aparece en la vista. El sorteo del tablero (R7) consume sus números en la preparación, antes del primer dado. Después, cada lanzamiento consume exactamente un número, `nextInt(rng, 1, 6)`, y guarda la nueva posición. Con la misma semilla y las mismas jugadas, la partida se repite igual.

- **Tablero en el estado y la vista.** El estado guarda `ladders` y `snakes`, y la vista los lleva siempre (copias, en el orden de la tabla de R7). Una partida guardada antes de que el tablero variara no los tiene y sigue con el tablero original; por eso son opcionales y **no se sube `stateVersion`**, que descartaría esas partidas sin necesidad.

### Registro de lo ocurrido (`log`)

- **R26.** El registro empieza vacío. Cada lanzamiento agrega, **en este orden**, las entradas que correspondan:

| Orden | Entrada | Cuándo | Datos | En palabras |
|---|---|---|---|---|
| 1 | `rolled` | Siempre | `player`, `value` | "Ana sacó un 4." |
| 2 | `moved` | Siempre | `player`, `from`, `to` (como máximo 100) | "Ana avanzó de la 0 a la 4." |
| 3 | `bounced` | Si se pasó de la 100 | `player`, `from` (100), `to` | "Ana rebotó de la 100 a la 97." |
| 4 | `climbed` o `slid` | Si quedó en una escalera o en una cabeza de serpiente | `player`, `from`, `to` | "Ana subió por una escalera de la 4 a la 25." / "Ana bajó por una serpiente de la 97 a la 76." |
| 5 | `extraTurn` | Si sacó un 6 y no ganó | `player` | "Ana sacó un 6 y vuelve a lanzar." |
| 5 | `won` | Si quedó en la 100 | `player` | "Ana ganó la partida." |

El cambio de turno normal no genera una entrada.

La columna "En palabras" son ejemplos de significado; los textos definitivos, más breves porque la mesa une varias frases, están en `src/games/escaleras/content.ts`.

## 8. Ejemplos resueltos

En todos juega Ana y después va Beto, sobre el **tablero original** (R7).

| Caso | Casilla de Ana | Dado | Queda en | Le toca a | Entradas del registro |
|---|---|---|---|---|---|
| E1. Salida simple | 0 | 1 | 1 | Beto | `rolled` 1, `moved` 0→1 |
| E2. Escalera | 0 | 4 | 25 | Beto | `rolled` 4, `moved` 0→4, `climbed` 4→25 |
| E3. Serpiente | 20 | 3 | 5 | Beto | `rolled` 3, `moved` 20→23, `slid` 23→5 |
| E4. Turno extra | 10 | 6 | 16 | Ana | `rolled` 6, `moved` 10→16, `extraTurn` |
| E5. Escalera con 6 | 30 | 6 | 52 | Ana | `rolled` 6, `moved` 30→36, `climbed` 36→52, `extraTurn` |
| E6. Número exacto | 96 | 4 | 100 | Nadie, gana Ana | `rolled` 4, `moved` 96→100, `won` |
| E7. Gana con 6 | 94 | 6 | 100 | Nadie, gana Ana | `rolled` 6, `moved` 94→100, `won` |
| E8. Rebote | 96 | 5 | 99 | Beto | `rolled` 5, `moved` 96→100, `bounced` 100→99 |
| E9. Rebote y serpiente | 98 | 5 | 76 | Beto | `rolled` 5, `moved` 98→100, `bounced` 100→97, `slid` 97→76 |
| E10. Rebote con 6 | 96 | 6 | 98 | Ana | `rolled` 6, `moved` 96→100, `bounced` 100→98, `extraTurn` |
| E11. Desde la 99 | 99 | 1 | 100 | Nadie, gana Ana | `rolled` 1, `moved` 99→100, `won` |

- **E12. Tres seises seguidos.** Ana parte de la 0 y saca 6, 6 y 6: pasa por la 6 y la 12, llega a la 18, sube a la 39 y todavía vuelve a lanzar.
- **E13. Casilla compartida.** Si Beto está en la 16 y Ana llega a la 16, las dos fichas quedan allí y no ocurre nada más.

## 9. Variantes elegidas

### P1. Cómo se llega a la 100: con rebote

- **Rebote (elegido).** Es la forma más conocida, la ficha se mueve en cada tirada y mantiene la emoción hasta el final. Es la opción más larga.
- **Número exacto sin mover.** Si sobra, la ficha no se mueve. Dura algo menos, pero deja turnos en los que no pasa nada.
- **Basta con pasar.** Cualquier número que llegue o se pase gana. Es la más corta y la más simple.

### P2. El 6 da otro turno: sí

Es lo habitual y da pequeños momentos de suerte. Los turnos por jugador bajan cerca de un 17 %, aunque el total de lanzamientos casi no cambia.

### P3. Límite de seises seguidos: ninguno

Es una regla menos. Tres seises seguidos ocurren 1 de cada 216 veces, y limitarlos casi no cambia la duración. La alternativa sería que el tercer 6 seguido moviera la ficha pero no diera otro turno.

### P4. Tablero: varía un poco en cada partida

Pedido por el usuario el 2026-12-30, para que no sea siempre igual. Cada extremo se mueve como máximo 2 casillas en su fila respecto a la base del sorteo (R7). Se descartó sortear escaleras y serpientes en cualquier sitio. Elegir por número de cruces tampoco bastaba: salían saltos paralelos y pegados que casi no se cruzan.

Medido en 1 000 semillas (extremo tapado: a menos de 0,55 de otro salto; pegados: más de 1 casilla a menos de 0,6; con casillas cuadradas y 1,3 veces más anchas):

| Tableros con | Eligiendo por cruces | Eligiendo por enredo |
|---|---|---|
| Algún extremo tapado | 1 000 | 0 |
| Alguna pareja pegada | 1 000 | 0 |

- Con un margen más exigente, por las ondas de las serpientes (0,75 y 0,8), todavía pasa cerca: en casillas cuadradas casi todos los tableros tienen algún roce así; en casillas anchas, 6 de 1 000 con un extremo y la mitad con una pareja.
- Variedad: 1 000 tableros distintos y ningún uso del último recurso; cada extremo aparece en 3 casillas o más.
- Preparar un tablero tarda 4 ms de mediana y 15 ms en el percentil 95 en el equipo de desarrollo (algún caso aislado llega a unos 40 ms).

Duración frente al tablero original (200 000 partidas por caso; media / percentil 95):

| Jugadores | Turnos del ganador, original | Con tablero sorteado | Lanzamientos, original | Con tablero sorteado |
|---|---|---|---|---|
| 2 | 25,6 / 49 | 25,3 / 48 | 61 / 115 | 60 / 114 |
| 4 | 19,2 / 33 | 19,0 / 32 | 90 / 154 | 89 / 152 |
| 6 | 16,7 / 27 | 16,6 / 27 | 117 / 189 | 116 / 189 |

Entre 200 tableros, la media de turnos va de 22,1 a 28,4 con 2 jugadores, de 17,1 a 20,8 con 4 y de 14,8 a 18,1 con 6.

### Duración estimada (tablero original)

Simulación de 100 000 partidas por caso. "Turnos" son los del ganador (los demás tienen los mismos o uno menos); un turno incluye sus lanzamientos extra. Cada celda muestra **media / percentil 95** (el 95 % de las partidas no pasa de ese número).

Turnos por jugador:

| Llegada | 6 extra | 2 jugadores | 4 jugadores | 6 jugadores |
|---|---|---|---|---|
| **Rebote** | **Sí, sin límite** | **25,5 / 48** | **19,2 / 33** | **16,7 / 27** |
| Rebote | No | 30,8 / 58 | 23,3 / 39 | 20,4 / 32 |
| Exacto sin mover | Sí, sin límite | 22,3 / 38 | 17,6 / 28 | 15,7 / 24 |
| Basta con pasar | Sí, sin límite | 19,2 / 33 | 15,1 / 24 | 13,4 / 20 |

Lanzamientos totales de la partida:

| Llegada | 6 extra | 2 jugadores | 4 jugadores | 6 jugadores |
|---|---|---|---|---|
| **Rebote** | **Sí, sin límite** | **61 / 115** | **90 / 154** | **117 / 190** |
| Rebote | No | 61 / 115 | 92 / 155 | 120 / 191 |
| Exacto sin mover | Sí, sin límite | 53 / 90 | 83 / 131 | 110 / 167 |
| Basta con pasar | Sí, sin límite | 45 / 78 | 70 / 112 | 93 / 142 |

Con límite de dos turnos extra, las cifras difieren de "sin límite" en menos de un 1 %.
