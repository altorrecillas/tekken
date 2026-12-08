# Puños de Barrio — Torneo de los amigos

Juego de lucha 3D al estilo Tekken 3 que se ejecuta en el navegador (WebGL2 + Three.js r186).
Los siete luchadores se han generado a partir de las fotos de esta carpeta: Alejandro, Aleix, Camilo, Rafa, Zapponi, Dani y Noemí. Orión, el androide, es un diseño propio.

## Cómo jugarlo

El juego tiene que servirse por HTTP; abrir `index.html` como fichero no funciona.

```bash
cd tekken
python3 -m http.server 8000
# abre http://localhost:8000/ en Chrome, Edge o Firefox
```

- La calidad se elige en **Opciones** o por URL: `?q=low|medium|high|ultra`. Si no eliges ninguna, el juego usa `high` en ordenador, `medium` en tablet y `medium` o `low` en móvil (según la memoria del dispositivo).
- En la calidad `high` y superior se activan MSAA, GTAO, reflejos planos en la piscina y sombras en cascada de 2×2048.
- La resolución interna se ajusta sola para mantener unos 60 fps. Para fijarla, añade `?nodynres=1`.

### En el móvil o la tablet

- El juego se adapta a la pantalla: se juega en horizontal y, en vertical, pide girar el móvil (el combate se pausa solo).
- Al tocar la primera opción del título, el juego pasa a pantalla completa y bloquea la orientación horizontal (Android y iPad).
- En el iPhone, Safari no permite pantalla completa ni vibración a una web. Para jugar a pantalla completa, usa **Compartir → Añadir a pantalla de inicio**: el juego es una PWA (`manifest.webmanifest`) y se abre como una app.
- Los personajes se cargan bajo demanda: el título aparece tras descargar unos 27 MB y el resto se descarga en segundo plano. Las texturas se limitan a 1024 px en móvil y a 2048 px en tablet para no agotar la memoria de la GPU.
- Si el móvil se bloquea o cambias de app, el combate se pausa y el audio se suspende.
- **La pantalla no se apaga mientras juegas** (0.91): durante los combates, su carga, los Puñetality, las jugadas repetidas y los finales, aunque no toques la pantalla. En los menús sigue encendida hasta 2 minutos después del último toque, tecla o botón del mando; después el móvil puede apagarla como siempre. Usa la función del navegador para mantener la pantalla encendida (Screen Wake Lock). Donde no la hay, o no funciona, reproduce un vídeo diminuto, mudo e invisible en bucle (`assets/ui/awake.*`), que también la mantiene encendida. En iPhone y iPad usa las dos a la vez: antes de iOS 18.4, la función decía que sí en la app añadida a la pantalla de inicio, pero la pantalla se apagaba igual (`js/engine/wakelock.js`).

### Publicarlo en Internet

Es una web estática: vale cualquier hosting con HTTPS (GitHub Pages, Netlify, Cloudflare Pages o un servidor propio). El HTTPS hace falta para poder instalarla como app en el móvil.

- **GitHub:** ejecuta `bash subir_a_github.sh` en esta carpeta. El script te pregunta a qué repositorio subirlo (o crea uno nuevo), hace el commit a tu nombre, lo sube y, si quieres, lo publica con GitHub Pages. Así se puede jugar desde `https://<tu-usuario>.github.io/<repositorio>/`.
- Las mallas de los personajes se sirven **cuantizadas** y comprimidas (`mesh.bin.gz`, unos 13 MB los siete luchadores; antes eran 26 MB). Las posiciones van en enteros de 16 bits dentro de la caja de cada pieza (unos 0,03 mm de precisión) y las normales, UV, pesos, colores y tangentes en enteros pequeños. Comparado píxel a píxel con las mallas originales, no hay diferencia visible. El juego las descomprime y las decodifica en el navegador (`js/charloader.js`), así que no hay que configurar nada en el servidor. Si cambias un personaje, `tools/pipeline/buildchar.py` las vuelve a generar ya cuantizadas, con su `.gz`; `bash tools/precompress.sh` regenera todos los `.gz`.
- **Juego guardado en el móvil** (`sw.js`, generado por `tools/swbuild.py`, que `subir_a_github.sh` ejecuta antes de cada subida; `js/engine/offline.js`): en la web publicada, la segunda vez el juego carga al instante desde el móvil y se puede jugar sin conexión con todo lo que ya se haya usado (salvo el online). Cada fichero va con su huella: al publicar una versión nueva solo se descarga lo que ha cambiado, y arriba aparece «NUEVA VERSIÓN DISPONIBLE · TOCA PARA ACTUALIZAR». En un servidor de desarrollo no se activa (con `?sw=1` sí, para probarlo); `tools/swtest.mjs` lo prueba de punta a punta (instalación, recarga desde el móvil, sin conexión, combate sin conexión y actualización).
- **Calidad automática:** mientras no elijas una a mano (Opciones → Calidad gráfica → AUTOMÁTICA), el juego mide en los combates si el dispositivo va justo (ni bajando la resolución aguanta) o sobrado, y ajusta la calidad para la próxima vez que se abra, avisándolo una vez.
- **Pantalla de carga de cada combate:** si la carga tarda un momento, aparece una pantalla de enfrentamiento: los dos luchadores cara a cara (retrato, nombre y apodo, con el borde de su color), un «VS» dorado, la imagen del escenario al que vais desenfocada de fondo con su nombre, en el arcade el «COMBATE X DE Y», una barra que se llena con la carga real por fases (descarga de los luchadores, construcción del escenario, texturas contadas una a una, preparación de los sombreadores) con lo que está haciendo y el porcentaje, y un consejo que cambia cada pocos segundos (controles, trucos y alguna broma de cada amigo). Si la carga es instantánea no aparece, y si aparece se queda lo justo para leerse. Antes de quitarla se compilan los sombreadores del combate (`compileAsync`), para que los primeros fotogramas no den tirones; el Distrito Neón y el PC se construyen por partes, dejando respirar a la página entre una y otra.
- **Texturas en WebP** (`tools/webpassets.py`): las de los luchadores (salvo las de la cara, que siguen en JPEG para no perder nada del parecido) y las de los escenarios se descargan en WebP, un 40 % menos con el mismo aspecto: los luchadores pasan de 20,7 MB a 13 MB en total y los escenarios de 11 MB a 6,6 MB (La Portería, que se carga al arrancar, también). El traje de Orión bajó de 3 MB a 0,6 MB. Los JPEG siguen siendo los originales de la cadena de creación; después de reconstruir un luchador hay que volver a pasar la herramienta.
- **Carga escalonada:** la primera pantalla solo espera al código, al escenario y a los datos pequeños de los menús (unos 6 MB): el título sale sobre La Portería vacía y los dos luchadores del fondo entran andando en cuanto llegan; el resto de la plantilla se descarga después, de uno en uno, sin bloquear nada. Antes había que bajar unos 27 MB (todos los luchadores del fondo y sus texturas) antes de ver el título. La pantalla de carga se ve desde el primer instante: el logo con una fuente de reserva mientras llega la suya, una barra que se mueve mientras baja el código y luego el progreso real, y una línea con lo que se está preparando.
  - Las fuentes van en WOFF2 con solo los caracteres que usa el juego (11 KB cada una en vez de 60–400 KB en TTF).
  - Las texturas compartidas (mechones de pelo, ojos, dientes, pestañas) van en WebP: una décima parte del PNG, con la transparencia exacta. El pipeline sigue escribiendo los PNG como fuente y genera los WebP.
  - Los shaders se compilan antes del primer fotograma (`compileAsync`, en paralelo donde la GPU lo permite).
  - `index.html` pide todos los módulos de una vez (`<link rel="modulepreload">`) en vez de descubrirlos import a import. Si añades, quitas o renombras un módulo, ejecuta `python3 tools/preloads.py` para regenerar la lista.
  - Cada luchador se descarga un 30 % más ligero que en la versión 0.70 (de 35 a 25 MB los siete): las mallas guardan cada dato como diferencia con el vértice anterior y con los bytes agrupados por importancia (lo que mejor comprime en cada caso), y la cabeza ya no repite los vértices del cuerpo (un 34 % menos de malla, idéntica al decodificarla; en la tarjeta gráfica cabeza y cuerpo comparten esos datos); las texturas, con el fondo de sus islas relleno de forma suave, comprimen mucho mejor (de 22 a 15 MB). En una red de móvil de 20 Mbps, entrar en un combate tarda algo más de un segundo menos.
- `.gitignore` deja fuera la carpeta `_sin_usar/` (ficheros que el juego no usa; se puede borrar) y las fotos originales de los luchadores.

## Modos

| Modo | Descripción |
|---|---|
| Arcade | Te enfrentas a los otros siete, uno tras otro (la pantalla de carga indica «COMBATE X DE 7»). Al vencerlos a todos eres **Campeón del barrio** y ves el **final** de tu luchador. La CPU se endurece en cada combate; los escenarios van en orden desde el que elijas (o uno al azar en cada combate con ALEATORIO). |
| Versus → 2 jugadores | Dos jugadores juntos, **cada uno con su móvil**: uno crea la partida y le sale un QR; el otro lo escanea (desde el juego o con la cámara normal del móvil) y entra. Sin internet también funciona, con dos QR. Ver [Versus online](#versus-online-dos-móviles). |
| Versus → Online | Dos jugadores, **cada uno desde su casa**, por internet con el servidor del juego en Cloudflare: partidas abiertas o código. Ver [Versus online](#versus-online-dos-móviles). |
| Versus → Misma pantalla | Dos jugadores en la misma pantalla, con teclado o mandos. En un móvil o tablet sin mando no aparece. Después de elegir luchadores se elige el escenario. |
| Desafíos → Supervivencia | Combates seguidos a **un solo asalto** contra rivales al azar (nunca el mismo dos veces seguidas), en un escenario distinto cada vez. **La vida no se recupera:** empiezas cada combate con la que te quedó, más un 20 %. La CPU se endurece combate a combate según la dificultad. Se acaba al perder un combate (o con RENDIRSE); la marca es cuántos has ganado seguidos. |
| Desafíos → Contrarreloj | Los siete rivales, uno tras otro, a un asalto y con la vida llena, **contra el crono**: debajo del reloj del asalto se ve el tiempo total («⏱ 1:23.45») y tu récord. Solo cuenta el tiempo de pelea (ni las presentaciones, ni las cargas, ni las pantallas de resultados). Perder un combate acaba el intento. |
| Desafíos → Récords | Las diez mejores marcas de cada desafío, con el luchador, la dificultad y el día. Se guardan en el dispositivo; la marca nueva sale resaltada al acabar. En los desafíos no hay REINICIAR COMBATE en la pausa. |

Los dos versus están en el submenú **VERSUS** del menú principal.

**Versión:** el número de versión se ve en pequeño en la esquina inferior izquierda de los menús (por ejemplo «v0.77»). Así se sabe qué versión ha cargado cada móvil, porque GitHub Pages y los navegadores guardan los ficheros en caché un rato. Está en `js/version.js` y **hay que subirlo con cada cambio que se publique**. Dos móviles con versiones distintas no pueden jugar online juntos: el que se une recibe un aviso con las dos versiones.
| Entrenamiento | Sparring configurable, grabación del rival, historial de entradas y pruebas de combo. Ver [Entrenamiento](#entrenamiento). |
| Tutorial | Aprende a jugar paso a paso, en el gimnasio del barrio. Ver [Tutorial](#tutorial). |

**Dificultad** (menú principal, se recuerda entre partidas): **Fácil**, **Normal** o **Difícil**. Fija el nivel de la CPU (de 1 a 5) en cada uno de los seis combates del arcade:

| Dificultad | Niveles de la CPU, combate a combate |
|---|---|
| Fácil | 1 · 1 · 2 · 2 · 3 · 3 |
| Normal | 2 · 2 · 3 · 3 · 4 · 4 |
| Difícil | 3 · 4 · 4 · 5 · 5 · 5 |

- En los niveles bajos la CPU se cubre poco: a menudo avanza con la guardia bajada en vez de esperar quieta (quedarse quieto ya bloquea los golpes altos y medios), deja entrar las series de golpes, apenas castiga y casi no hace combos aéreos ni Rage Arts. En los altos se cubre, castiga los golpes bloqueados y remata en el aire.
- Medido con `tools/diffbench.mjs` (un jugador novato simulado contra la CPU): gana ocho de cada diez asaltos contra el nivel 1, siete contra el 2, casi seis contra el 3, algo más de tres contra el 4 y menos de dos contra el 5. Antes ganaba cuatro de cada diez contra el nivel 1 y poco más de uno contra el 3.
- El nivel del compañero de **Entrenamiento** (acción CPU) usa la misma escala.

**Resultados y JUGADA DEL COMBATE:** al acabar cada combate (arcade, versus y online) sale una pantalla con los datos de los dos: golpes, daño, mejor combo, contraataques, lanzamientos, agarres, bloqueos y Rage Arts, y la jugada del combate (por ejemplo «COMBO DE 5 GOLPES · 78 DE DAÑO · K.O.»).
- **▶ VER JUGADA** la repite a cámara lenta, con letterbox, sus efectos y sus sonidos. Es exactamente lo que pasó: el combate es determinista, así que se vuelve a simular desde una instantánea guardada justo antes, con las mismas pulsaciones.
- La jugada se elige por puntuación: el daño, la longitud del combo, y si tuvo lanzamiento, contraataque, Rage Art, agarre o K.O. (más si fue el K.O. final o una ronda perfecta).
- En el arcade, entre combate y combate, el botón principal es **SIGUIENTE COMBATE**.

**Trajes:** en la selección de luchador cada uno tiene un **segundo traje** de otros colores (Q / E con el teclado del jugador 1, − / = el jugador 2, mientras no se hayan asignado a una acción; L1 / R1 con mando, o las flechas ◀ ▶ del panel). Si los dos eligen al mismo luchador con el mismo traje, el segundo jugador sale con el otro, para distinguirlos. El **traje de campeón** (dorado y negro) se desbloquea al ganar el arcade con ese luchador. Tres luchadores tienen además un **traje temático**, con ropa propia (no solo otros colores):
- **Alejandro — RUNNER:** camiseta técnica naranja flúor con su dorsal de la «CURSA DEL BARRIO» (el 42) y «RECORDS ON» a la espalda, y pantalón corto negro de correr.
- **Camilo — GIMNASIO:** camiseta de tirantes negra con «DOMINADAS POWA» en rojo en el pecho; se le ven los hombros y los brazos.
- **Noemí — CENTRAL DE ALARMAS:** el polo gris oscuro de la central, con «CENTRAL DE ALARMAS» bordado en amarillo en el pecho y «OPERADORA» a la espalda, con sus vaqueros.
- Cada traje temático lleva su propia ropa en `assets/chars/<luchador>/<traje>/` (las prendas y qué parte del cuerpo queda a la vista). Se descarga solo si alguien lo elige; si no llega, el luchador sale con su ropa de siempre. Alejandro sale de serie con su **polo azul** (el amarillo de su foto es su segundo traje), y sus retratos lo muestran así. Online, cada móvil ve el traje que ha elegido el otro.

**EXTRAS** (menú principal):
- **LOGROS:** 28 logros, por ejemplo completar el tutorial (PRIMERA CLASE), primera victoria, campeón del barrio, ronda perfecta, combo de 5 y de 7 golpes, remates con Rage Art, contraataque o agarre, remontada, 500 golpes, todos los escenarios, ganar online, completar las pruebas de combo, estampar al rival contra una pared (ESTAMPADO), 5 victorias seguidas en Supervivencia o completar el Contrarreloj. Al desbloquear uno aparece un aviso arriba a la derecha.
- **FINALES:** los finales del arcade desbloqueados, para volver a verlos.
- **CABEZONES:** cabezas grandes (solo de aspecto; los golpes miden la cabeza real). Se desbloquea al ganar el arcade.
- **CONTROLES:** la ayuda de controles, con las teclas y los botones tal como los tenga cada jugador, y **CONFIGURAR** para cambiarlos (ver [Cambiar los controles](#cambiar-los-controles)).
- Todo se guarda en el dispositivo.

**Continuar (arcade):** el arcade se guarda solo en el dispositivo. Guarda la escalera de rivales, la dificultad y, a mitad de un combate, el combate exacto: ronda, vida, posiciones y reloj.
- **Cuándo se guarda:** cada 3 segundos de combate y siempre que el juego deja la pantalla (cambias de app, bloqueas el móvil o cierras la pestaña).
- **Al volver:** el primer botón del menú es **CONTINUAR** (por ejemplo «ARCADE · RAFA · 3/5»). El combate sigue donde estaba tras una cuenta atrás 3-2-1.
- En la pausa del arcade, **GUARDAR Y SALIR** vuelve al menú sin perder la partida.
- **Entre combates:** si has ganado, CONTINUAR pasa al siguiente rival; si has perdido, repite ese combate.
- **Cuándo se borra:** al ser campeón o al empezar un arcade nuevo.
- El Versus, el Entrenamiento y el modo online no se guardan.
- Si el juego se actualiza entre medias, el combate guardado empieza de nuevo, pero se conserva el progreso de la escalera.

## Entrenamiento

- **AJUSTES DE ENTRENAMIENTO** (en la pausa):
  - **Rival:** de pie (no bloquea), agachado, salta, CPU (nivel 1 a 5) o repite tu grabación.
  - **Bloqueo:** no, todo (los bajos agachado), aleatorio o **para** (te para todos los golpes con el botón BLOQUEO, para practicar el castigo después de una parada).
  - **Castiga tras bloquear:** responde con su golpe más rápido.
  - **Se recupera rodando:** al caer.
  - **Historial de entradas:** en pantalla, con dirección, botones y frames que se mantuvo cada entrada.
- **Grabar al rival:** pulsa **R** (o el botón en los ajustes). Tras una cuenta atrás manejas tú al rival hasta 10 segundos. Pulsa **R** para terminar y el rival repite lo grabado en bucle. **P** para la reproducción o la reanuda.
- **Pruebas de combo:** cinco por luchador, de la más fácil a la más difícil (uno-dos, cadenas, lanzamiento y combo aéreo, su golpe estrella). Arriba a la derecha se ve la secuencia y se marca cada golpe que entra. **T** pasa a la siguiente. El progreso se guarda y cuenta para los logros. `tools/trainingtest.mjs` comprueba que todas se pueden hacer.
- En la pantalla se siguen viendo el estado del rival y la ventaja en frames de cada golpe.

## Tutorial

**TUTORIAL** (menú principal, «APRENDE A JUGAR»): eliges luchador y empiezas directamente en **El gimnasio del barrio** contra un compañero de sparring. Arriba aparece la lección con lo que hay que hacer, explicado con tus controles: las teclas del teclado (tal como las tengas configuradas), los botones del mando o los botones táctiles. Al conseguirlo sale **¡BIEN!** y pasa a la siguiente; abajo se ven los rombos de las lecciones hechas.

Las 15 lecciones:
1. **Moverse:** acercarse al rival y alejarse.
2. **Dash:** adelante dos veces.
3. **Esquiva lateral:** arriba o abajo una vez.
4. **Los cuatro botones:** golpear con 1, 2, 3 y 4.
5. **La cadena 1, 2.**
6. **Tu cadena propia:** 1, 2, 3, que acaba en el golpe de cada uno.
7. **Bloquear:** el compañero ataca; hay que parar tres golpes manteniendo atrás (o BLOQUEO). Si te alejas, te alcanza con un dash.
8. **Bloqueo bajo:** parar dos patadas bajas agachado.
9. **La parada:** BLOQUEO justo antes del golpe.
10. **Lanzar y rematar:** el gancho y 1, 2 en el aire.
11. **Tus especiales:** conectar dos golpes especiales distintos (en el móvil, con los botones ★).
12. **Agarrar:** 1 + 3.
13. **Zafarse:** el compañero intenta agarrarte; pulsa 1 a tiempo.
14. **Las paredes:** los dos aparecéis junto a las máquinas del gimnasio; hay que estampar al rival contra ellas.
15. **Rage Art:** con la vida baja, 1 + 2 + 3 + 4.

- **T** (o el botón **SALTAR ▸** en el móvil) salta la lección.
- Nadie cae K.O. durante el tutorial: la vida se recupera sola entre lección y lección.
- Al terminar, **¡TUTORIAL COMPLETADO!** y el logro **PRIMERA CLASE**.
- `tools/tutorialtest.mjs` comprueba con un jugador simulado que las 15 lecciones se pueden completar con los ocho luchadores.

## Versus online (dos móviles)

Cada jugador pelea desde su propio móvil u ordenador: en la misma WiFi, en el punto de acceso de uno de ellos o **cada uno desde su casa** (con código). No hace falta instalar nada. Está hecho a partir de la plantilla de `PlantillaWeb/plantilla/multijugador/` y de sus notas (`PlantillaWeb/notas/multijugador-wifi-qr.md`).

**Cómo se juega**

**Juntos (VERSUS → 2 JUGADORES):** uno pulsa **CREAR PARTIDA** y le sale un QR grande (con el código de 4 cifras debajo). El otro pulsa **UNIRSE** y lo enfoca con la cámara, o lo escanea con la cámara normal del móvil: el QR es un enlace al juego (`…/?unirse=1234`) que abre el juego y entra solo en la partida. Si no tiene cámara, **ESCRIBIR CÓDIGO**. Estas partidas no salen en la lista de internet. **Sin internet**, CREAR PARTIDA pasa sola al modo de dos QR: cada móvil enseña un QR que el otro lee con la cámara. La cámara solo funciona con https (la web publicada, no `http://192.168…`). Después, como abajo desde el paso 4.

**Cada uno desde su casa (VERSUS → ONLINE):**

1. En los dos móviles: **VERSUS → ONLINE** en el menú principal. Cada uno escribe su nombre.
2. Uno pulsa **CREAR PARTIDA** y sale un código de 4 cifras. Al otro, esté en su casa o en la misma WiFi, **la partida le aparece sola** en **PARTIDAS ABIERTAS**, con el nombre de quien la creó; las de su misma WiFi salen primero, marcadas «EN TU WIFI». Si no le sale, pulsa **UNIRSE CON CÓDIGO** y lo escribe.
   - En la sala, **VISIBLE PARA** decide quién la ve: **TODOS** (sale en la lista de internet, lo normal) o **SOLO CON CÓDIGO** (no sale en internet, solo a los de la misma WiFi y a quien tenga el código). Se recuerda para la próxima vez.
3. Si estáis juntos, mejor **VERSUS → 2 JUGADORES** (arriba): con el QR no hay que escribir nada.
4. El anfitrión elige las **reglas**: rondas para ganar (1, 2 o 3), tiempo (30, 60 o 99 s) y retardo de entrada (automático o de 1 a 4 fotogramas). Después pulsa **¡A LUCHAR!**.
5. Los dos eligen luchador en la misma pantalla y cada uno ve el cursor del otro en directo. Después, en la pantalla de escenarios, elige el anfitrión y el otro móvil ve su cursor moverse (y la ruleta, si elige ALEATORIO).
6. Al acabar: marcador de la noche (y el historial contra ese rival), **REVANCHA**, **CAMBIAR LUCHADOR**, **▶ REPETICIÓN** del combate o **SALIR**.

**Durante el combate**

- Bajo el reloj está el **medidor de conexión**: barras y ping. Si lo tocas, muestra el retardo, la corrección media, las esperas y el estado de la sincronía.
- La **pausa es compartida**: si un jugador pausa, el combate se para en los dos móviles. Al continuar hay una cuenta atrás 3-2-1 en los dos. Desde la pausa se puede abandonar el combate (lo gana el rival).
- Si la WiFi se corta o el otro móvil se atasca un momento, el combate lo absorbe. Si el parón pasa de un segundo, sale el aviso «Esperando a…». Si se pierde la conexión y la partida es con código, el móvil invitado vuelve solo a su sitio y el combate sigue donde estaba. Con QR no hay vuelta atrás.
- En el móvil, el gesto **atrás** pide confirmación: hay que hacerlo dos veces para salir de la partida. La pantalla no se apaga mientras se juega.
- Tu luchador lleva la marca **TÚ** bajo la barra de vida y, en el móvil, los golpes fuertes que recibes se notan con una vibración (si la tienes activada en Opciones).

**Cómo funciona (netcode rollback)**

Es el sistema de los juegos de lucha grandes (GGPO: Street Fighter 6, Tekken 8…):

- **Los dos móviles simulan el combate entero.** Por la red solo viajan los mandos: 2 bytes por fotograma y jugador.
- Tus golpes se ejecutan al instante, con un retardo fijo de 1 o 2 fotogramas. En **AUTO**, el retardo se calcula según el ping.
- Para los fotogramas cuyo mando del rival aún no ha llegado, el juego **predice** que sigue haciendo lo mismo. Puede ir hasta 18 fotogramas (300 ms) por delante antes de esperar. Los móviles se atascan más que un ordenador (al recoger basura de memoria o subir una textura), y así el combate no se para por un tirón de la WiFi o del otro móvil.
- Si un móvil se atasca, en cuanto vuelve recupera de golpe los fotogramas que le faltan, en vez de obligar al otro a esperarle. Con tirones simulados de 150 a 450 ms, el otro móvil pasó de estar parado 6,4 s cada dos minutos a 1,4 s.
- Los efectos (chispas, polvo, estelas) se preparan ocultos mientras carga el combate. Antes, la primera vez que salían, el móvil compilaba sus shaders a mitad de pelea y daba un tirón.
- Durante el combate online, la resolución dinámica solo baja, nunca sube: cada cambio reconstruye los búferes de imagen y es otro tirón. Vuelve a subir entre combates.
- Cada fotograma se guarda (unos 30 µs). Si el mando real del rival era otro, el combate **retrocede** a ese fotograma y lo vuelve a jugar en el mismo refresco de pantalla. Con una WiFi normal son correcciones de 1 o 2 fotogramas, invisibles.
- El móvil que va por delante frena un poco hasta que los dos juegan el mismo fotograma a la vez.
- Cada medio segundo los dos comparan una huella del estado. Si alguna vez no coincidieran (por un error, o porque dos navegadores redondean distinto un seno), el móvil invitado toma el estado del anfitrión y sigue.
- La simulación es **determinista**: no depende del azar, ni de la cámara de cada móvil, ni de cuántos fotogramas por segundo dibuje. Por eso la repetición del combate sale exacta.
- Los efectos (chispas, sonidos, rótulos) de un fotograma que se vuelve a jugar no se repiten.

**Versión:** los dos móviles tienen que tener la misma versión del juego. Si no, el que se une recibe un aviso para recargar la página. La versión de red (`js/net/config.js`) es la del juego (`js/version.js`) más una huella de los movimientos de todos los luchadores. **Con cada cambio, sube la versión en `js/version.js`.**

**Límites**

- El código y la búsqueda en la WiFi usan el **servidor propio del juego en Cloudflare** (el proyecto `servidor-multijugador`; su dirección está en `SERVER`, en `js/net/config.js`) solo para presentar a los dos móviles; después todo va directo de móvil a móvil. Habla el mismo idioma que el servidor de PeerJS que se usaba antes. El mismo servidor guarda la lista de **PARTIDAS ABIERTAS**: cada sala visible le dice su código, su anfitrión y cuántos hay dentro, y deja de salir al empezar el combate, al hacerla privada o al cerrarse. El menú la pide cada 3 segundos mientras está a la vista. Si el servidor falla, el QR sigue funcionando. Para probar con otro servidor: `?sig=ws://<servidor>/peerjs`.
- Si los dos móviles no consiguen conectarse directamente en 5 segundos (dos móviles en una WiFi que esconde sus direcciones y no deja que una conexión salga y vuelva a entrar, una red móvil que no deja entrar nada, una WiFi de invitados o de hotel), el juego pasa solo por el **relé del servidor del juego** (`/rele/<id>`, en `servidor-multijugador`): funciona igual, con algo más de retraso (unos 70 ms de ida y vuelta). El medidor de conexión (tócalo) dice entonces **POR EL SERVIDOR**, y la sala, «por el servidor». Solo con código, no sin internet. El relé público de PeerJS que se usaba antes ya no responde (08/12/2026).
- **Todavía no se ha probado con móviles de verdad.** Está probado con navegadores en el ordenador (Chromium hace de Android y WebKit de iPhone), con el servidor de códigos de prueba y también con el servidor real de PeerJS (16/10/2026). Antes de dar por buena una versión, echad una partida real con dos móviles: misma WiFi, código, QR sin datos, Android contra iPhone y un móvil que bloquea la pantalla a mitad de combate.

## Escenarios

El escenario principal es **La Portería** (antes «El Porche»): en él están el título y la pantalla de selección de luchador, y es el que viene elegido la primera vez.

**Pantalla de escenarios:** después de elegir luchador (en todos los modos) se elige dónde pelear. Abajo hay una tarjeta por escenario más **ALEATORIO**; el que está bajo el cursor se ve en grande con su nombre, una descripción, etiquetas (hora, ambiente, música) y su imagen desenfocada de fondo, con un barrido de brillo al cambiar. ALEATORIO hace correr el cursor por los escenarios, frenando, hasta pararse en uno. En el arcade, el escenario elegido es el del primer combate y los siguientes van en orden; con ALEATORIO, cada combate es en uno al azar (sin repetir el anterior). Junto a la información hay un botón grande **«¡A LUCHAR! ▶»** (o **«GIRAR LA RULETA ▶»** en ALEATORIO) que late con el color del escenario, con la tecla que hace lo mismo debajo (o «toca otra vez la tarjeta» en el móvil). Se maneja con izquierda / derecha y el botón de aceptar, con el ratón o tocando (un toque en una tarjeta la muestra; el botón o un segundo toque la eligen); VOLVER deshace la última elección de luchador. Las imágenes (`assets/stages/*.webp`, unos 30-80 KB cada una) se descargan en segundo plano mientras se elige luchador y se sacan con `tools/stageshots.sh`. Al confirmar, el escenario empieza a construirse detrás de la pantalla mientras sale «¡A LUCHAR!», así que la carga que viene después es más corta.

Cada escenario suena distinto: tiene su propio estilo de música, con varias canciones que se van turnando (cada combate empieza con la siguiente y, si una termina, entra otra), y una más fuerte para la ronda decisiva, cuando a los dos les falta un asalto para ganar. Funk y hip hop urbano en La Portería, disco latino y salsa en la azotea, rock en la meta de la carrera, música de discoteca en el festival, synth oscuro en el Distrito Neón y electro en el PC de Orión. Los golpes, además, resuenan en el espacio de cada sitio (la calle estrecha y los soportales de La Portería, la azotea abierta, los edificios altos de la avenida, la concha del escenario del festival, la calle mojada entre torres, la caja metálica del ordenador).

- **La Portería** («el lugar donde se viene a trabajar»): una calle real del barrio, sacada de una foto: la planta baja es la foto limpia (sin interfaz de mapas, personas ni número de portal), con las persianas llenas de grafitis, las columnas de piedra y un aparcamiento cubierto con profundidad real, fluorescentes (uno parpadea) y la barrera amarilla y negra. Encima, ventanales industriales y una marquesina de hormigón. Día nublado, plátanos de sombra, farolas y contenedores. Los edificios vecinos y los de enfrente reutilizan trozos de la foto en sus plantas bajas.
- **Azotea al atardecer**: terraza con piscina, palmeras y el pueblo iluminándose frente al mar.
- **La Meta 10K**: la meta de una carrera popular en una avenida, con arco hinchable, reloj de carrera, público animando y una plaza.
- **El Festival**: el escenario al aire libre de las fiestas del barrio, al atardecer, a partir de una foto. La concha del escenario con su pantalla LED, las torres con lonas, el cartel de la cabina del DJ, la tarima de madera, el cañizo, los pinos y el hormigón de la plaza salen de la foto, limpia: sin la chica de blanco, sin la gente del escenario ni el vigilante, sin la fecha, y con la marca de ron de las lonas cambiada por «PUÑOS DE BARRIO» (`tools/festival_prep.py`). Alrededor, en 3D: la tarima con barandillas de andamio, la cabina con los platos, torres de luces, la carpa del técnico de sonido, una barra, un food truck, guirnaldas de bombillas, focos móviles que barren a ritmo de música y público bailando. Las barras de luz, la pantalla y el público siguen el compás de la canción que suena (su tempo y su primer pulso medidos en cada pista).
- **Distrito Neón** (estilo cyberpunk): el barrio en 2099, de noche y lloviendo. Una calle entre torres con el asfalto mojado que refleja los neones (charcos como espejos y reflejos alargados de cada rótulo), paso de cebra, aceras con bordillo y alcantarillas que echan vapor. A pie de calle, una fila de tiendas con el interior iluminado tras el cristal (ramen, farmacia, karaoke, cibercafé, tatuajes, lavandería, sushi...), cada una con su rótulo de neón encima, toldo con tira de luz y la luz derramada sobre la acera; algunas cerradas con la persiana bajada y pintadas. Rótulos verticales en las fachadas (HOTEL, SUSHI, CIBER, ARCADE) que zumban y alguno parpadea, un holograma gigante de «RyC INDUSTRIAS» (los creadores de Orión), farolas, máquina de bebidas, cables cruzando la calle, coches voladores, rascacielos al fondo entre la niebla y lluvia con salpicaduras en el suelo. Todo hecho por código (`js/stage/neon.js`): las fachadas comparten unas pocas texturas en mosaico, los rótulos iguales se reutilizan y la lluvia la mueve la tarjeta gráfica.
- **Dentro del PC** (el hogar de Orión, la IA que vive en el ordenador): el interior de una torre de juegos a escala de miniatura (unas sesenta veces más grande). Se pelea encima de la **tarjeta gráfica**, sobre su placa trasera de metal; debajo giran sus tres ventiladores y, más allá del borde, se ve el suelo de la caja. Detrás, la **placa base** de pared, con sus pistas por las que corren pulsos de datos, LEDs de estado, el disipador M.2, el del chipset con su logo encendido, la pila del reloj, los **cuatro módulos de RAM** con sus barras RGB, los disipadores de la etapa de potencia con sus condensadores y bobinas, la tapa del panel trasero con su tira de luz, el conector de 24 pines con su manguera de cables entrando por un pasacables de goma, y la **bomba de la refrigeración líquida** con su pantalla redonda: la temperatura, «ORIÓN EN LÍNEA» y sus **ojos rojos** que parpadean, con los dos tubos trenzados subiendo al **radiador del techo**. Alrededor, tres **ventiladores RGB gigantes** en el frontal, uno trasero de extracción, la cubierta de la fuente con su tira de luz, el cristal lateral detrás de la cámara (con una habitación oscura y desenfocada al otro lado) y polvo flotando en la luz. Todas las luces RGB recorren el arcoíris a la vez y laten con la música (`js/stage/core.js`).

- **El gimnasio del barrio** (donde entrena Camilo): un gimnasio de barrio por dentro, hecho por código (`js/stage/gym.js`). Al fondo, una fila de **espejos** de suelo a techo con marcos negros (en calidad alta son espejos de verdad: se ven los luchadores peleando, las ventanas de la calle y el resto de la sala), el lema **«EL GYM ES FÁCIL»** encima y estanterías de mancuernas a los lados. A la izquierda, la **jaula de sentadillas** con la barra de dominadas y una barra con discos, una polea, un banco y kettlebells, y el mural **«DOMINADAS POWA»**; a la derecha, cuatro **cintas de correr** con sus pantallas encendidas. Suelo de caucho negro con motas de colores, una calle de césped artificial, techo oscuro con conductos y paneles LED, un neón rojo de «BARRIO GYM», la pizarra de récords del mes (dominadas: Camilo; 5 km: Alejandro) y un saco de boxeo colgado que se balancea con los golpes fuertes y las caídas.
  - **Paredes:** las máquinas de los dos lados y los espejos del fondo son sólidos. Contra una máquina saltan chispas con un golpe metálico; contra el espejo, se raja y caen cristales.
  - Música de rock y electro («Exit the Premises», «Ouroboros» y «Cephalopod»; en la ronda decisiva, «Summon the Rawk») y su propio ambiente: el aire acondicionado, las cintas, discos que chocan y la música de la sala de fondo.

## Controles

Los controles de fábrica (todos se pueden cambiar, ver más abajo):

| Acción | Jugador 1 (teclado) | Jugador 2 (teclado) | Mando |
|---|---|---|---|
| Moverse / saltar / agacharse | W A S D | Flechas | Stick / cruceta |
| 1 · puño izquierdo | U / Y | Num 4 / 7 | X / □ |
| 2 · puño derecho | I | Num 5 / 8 | Y / △ |
| 3 · patada izquierda | J / H | Num 1 / 9 | A / ✕ |
| 4 · patada derecha | K | Num 2 / 0 | B / ○ |
| **Bloqueo · parada** | L | Num 6 / − | R2 / RT |
| Pausa y lista de movimientos | Enter (y siempre Esc) | Num Enter / Retroceso | Start / Options |
| Atajos | se pueden asignar | se pueden asignar | L1 = 1+2 · R1 = 3+4 · L2 = agarre 1+3 (el atajo de 2+4 queda libre para asignarlo: R2 es ahora el bloqueo) |

En los menús, cada jugador usa sus propias teclas: sus direcciones para moverse, su **1** para aceptar y su **4** para volver. Intro y Espacio también aceptan, y Esc y Retroceso vuelven, mientras no se hayan asignado a una acción de combate. Con mando, ✕ / A (o □ / X) acepta y ○ / B vuelve, se hayan cambiado o no los botones del combate.

### Cambiar los controles

En **Opciones → Teclado y mando → CONFIGURAR**, en **Extras → Controles → CONFIGURAR** o en la **pausa → CONTROLES** (en el ordenador o con mando):

- Tres pestañas: **TECLADO · J1**, **TECLADO · J2** y **MANDO**. Cada acción tiene dos casillas, principal y alternativa.
- Para cambiar una, se elige la casilla (clic, toque, o moviéndose con las flechas o la cruceta y aceptando) y se pulsa la tecla o el botón nuevo. Si esa tecla ya hacía otra cosa, aunque fuera del otro jugador, **se intercambian**: la otra acción se queda con la tecla vieja. Así una tecla nunca hace dos cosas.
- **Supr** (o △ / Y en el mando) deja una casilla vacía; **Esc** (o ○ / B mientras se espera una tecla, o la cruceta mientras se espera un botón) cancela. Esc, Supr, F1–F12 y las teclas del sistema no se pueden asignar, y la cruceta del mando siempre mueve.
- Además de 1, 2, 3 y 4 se pueden asignar atajos de **1+2**, **3+4** y los agarres **1+3** y **2+4** a una sola tecla o botón.
- Una acción del luchador sin ninguna tecla sale marcada en rojo.
- **RESTAURAR TECLADO** devuelve las teclas de fábrica de los dos jugadores a la vez (pueden haberse intercambiado entre ellos); **RESTAURAR MANDO**, los botones.
- Cada cambio se guarda en el momento en el dispositivo. Las teclas salen con el nombre que tienen en tu teclado (la Ñ es la Ñ) y los botones con los del mando conectado: PlayStation (✕ ○ □ △), Xbox (A B X Y) o Nintendo.
- Los atajos de Entrenamiento (R, P y T) solo funcionan mientras no se hayan asignado a una acción.

### Controles táctiles

En móvil y tablet aparecen controles en pantalla durante el combate, con la disposición de los juegos de lucha para móvil:

- **Joystick a la izquierda:** aparece donde apoyas el pulgar, en cualquier punto de la mitad izquierda. Tiene 8 direcciones con zona muerta, y las diagonales se mantienen estables (agacharse bloqueando, abajo-adelante + 2). Los dashes y las esquivas se hacen con toques rápidos, igual que con la cruceta.
- **Botones 1 2 / 3 4 a la derecha:** en la disposición de la recreativa (puños arriba, patadas abajo), girados para seguir el arco del pulgar. El hueco entre dos botones pulsa los dos a la vez (1+2, 3+4, 1+3 y 2+4). Se puede deslizar el pulgar de un botón a otro.
- **★ PUÑO y ★ PATADA** (0.84): una tercera columna de botones, a la derecha, donde descansa el pulgar, como los controles modernos de Street Fighter 6. Lanzan los especiales del luchador sin tener que hacer el comando: el joystick elige cuál (quieto, adelante, atrás o abajo; con ★ PATADA hacia arriba, la patada en salto). El botón muestra en todo momento el nombre del golpe que va a salir, y cambia al mover el joystick o al cambiar de lado. Por ejemplo, Alejandro: ★ PUÑO quieto = combo tatuado, adelante = puñetazo Superman, atrás = llegada a meta, abajo = gancho; ★ PATADA quieto = patada voladora, adelante = patada a la carrera, atrás = patada de vallista, abajo = barrido. La tabla de cada luchador sale en la lista de movimientos de la pausa (en el móvil). Por dentro, el botón teclea el comando por ti en unos fotogramas: el combate lo recibe como tu entrada normal, así que vale igual online, en las repeticiones y en las pruebas de combo. En **Opciones → Botones** se puede volver a los 4 botones clásicos.
- **RAGE ART:** botón que solo aparece cuando tienes furia (equivale a 1+2+3+4).
- **Escudo BLOQUEO:** a la izquierda de los botones, abajo, donde llega el pulgar estirándolo hacia dentro. Mantenido sube la guardia; tocado justo antes del golpe hace una parada.
- **II:** pausa y lista de movimientos, bajo el reloj.
- Cada pulsación se ilumina y, en Android, vibra un poco.
- En **Opciones → Controles táctiles** se puede elegir cuándo mostrarlos (automático, siempre o nunca), el tamaño, la opacidad, el tipo de joystick (flotante o fijo), la vibración y los botones (6 con los ★ especiales, o 4).

### Opciones de sonido y accesibilidad

En **Opciones**: volumen de música, efectos y voces por separado, y en **ACCESIBILIDAD**:
- **Subtítulos:** las frases de presentación y de victoria con o sin texto.
- **Temblor de cámara:** normal, suave o sin temblor (los golpes fuertes sacuden y empujan la cámara; para quien se marea).
- **Destellos:** normales o suaves (el fogonazo de los golpes y el desenfoque radial de los Rage Art y los K.O.).
- Si conectas un mando, los controles táctiles se ocultan solos.

### Reglas básicas

- **Bloqueo:** hay dos formas, como en los juegos de lucha de ahora, y valen las dos a la vez:
  - **Mantener atrás** (como en Tekken o Street Fighter): bloquea los golpes altos y medios; *abajo-atrás* bloquea los bajos. Quedarse quieto también cubre los altos y los medios.
  - **El botón BLOQUEO** (como en Mortal Kombat o Soulcalibur): mientras lo mantienes, el luchador sube la guardia con los antebrazos delante de la cara y no se mueve. De pie cubre los altos y los medios; agachado (BLOQUEO + abajo), los bajos. Se puede atacar desde la guardia sin soltarlo. En el móvil es el **escudo** junto a los botones; con mando, el gatillo derecho.
- **Parada perfecta (¡PARADA!):** si pulsas BLOQUEO justo antes de que te llegue el golpe, en sus últimas 7 imágenes (unas décimas de segundo, como el parry perfecto de Street Fighter 6 o el *Just Guard* de Soulcalibur), lo paras en seco:
  - no recibes ni el retroceso del bloqueo;
  - el atacante sale despedido hacia atrás desequilibrado y queda vendido unas 20 imágenes, tiempo de sobra para castigarle con cualquier golpe rápido;
  - suena un «ting» metálico, sale un anillo de luz azul con un instante de pausa en la acción y aparece **¡PARADA!**.
  - Pulsar el botón como loco no sirve: después de cada pulsación hay casi medio segundo en el que otra no abre la ventana (sí sigue bloqueando normal mientras lo mantienes).
  - En una ráfaga se pueden parar los golpes seguidos.
  - La CPU también para golpes en las dificultades altas, y castiga cuando la paran a ella.
  - Las paradas salen en las estadísticas del combate (PARADAS) y hay dos logros: **¡PARADA!** y **MURO** (20 paradas).
- **Esquiva lateral:** toca *arriba* o *abajo*. **Dash:** pulsa *adelante* dos veces.
- **Paredes:** las vallas de la carrera (LA META 10K, a los dos lados), la valla de seguridad delante del escenario del FESTIVAL, los dos plátanos de LA PORTERÍA y las máquinas y los espejos de EL GIMNASIO DEL BARRIO son sólidos:
  - un golpe que empuja fuerte al rival contra ellos lo deja **pegado a la pared** (¡CONTRA LA PARED!): apoyado de espaldas, aturdido y sin poder cubrirse; acércate y sigue golpeando (**combo de pared**). Cada golpe lo vuelve a estampar, un poco menos de tiempo cada vez, y al cuarto se suelta;
  - un rival que vuela por los aires (lanzado, derribado o noqueado) **rebota** en ella hacia ti (¡REBOTE!), un poco más alto: el combo aéreo puede seguir;
  - una vez por combo, para que no haya combos infinitos;
  - la valla traquetea y el público se emociona, el árbol suelta corteza y una lluvia de hojas; el cuerpo entero (cabeza, pecho, rodillas, pies) se queda siempre a este lado: ya no atraviesa nada al caer;
  - en los escenarios abiertos (Distrito Neón, la Azotea y Dentro del PC: en este los bordes de la tarjeta son un precipicio, no una pared) no hay paredes al alcance.
- **El suelo se agrieta:** un derribo muy fuerte (los golpes más duros, o un K.O. fuerte) agrieta el suelo bajo el cuerpo, con cascotes que saltan y ruedan, una onda de polvo y un estruendo; la grieta se queda hasta el final del asalto. Cada escenario tiene su color: asfalto, terrazo, el suelo del festival y, dentro del PC, grietas que brillan en cian.
- **Cadena propia (1, 2, 3):** cada luchador tiene su cadena: jab, directo y un **3** en cuanto toque el directo, que acaba en un golpe suyo (la llegada a meta de Alejandro, la patada hacha de Aleix, el swing de kettlebell de Camilo, el pisotón de Rafa, el big boot de Zapponi, la patada hidráulica de Orión, el bolo de Dani y el detector de presencia de Noemí (una patada baja a la rodilla)). Ese último golpe da un paso más que suelto, para seguir al rival. Los botones de una cadena pulsados un poco antes de tiempo (durante la pausa del impacto) ya no se pierden: se guardan hasta que la cadena puede seguir.
- **Agarre:** 1+3 (o 2+4, que es distinto según el luchador). Para zafarte, pulsa 1 o 2 en el momento del agarre.
- **Lanzador:** abajo-adelante + 2. Si conecta, su recuperación se puede cancelar con el siguiente golpe: espera a que el rival caiga un poco y remata en el aire (por ejemplo 1, 2 y un barrido). El daño de los golpes en el aire se escala.
- **Recuperación (tech):** pulsa cualquier botón justo al tocar el suelo. Te levantas al instante rodando hacia atrás, invulnerable, y evitas los golpes al suelo.
- **Counter hit:** golpea al rival mientras está atacando.
- **Rage:** con poca vida entras en Rage (más daño). Con 1+2+3+4 lanzas el **Rage Art**, una secuencia cinemática.

### Estilos

| Luchador | Apodo | Estilo | Movimientos propios |
|---|---|---|---|
| Alejandro | El Runner | Encuentra cualquier momento para salir a correr, no perdona ni una: sus golpes son de corredor | f,f+4 patada a la carrera · 3+4 patada voladora · b+3 patada de vallista · f+1 llegada a meta (el pecho por delante, como en la línea de meta; acaba su cadena 1, 2, 3) · f+2 puñetazo Superman · b+4 patada giratoria · 1+2 combo tatuado |
| Aleix | El Gamer | Ningún juego se le resiste: cabezazos y barridos | 1+2 cabezazo · df+4 barrida deslizante · b+2 martillo · f+1 carga de hombro · b+3 patada hacha |
| Camilo | Dominadas Powa | Le encanta el gimnasio: sus golpes son ejercicios | 1+2 **dominada** (flexión y doble gancho subiendo, como a la barra: lanza) · f+2 press de banca (los dos puños desde el pecho: empujón enorme) · b+2 curl de bíceps (gancho corto con el codo pegado) · b+3 swing de kettlebell (las manos juntas suben desde entre las piernas: derriba; acaba su cadena 1, 2, 3) · f+3 rodillazo (lanza) · b+1 revés |
| Rafa | El Veterano | Peso pesado, golpes lentos y devastadores | 1+2 panzazo · f+2 mazazo · b+1 palmada en las orejas (lo deja aturdido) · b+4 pisotón (bajo) |
| Zapponi | El Toro | Fuerza bruta; su lariat y su hachazo tienen *power crush* (aguantan golpes altos y medios mientras cargan) | 1+2 lariat · f+2 / f+1+2 hachazo · 2+4 suplex · b+2 chop de lucha libre · f+3 big boot (derriba) |
| Dani | El Zorro Plateado | Boxeador veterano de la vieja escuela, rápido de manos; el puñetazo gacela sale agachado y esquiva los golpes altos | b+1 gancho al hígado · d+2 puñetazo gacela (lanza) · 1+2 guantazo · f+2 overhand · b+2 bolo punch |
| Orión | Los TAMPER son lo mío | Un androide de combate plateado (no es ningún amigo: una máquina, diseño propio): placas de metal sobre un cuerpo sintético oscuro, ojos rojos, franjas de neón cian y «RyC» en neón rosa en el pecho; voz robotizada. Fuerza bruta como Zapponi, rígido y exacto | 1+2 lariat · f+2 / f+1+2 hachazo · 2+4 suplex · b+2 palma hidráulica (empuje enorme) · f+3 patada lateral hidráulica |
| Noemí | La Cortadora de Áloe | Operadora de una central de alarmas (no es médica ni enfermera): desde la central lo ve todo, escucha, verifica y da el aviso. Chaqueta blanca y el casco con micrófono de la central; palmas certeras, empujones y una descarga que salta como una alarma | b+1 aviso de intrusión (palmada al pecho que lo aparta) · f+4 zona perimetral (patada frontal que lo aleja) · 1+2 **botón del pánico** (se frota las palmas y descarga las dos en el pecho, con chispazo eléctrico: lanza; también remata su Rage Art) · f+1 verificación (palmazo al mentón) · b+3 detector de presencia (patada baja a la rodilla) |

La lista completa de movimientos está en el menú de pausa, con las cadenas (1, 1, 2 · 1, 2, 4 · la propia, 1, 2, 3, marcada con ★). Al ganar, cada luchador suelta una de sus frases («Más sabe el zorro por viejo que por zorro», «¡Nadie para al Toro!»…).

### Frases de victoria

Al ganar un combate, cada luchador dice su frase con su propia voz (con subtítulo) mientras hace su gesto; la boca se mueve con lo que dice, y un botón no salta la pantalla de victoria hasta que ha terminado de hablar.

| Luchador | Frase | Gesto |
|---|---|---|
| Alejandro | «¿Eso era todo? Ni me he despeinado.» | Se alisa el pelo hacia el moño, se encoge de hombros con las palmas arriba y señala al perdedor |
| Aleix | «Te lo dije, no me puedes ganar.» | Machaca los botones de un mando invisible y levanta el puño como quien vence al jefe final |
| Camilo | «No molestes, estoy trabajando.» | Saca el móvil, aparta al perdedor con el dorso de la mano sin levantar la vista y sigue tecleando |
| Rafa | «¿Ya? Iba a empezar a calentar.» | Se encoge de hombros, niega con la cabeza y estira los hombros como si no hubiera calentado |
| Zapponi | «¡Espectacular, vale!» | Los dos pulgares arriba hacia el perdedor, marcando cada palabra |
| Dani | «Más sabe el zorro por viejo que por zorro.» | Se toca la sien con el dedo y acaba con los brazos en V, como al cruzar una meta |
| Orión | «Clave incorrecta.» | Le apunta con el índice y lo mueve de lado a lado, «no, no», con la cabeza ladeada; luego baja el brazo y escanea la calle con la cabeza |
| Noemí | «Te falta tomar áloe vera.» | Mano en la cadera, le riñe con el dedo y se lleva la mano al auricular: caso cerrado |

### Frases de presentación

Antes del primer asalto, la cámara enfoca a cada luchador mientras sale su nombre y dice una frase con su voz (con subtítulo y la boca moviéndose). Cada plano dura lo que tarda en decirla, y cualquier botón salta la presentación. Al empezar cada asalto («RONDA 1», «¡A LUCHAR!»), la cámara entra girando desde un plano más abierto, una vez por cada lado, y se queda en el encuadre del combate justo cuando empieza.

| Luchador | Frase |
|---|---|
| Alejandro | «Calienta bien, que esto va a ser rápido.» |
| Aleix | «No hay juego que se me resista.» |
| Camilo | «Tengo una reunión. Acabemos rápido.» |
| Rafa | «Tranquilo, que iré despacito.» |
| Zapponi | «¡Esto va a ser espectacular, vale!» |
| Dani | «Ponte los guantes, chaval.» |
| Orión | «Necesito la clave.» |
| Noemí | «Voy cargadita de áloe vera, cuidado conmigo.» |

Las frases se cambian en `tools/quotes_tts.py` (texto, voz y tono; `INTROS` las de presentación, que se generan con `--intro`) y en `js/fight/styles.js`: `say` y `introSay` son los subtítulos, y `sayLen` e `introLen` lo que dura cada una en fotogramas, que la herramienta imprime al generarlas.

### El combate se nota

- **Daño visible** (`js/fx/wear.js`): cada golpe deja marca donde cae y dura todo el combate. En la piel, un moratón rojo y morado (y un arañazo con algo de sangre en los más fuertes); en la ropa, un roce; en el metal de Orión, arañazos brillantes y una quemadura oscura. Además los luchadores sudan (la piel brilla más según avanza el combate y se cansan) y cada caída deja polvo en la ropa y la piel, más en la espalda y las piernas. Orión, con poca vida, echa chispas por las articulaciones de vez en cuando.
- **El escenario reacciona:** en el Distrito Neón la lluvia empapa a los luchadores poco a poco (ropa más oscura, piel y metal brillantes), cada pisada y cada caída salpica el asfalto mojado (con su sonido) y los golpes fuertes sueltan el agua de la ropa. Si un luchador sale despedido contra un escaparate, el cristal se agrieta en estrella (y se queda así), saltan esquirlas y el rótulo de encima parpadea. En Dentro del PC, las caídas sobre la placa de la gráfica sacan chispas y suenan a metal.

### Puñetality

El remate final después de ganar un combate, al estilo de los «fatality»: al terminar el último asalto, mientras el ganador celebra, aparece abajo a la derecha el botón **PUÑETALITY**: un botón rojo de recreativa con relieve (se hunde al pulsarlo), ondas que salen de él, una diana, «¡REMATA A …!» con el nombre del rival, cómo hacerlo («TOCA AQUÍ» en el móvil, o la tecla de arriba de ese jugador + un golpe) y una barra que se va vaciando. Si el rival caído se ve en el plano, encima de él aparece una diana roja latiendo «¡REMÁTALO!», que también se puede tocar. **Si pierdes contra la CPU**, en cuanto el ganador dice su frase de victoria te remata él con su propio puñetality (si tiene uno); el logro de PUÑETALITY solo cuenta los que haces tú. Se pueden desactivar en **Opciones → Puñetality** (vienen activados; también quita los de la CPU): sin ellos no sale el botón ni se pueden hacer (online, la opción solo quita el botón en tu móvil). Si se pulsa antes de que se acabe la pantalla de victoria, el ganador remata al perdedor con su movimiento propio. Con teclado o mando también vale **arriba + cualquier golpe**. Solo lo puede hacer una persona (la CPU no remata) y solo los luchadores que tienen el suyo; los demás se irán añadiendo uno a uno.

| Luchador | Remate |
|---|---|
| Camilo | Se cruje el cuello, saca de detrás de la espalda dos **mancuernas hexagonales de 20 kg** (goma negra, empuñadura moleteada), hace un par de curls diciendo «Hoy toca día de brazo», tumba al rival de rodillas con un **gancho con la mancuerna** (le salta sangre y un diente), las levanta las dos por encima de la cabeza y se las deja caer encima: le **aplasta la cabeza**, con chorros de sangre a cada latido. Las suelta, se sacude las manos y saca el móvil: a seguir trabajando. |
| Zapponi | Ciclista. Silba y su **bici** llega rodando sola, pasa rozando al rival y se para junto a él: cuadro negro con detalles rojos, «EL TORO» en el tubo, ruedas de perfil alto, bidón y manillar de **cuernos de toro** con cinta roja. Saca un **casco** de detrás de la espalda (negro con franjas rojas, rejillas y dos cuernecillos), se abrocha la correa (clic), le da dos golpecitos y señala al rival. Se sube de un salto dando media vuelta, se aleja, gira derrapando entre polvo, toca el timbre y **esprinta** de pie hacia él a unos 40 km/h: lo atraviesa a cámara lenta y el rival **se parte en dos de arriba abajo**; las mitades se apartan para dejarle pasar y caen cada una hacia un lado con el corte mirando al cielo (el cráneo y el cerebro, la columna con sus vértebras, la tráquea, el corazón, los pulmones, el hígado, las tripas) entre chorros de sangre. Zapponi acaba salpicado, igual que la bici y el casco; derrapa hasta pararse, pone el pie en el suelo, mira atrás: «¡Eso sí que ha sido espectacular, vale!», y levanta el pulgar. |
| Rafa | Peso pesado. Se suelta los hombros, se da **dos palmadas en la barriga** y pega un **pisotón** que agrieta el suelo desde su pie hasta el rival; detrás de él el suelo se hunde y se abre un **foso con pinchos de hierro oxidado** (cascotes que caen, polvo que sube). El rival mira atrás, aterrado. Rafa carga con todo su peso y le da un **barrigazo** a cámara lenta que lo lanza volando hacia atrás hasta caer de espaldas sobre los pinchos: le **atraviesan** el pecho, la barriga, el hombro, un muslo y una pierna. La sangre le empapa la ropa desde las heridas, baja por los pinchos y gotea al fondo del foso; tose sangre y da un par de espasmos. Rafa se acerca al borde, mira abajo: «Te dije que iría despacito», y se da una palmada en la barriga. |
| Alejandro | Corredor. Se estira el cuádriceps, pone en marcha el reloj y sale a correr **alrededor del rival en círculos**, cada vez más cerca y más rápido, hasta que es un borrón con estelas de sí mismo y levanta un **tornado** de polvo, papeles y hojas. El viento le abre cortes por todo el cuerpo al rival, el tornado se vuelve rojo y se lo lleva a trozos hasta **evaporarlo**: solo quedan sus zapatillas humeando en un charco con la marca de la pista alrededor. Alejandro derrapa, mira el reloj: «Récord personal», y se peina hacia el moño. |
| Dani | Tenis, su deporte. Saca una **raqueta** de detrás de la espalda (marco de grafito con franjas azules, cordaje con una «Z» de El Zorro, empuñadura blanca) y una **pelota** del bolsillo, se pone de lado en la línea, bota la pelota dos veces, la lanza al aire, se arquea y le pega un **saque plano** al rival a cámara lenta: la pelota se le hunde en el pecho, se **hincha y revienta** en una nube de sangre; la cabeza, los brazos y los muslos salen volando y las espinillas se quedan de pie con las zapatillas antes de caer. Hace girar la raqueta, se la apoya en el hombro: «Juego, set y partido». |
| Orión | Escanea al rival con un abanico de luz roja que sale de sus ojos y le baja por el cuerpo, le señala: «Acceso denegado. Borrando usuario», abre las piernas y **carga los ojos** (chispas de luz que se le meten dentro, el brillo creciendo con un zumbido). Dispara: dos **rayos** al rojo blanco le dan en el pecho a cámara lenta y los pasea hasta la cara, baja a la barriga y vuelve al pecho. El rival se arquea temblando; la piel y la ropa se ponen al rojo donde están los rayos, la **quemadura** se extiende desde ahí (negra, agrietada con brasas, con una línea de fuego en el borde) entre chispas y humo, el pelo se prende de golpe y **arde entero**. Los rayos se apagan: el rival se retuerce en llamas, cae de rodillas carbonizado y se **deshace en ceniza** de la cabeza a los pies, con el borde incandescente, hasta quedar un montón de ceniza con brasas humeando. Orión le mueve el dedo: no, no. |
| Aleix | El gamer. Se cruje los nudillos, saca un **mando** de detrás de la espalda y juega un poco mirando al rival. Lo levanta por encima de la cabeza y el mando **crece hasta ser gigante** (2,75 m) entre chispas de los colores de los botones, con una musiquilla de «power-up». Dice «Fin de la partida» y **lo estampa encima del rival**, que queda **aplastado como una tortita**: la sangre sale a chorro por todos los bordes del mando y se encharca alrededor. Con un mando invisible lo hace **vibrar** tres veces; sus botones gigantes se encienden con sus pulgares y a cada vibración sale más sangre. Al final el mando se **deshace en píxeles** y solo queda la mancha. El mando tiene la forma y los colores del que usa, pero no lleva logo |
| Noemí | Saca de detrás de la espalda una espada de **áloe vera** (una hoja carnosa con motas claras y dientes en los bordes, mango vendado con gasa y una cruz verde de farmacia que brilla en el pomo), la saluda delante de la cara, le dice «Esto va a escocer un poquito» y de un tajo horizontal lo **parte por la cintura**. La parte de arriba resbala por el corte y cae; las piernas aguantan un momento soltando chorros de sangre al ritmo del corazón y se doblan. Ella sacude la sangre de la hoja y la baja. |

**Si el rematado es Orión**, como es un robot no sangra: todo lo que sería sangre (gotas, niebla, charcos, el interior del corte, las manchas en el ganador y en sus armas, las gotas en la cámara) sale como **aceite negro** con brillo ámbar, y el corte suelta descargas eléctricas y chispas durante un rato (`js/fx/oil.js`). La bici de Zapponi conserva su rojo.

Cómo está hecho:
- **Es una entrada más del combate:** el botón de la pantalla pulsa «arriba + 1» por el jugador, así que va en la grabación, se repite igual en las repeticiones y online lo ven igual los dos móviles (lo comprueba `tools/netsim.mjs --only fatal`, con rebobinados y copia por red a mitad del corte). La fase `fatal` de `js/fight/match.js` coloca a los dos y reproduce el movimiento; los fotogramas y la animación de cada uno están en `fatal` de `js/fight/styles.js`.
- **Todo lo que se ve y se oye** está en `js/fight/fatality.js`, que lo sigue fotograma a fotograma del combate: los planos de cámara (corte a negro, el desenvainado, primer plano de la cara con la espada, contraplano por encima del hombro, cámara lenta en el tajo, la caída, la grúa final con el título), los sonidos, el subtítulo, el título «PUÑETALITY» chorreando sangre con la voz del locutor y la sangre que salpica la bata de Noemí.
- **El cuerpo partido** (`js/fx/splitbody.js`): cada prenda que cruza la cintura se dibuja dos veces con el mismo esqueleto, una por debajo del corte y otra por encima; los brazos y la cabeza siempre van con la mitad de arriba, aunque las manos cuelguen más abajo. Al mirar dentro de una mitad se pinta la sección: piel, grasa, músculo, intestinos delante y la columna detrás, y la sangre que va subiendo. Después del corte, cada mitad es un muñeco de física propio: la de arriba se apoya en el corte de la de abajo, resbala por su pendiente y cae.
- **La sangre** (`js/fx/blood.js`): gotas con brillo húmedo y estela de movimiento, niebla roja en nubes deshilachadas (cada una con su forma, más densa y oscura en el centro), manchas en el suelo que se extienden y charcos que crecen (sin que el cielo los vuelva lilas al sol), y gotas en la «lente» de la cámara. Las líneas de los cortes tienen siempre un par de píxeles de ancho, con gotas brotando, para que no se rompan en trazos a distancia.
- **La cabeza aplastada** (`js/fx/headcrush.js`): el hueso de la cabeza se aplasta hasta donde lo empujan las mancuernas (medido fotograma a fotograma contra la altura de su cabeza), la cabeza se empapa de sangre y la sangre baja en regueros por el cuello y la camiseta. Las manos de Camilo siguen la altura de cada rival (los siete miden distinto de rodillas) para que el gancho y el golpe caigan siempre en su sitio.
- **El tornado** (`js/fx/tornado.js`): tres embudos de viento con ruido que gira y sube, partículas de polvo y de sangre arrastradas en espiral, escombros que dan vueltas, la marca de la pista en el suelo y las estelas del corredor (copias de su cuerpo que se desvanecen detrás de él en el círculo). La carrera en círculo es parte de la simulación (`fatal.orbit` en `js/fight/styles.js`: radio y velocidad por fotograma), así que online la ven igual los dos móviles. **El rival que se evapora** (`js/fx/evaporate.js`): cortes que se abren y empapan la ropa, y luego desaparece a trozos, primero las manos y los pies y al final el pecho, con los bordes en carne viva.
- **El cuerpo que revienta** (`js/fx/gibs.js`): el pecho se hincha (los huesos del tronco crecen y lo que cuelga de ellos conserva su tamaño), y al reventar el tronco desaparece en sangre y trozos; la cabeza, los brazos, los muslos y las espinillas son copias de su propio cuerpo que se quedan solo con sus triángulos y vuelan como piezas sueltas (gravedad, rebotes, giro, quedan tumbadas); por dentro se ven en carne viva y la piel se empapa alrededor del desgarro.
- **El foso** (`js/fx/spikepit.js`): es un agujero de verdad en el suelo del escenario. Las piezas del suelo que quedan encima (se buscan lanzando rayos hacia abajo) se dibujan con una copia de su material que no pinta nada dentro del contorno del foso, también para el desenfoque de profundidad, y el contorno se abre desde el centro. Debajo: paredes de piedra cada vez más oscuras, tierra con huesos, el borde roto de la losa, un campo de pinchos y unos cuantos colocados justo donde cae el cuerpo para que le salgan por el pecho y la barriga (medido con `tools/fatalpose.mjs rafa camilo` y `LOSER=1`). La sangre baja por esos pinchos desde la punta, la ropa se empapa alrededor de cada herida y por los costados, y las gotas que caen sobre el foso llegan hasta el fondo. El empujón y el vuelo son parte de la simulación (`fatal.move` y `fatal.fling` en `js/fight/styles.js`), así que online los ven igual los dos móviles.
- **La bici y el casco** (`js/fx/bicycle.js`) están hechos por código: tubos, ruedas con radios, platos, bielas y pedales que giran (las bielas siguen sus pies; la rueda trasera se bloquea en los derrapes), cadena, sillín y bidón; el casco se ajusta a su cabeza medida en el modelo. Montado, la bici cuelga de su personaje y se inclina con él en las curvas, se balancea en el esprint y se apoya en el pie que pone en el suelo. El recorrido es parte de la simulación (`fatal.ride`: una curva suave por puntos con su rumbo, y `fatal.grip`: las manos en el sillín y en los cuernos), así que online lo ven igual los dos móviles. **El cuerpo partido de arriba abajo** (`js/fx/halves.js`): dos copias del cuerpo sobre el mismo esqueleto, cada una recortada por el plano de su línea media y colgada de un grupo propio que la hace volcar sobre el borde de su pie; al mirar dentro de una mitad se pinta la sección de perfil (piel y grasa en el borde, cráneo, cerebro, cerebelo, fosas nasales, lengua y dientes, vértebras con sus discos y la médula, tráquea, corazón, aorta, pulmones, hígado, intestinos, vejiga y pubis) con la sangre que va brotando.
- **Los rayos y el fuego de Orión** (`js/fx/eyebeam.js`, `js/fx/burn.js`): los rayos son cintas encaradas a la cámara con un núcleo blanco y un halo rojo que ondula a lo largo, destellos con estrellas en los ojos y en el impacto, una luz que se mueve con ellos y el abanico del escaneo. El cuerpo del rival se quema con copias de sus materiales: el punto al rojo que sigue a los rayos, la quemadura que avanza desde el primer impacto con borde de fuego, el carbón con grietas de brasas que titilan, y al final se desmorona de arriba abajo (también su sombra). Las llamas, el humo, las brasas y las chispas son partículas en la tarjeta gráfica; las llamas salen de cada parte del cuerpo a la que ha llegado la quemadura. Todo lo que tiene que compilar sus sombreadores se crea en el negro del principio, para que no haya tirones.
- **La raqueta y la pelota** (`js/fx/tennis.js`) están hechas por código; la pelota se lanza calculando su vuelo para que llegue justo al cordaje en el fotograma del golpe (medido con `tools/serveprobe.mjs`).
- **Las mancuernas** (`js/fx/dumbbells.js`) están hechas por código: cabezas hexagonales de goma con bisel, collarines de acero, empuñadura moleteada, placas con «20 KG»; al soltarlas caen, rebotan y se quedan planas sobre un lado del hexágono. Se manchan de sangre al golpear.
- **El mando de Aleix** (`js/fx/gamepad.js`) está hecho por código a su tamaño real (15 cm) y se escala:
  - el cuerpo es el contorno de un mando extruido y subdividido, con la cara abombada y las empuñaduras;
  - lleva sticks con la goma marcada, una cruceta metálica y los cuatro botones A, B, X e Y con su letra y luz propia;
  - el botón central es un aro iluminado, sin logo; también tiene los botones pequeños, los gatillos y el puerto.
  - Su recorrido (`js/fight/padpath.js`) lo comparten la simulación (las manos de Aleix agarran el mando: `fatal.grip`) y el dibujo, así que la mano y el mando nunca se separan y online los dos móviles ven lo mismo.
  - El rival aplastado es su propio cuerpo escalado contra el suelo y teñido de sangre (`Pancake`).
  - La desintegración final es una rejilla de vóxeles en el mundo: las celdas desaparecen de arriba abajo con el borde encendido y saltan cubitos de colores.
- **La espada** (`js/fx/aloesword.js`) está hecha por código. Dónde va en el puño lo calcula `tools/swordgrip.mjs` para que los dedos rodeen el mango sin atravesarlo; el recorrido del tajo se midió con `tools/fatalprobe.mjs` (altura y distancia de la hoja a la columna del rival en cada fotograma).
- Las voces se generan con `tools/quotes_tts.py --fatal` (la frase de cada uno) y `--announcer` (el «¡Puñetality!»).
- **Pantalla de carga (0.91, más rápida en 0.92):** en cuanto tocas el botón (o la CPU remata) sale una tarjeta «PUÑETALITY · PREPARANDO EL REMATE…» a pantalla completa, con el título latiendo, un aro que gira y una barra que avanza de verdad. Antes de la 0.92 tardaba varios segundos en salir, porque el primer fotograma del remate se dibujaba antes que ella y en él se preparaban todos los shaders de golpe. Ahora:
  - la tarjeta aparece con el propio toque (unas centésimas), es opaca y, mientras está, el juego no dibuja nada detrás: todo el tiempo va a preparar el remate;
  - la tarjeta gráfica prepara por tandas todo lo que el remate va a necesitar (barra hasta el 90 %), con un fotograma entre tanda y tanda para que la barra se mueva;
  - después dibuja un único fotograma con todo a la vista, oculto tras la tarjeta, para subir texturas y geometría (barra al 100 %);
  - entonces se quita la tarjeta y el remate empieza, fluido desde su primer fotograma. Mientras tanto la simulación espera sin avanzar.
  - Los shaders se preparan para el mismo destino que el dibujo real (la imagen intermedia del posprocesado, en color lineal). three.js distingue los shaders por el color de salida, y hasta la 0.91 se preparaban los de la pantalla, que nunca se usaban; los de verdad se hacían después, en los primeros fotogramas. Lo mismo pasaba en la carga de cada combate: ahora compila solo los que se usan (unos 36 menos en un combate de prueba), así que también carga antes.
  - Las animaciones de la tarjeta siguen moviéndose aunque el móvil esté ocupado. Online no espera (el otro móvil sigue adelante) y se queda como antes.
- **Sin tirones (0.90):** el torbellino de Alejandro se paraba en seco un instante a los dos segundos, al levantarse el viento. Cada efecto nuevo que aparece por primera vez obliga a la tarjeta gráfica a preparar su shader en ese momento, y el viento, sus estelas y los restos que arrastra eran 16 a la vez.
  - Ahora, durante el fundido a negro con que empieza cada Puñetality, se dibuja todo lo que el remate va a enseñar después: lo que aún está oculto, lo que queda fuera del plano y todo lo que llevan encima los dos luchadores (relojes, gafas). Así los shaders quedan listos antes de verse nada.
  - También se preparan por adelantado los trozos de hueso y sesos del primer corte (Camilo, Noemí, Aleix) y los anillos del saque de Dani, que se creaban justo en el golpe.
  - `tools/fatalprof.mjs <luchador>` lo mide fotograma a fotograma: los shaders que se crean después del negro (cada uno, un tirón) y de qué objeto son. `EXTRA='&fatalwarm=0'` lo mide sin la preparación. Antes había 16 en el de Alejandro, 2 en el de Camilo, 5 en el de Dani y 3 en el de Aleix; ahora no se crea ninguno a la vista en ninguno de los ocho (los de Orión se preparan en el último fotograma del negro).

### Aleix

Aleix ocupa desde la versión 0.80 el sitio de Arnau (sus ficheros están en `_sin_usar/`): mismo estilo de gamer y mismos golpes, con su apodo («El Gamer») y sus frases. Está hecho con las 12 fotos de esta carpeta (hombre de 43 años, 1,72 m), comparando siempre con la frontal (`aleix_10`) y la de tres cuartos (`aleix_04`):

- **Cara:** la forma sale de ajustar la cabeza a los puntos de la cara de la foto frontal, y luego se retoca hasta que sus proporciones medidas con MediaPipe (ancho de boca, labios, barbilla, ojos, nariz) quedan a pocos puntos de las de la foto. La barbilla se suaviza tras el ajuste (`smooth_chin`), que dejaba un pliegue en el centro que se veía como una raya de luz bajo la barba. Ojos azul grisáceo (`fighter_eye`, a partir del iris azul de MakeHuman), párpados algo caídos, orejas pegadas a la cabeza y un amago de sonrisa.
- **Gafas:** al aire por abajo (estilo `nylor` en `js/fx/accessories.js`): una barra fina de metal azul oscuro por encima de cada lente y bajando por los lados, y abajo solo se ve el canto pulido de la lente. Lentes anchas y poco altas, algo separadas, con un reflejo suave.
- **Pelo:** castaño muy oscuro, con raya a su izquierda. Por arriba va peinado hacia su derecha con volumen, con un flequillo que cae sobre ese lado de la frente; los lados y la nuca son cortos y van hacia atrás, por encima de las orejas (peinado `sidepart` de `hairgen.py`).
- **Cejas y barba:** las cejas se pintan como pelos sueltos a lo largo de la ceja (`brow_strokes`), no como una mancha. La barba es la de la foto con su propio color (`beard_photo_chroma`; antes la corrección de la piel la volvía rosa), con el bigote y la perilla más oscuros (`goatee_dark`) y pelo corto en 3D por encima.
- **Ropa y voz:** polo de piqué azul marino con el cuello a rayas, escudo blanco y tres botones; vaqueros oscuros y zapatillas negras. Trajes: polo azul, polo negro y oro de campeón. Su voz es la de los demás chicos. El locutor dice su nombre a la catalana, «¡Gana Aléish!».

### Patadas (0.81)

Las patadas se revisaron midiendo, fotograma a fotograma, el ángulo de la rodilla, la inclinación del tronco y la velocidad del pie (`tools/kickprobe.mjs <luchador> <golpe>`):
- **Carga y latigazo:** la frontal, la baja, la zona perimetral de Noemí (su patada frontal) y la patada en carrera de Camilo tienen una carga clara: la rodilla sube con el pie recogido y la pierna sale de golpe desde ahí. Antes la pierna se iba estirando poco a poco desde el suelo y parecía que levantaba la rodilla en vez de patear. El pie va ahora entre 9 y 14 m/s al golpear, frente a los 6-8 de antes.
- **El golpe, más rápido que la recogida:** en varias patadas la pierna volvía más deprisa de lo que salía (la alta iba a 13,8 m/s y volvía a 14,8). Ahora la recogida es más lenta y la rodilla se recoge antes de apoyar el pie.
- **Patada giratoria de Alejandro:** se inclina menos hacia atrás (53° en vez de 60°) y mantiene la cabeza más alta: antes parecía que se caía.
- **Estela de barrido:** cada patada deja durante sus últimos fotogramas un abanico de aire cortado desde la espinilla hasta la punta del pie (`SweepTrail` en `js/fx/fx.js`); es más intensa cuanto más fuerte es la patada. Las patadas fuertes levantan además un poco de polvo bajo el pie de apoyo al girar.
- **Equilibrio intacto:** las posiciones en el momento del impacto no cambian. El alcance de todos los golpes se midió antes y después (`rangeall.mjs`, cada 2 cm): solo varía en 2 cm en tres casos. Los combos de las pruebas de entrenamiento siguen saliendo (`trainingtest.mjs`).
- `fightlab.html?…&fx=1` dibuja las tiras de fotogramas con los efectos del juego (chispas, estelas).

### Golpes (0.82)

Se revisaron todos los golpes de todos los luchadores: tiras de fotogramas de cada uno, más la auditoría de animación completa (`animaudit.mjs`) y una medición de cada golpe (`tools/strikeprobe.mjs`). La medición da, para cada golpe, la velocidad del puño o del pie al ir y al volver, la extensión del brazo o la pierna al impactar y el giro de hombros o cadera.
- **Sin tirones:** muchos golpes especiales salían de una carga que acababa parada en seco y arrancaban de golpe. En un solo fotograma la muñeca o el antebrazo saltaban 20-38 cm. Ahora la carga fluye hacia el golpe:
  - el puñetazo con carrera (f,f+2), el directo al cuerpo (df+1) y el Rage Art;
  - la plancha y el martillo de Aleix;
  - el revés de Camilo;
  - el panzazo y el mazazo de Rafa;
  - el lariat y el hachazo de Zapponi y Orión;
  - el gancho al hígado y el guantazo de Dani;
  - el aviso de intrusión de Noemí (entonces se llamaba triaje).

  La suma de tirones bruscos de todos los golpes ha bajado de 2.579 a 1.140.
- **Puñetazo con carrera:** el cuerpo entra primero, bajo y con el puño cargado en la barbilla, y el golpe sale al apoyar el pie delantero (antes todo el cuerpo saltaba hacia delante a la vez).
- **Panzazo de Rafa:** ahora es un empujón de sumo: los brazos atrás, la cadera hundida y la barriga lanzada hacia delante, con el tronco a 20°. Antes se tumbaba 43° hacia atrás con las manos en alto, como si se cayera. El punto de impacto es el mismo.
- **Dani:** el puño de atrás va a la barbilla y ya no le tapa los ojos cuando gira la cabeza en los golpes.
- **Barrido:** al levantarse no se dobla tanto sobre la pierna delantera.
- **Patada en carrera de Camilo:** la carga de la rodilla con la cadera algo hacia atrás, para no forzarla.
- **Estela de los golpes fuertes:** como las patadas, los puñetazos fuertes dejan un abanico de aire cortado desde el antebrazo hasta los nudillos solo en los últimos fotogramas. Antes era una banda gris plana que seguía a la muñeca.
- El equilibrio no cambia: los combos de las pruebas de entrenamiento salen todos, y el alcance de los golpes se midió antes y después. Solo varía entre 2 y 4 cm en unos pocos casos (el puñetazo con carrera, el directo al cuerpo y el empujón de Noemí). El cabezazo de Aleix y el puñetazo gacela de Dani conservan su ritmo original: suavizarlos les quitaba 8 y 4 cm de alcance.

### Novedades 0.84

- **Golpes nuevos:** dos por luchador (ver [Estilos](#estilos)) y su **cadena propia 1, 2, 3**. Cada uno se comprobó igual que los de la 0.82:
  - la velocidad (`strikeprobe.mjs`): todos salen más rápido de lo que vuelven, y en los de giro el cuerpo gira detrás (overhand 85°, bolo 90°, chop 98°);
  - las patadas, con la pierna estirada a 160-175° al impactar;
  - la auditoría de animación: sin extremidades dentro del cuerpo, sin pasar los límites de la cadera, sin tirones de muñeca al cargar;
  - el alcance real (`rangeall.mjs`);
  - y que la cadena entra como combo en las pruebas de entrenamiento (prueba nueva **CADENA PROPIA** en cada luchador).
  - Dos zonas de golpe nuevas para los golpes con el cuerpo: el **hombro** (la carga de Aleix) y el **pecho** (la llegada a meta, ahora de Alejandro). En esos golpes los cuerpos llegan a tocarse.
- **Móvil con 6 botones:** 1 2 ★ PUÑO / 3 4 ★ PATADA. Los ★ lanzan los especiales sin comandos, eligiendo con el joystick (ver [Controles táctiles](#controles-táctiles)).
- **Paredes y suelo** que reaccionan (ver [Reglas básicas](#reglas-básicas)): pegado a la pared y combo de pared, rebote, grietas en el suelo. Las vallas de la carrera se alejan un poco del centro (el combate cabe entre ellas), el FESTIVAL tiene una valla de seguridad nueva delante del escenario y en LA PORTERÍA se puede llegar a los dos árboles.
- **Más reacciones:**
  - un golpe fuerte a la cabeza la echa atrás y le hace dar un paso atrás sacudiendo la cabeza;
  - uno fuerte al cuerpo lo dobla, con una rodilla cediendo;
  - con poca vida respira agitado y se le nota cansado en la guardia;
  - entre asaltos, si el ganador ha quedado tocado, se apoya con las manos en las rodillas para recuperar el aliento.
- **Cámara de golpe crítico:** si un contraataque o el golpe que gana el combate deja K.O., la cámara se pone de lado junto al impacto, a cámara lenta, con un destello y un golpe sordo, antes del plano general del K.O.
- **La CPU aprende:** en los niveles 2 a 5 se fija en los golpes que repites. Si abusas de uno, cada vez lo ve venir antes, lo bloquea más (también los bajos), intenta pararlo y castiga más cuando lo bloquea. Lo mismo con los agarres: cuantos más le hagas, más se zafa. Medido con `diffbench.mjs`, la dificultad general apenas cambia (un jugador medio gana 60 % contra el nivel 3 y 46 % contra el 4); solo se nota si repites siempre lo mismo.
- **Rendimiento en móviles:** el pelo y la barba se dibujan con menos mechones cuanto más lejos está la cámara (de 1,3 a 3,6 m), más aún en calidad baja (35 %) y media (50 %); de cerca no cambia nada.
- **Descargas más ligeras:** el relieve y los brillos de las caras pasan a WebP (5,8 → 4,5 MB entre todos) y el atlas del público de 1,7 MB a 0,3 MB.
- **Texturas comprimidas para la gráfica (KTX2):** las texturas de los luchadores van en KTX2 (Basis Universal, ETC1S). Una imagen JPEG o WebP se descomprime entera en la memoria de la gráfica. Una KTX2 se queda comprimida (el navegador la pasa al formato que tenga la gráfica: ASTC o ETC en los móviles, BC en los ordenadores).
  - Con dos luchadores en combate, sus texturas pasan de **341 MB a 102 MB** de memoria gráfica. Es lo que más ayuda contra los avisos de «no hay WebGL» o «recuperando gráficos» en móviles con poca memoria.
  - En el móvil, el límite de tamaño de textura ya no reduce la imagen: se descartan los niveles más grandes de la textura comprimida, y una textura comprimida al doble del límite ocupa menos que antes la del límite.
  - Las descargas apenas cambian: 9,9 MB de imágenes pasan a 14,5 MB de KTX2 entre los ocho luchadores, y en cada dispositivo se descarga solo uno de los dos formatos.
  - La calidad se midió textura a textura: la cara del luchador a 41,7 dB de la original (a la vista, igual en los primeros planos), el pelo a 43 dB, el relieve de la piel con un grado de error.
  - El relieve de la cara se queda en WebP: en ETC1S sus detalles más finos (párpados, labios) se torcían hasta 17°, y se notaba en los primeros planos.
  - Si la gráfica no admite ningún formato comprimido, o una KTX2 no llega, se usa la imagen de siempre. `?ktx2=0` desactiva las KTX2, para comparar.
- **KTX2 también en los escenarios (0.89):** las fotos de La Portería, la Azotea, La Meta 10K y el Festival (suelos, piedra, fachadas de foto, lonas, el atlas del público) van en KTX2, y el primer escenario espera a que el juego sepa cuáles hay. Además, dos arreglos que ahorran más que la compresión:
  - cada material pedía su foto aunque ya estuviera cargada (el brillo y la oclusión son el mismo fichero, y el mismo material hecho dos veces la cargaba dos veces): ahora cada foto se carga una vez;
  - en La Meta 10K cada edificio dibujaba su propia fachada (color y brillo, 512 × 1024): unas 120 texturas. Ahora los edificios con los mismos colores, plantas y bajos comparten la suya (cada uno con su repetición), y el brillo va a la mitad de tamaño. Los edificios siguen en el mismo sitio y con las mismas medidas; solo se repite la fachada entre los que tienen los mismos colores y plantas.
  - Memoria gráfica de las texturas de cada escenario (`tools/stagektx2test.mjs`):

    | Escenario | Antes | Ahora |
    |---|---|---|
    | La Portería | ~316 MB | 107 MB |
    | La Azotea | ~339 MB | 74 MB |
    | La Meta 10K | ~483 MB | 140 MB |
    | El Festival | 79 MB | 25 MB |

  - Las descargas no crecen: 7,1 MB de fotos en WebP frente a 6,8 MB en KTX2 (cada dispositivo baja solo uno de los dos).
  - Las fotos que no medían potencias de dos se redimensionan a la más cercana al comprimirlas (una textura comprimida necesita medidas múltiplos de 4 en todos sus niveles). Comparadas con las capturas anteriores, La Portería y el Festival se ven igual.
  - Los escenarios dibujados por código (Distrito Neón, Dentro del PC, el gimnasio) no tienen fotos que comprimir.

### Puñetazo Superman (0.85)

El Superman de Alejandro (f+2) se rehízo. Antes, al echar la pierna de atrás, la rodilla apuntaba hacia atrás y el talón subía hacia el glúteo, como la pata de un pájaro. Ahora es como el de verdad:
- un amago de rodilla por delante;
- la pierna sale hacia atrás casi estirada, con la rodilla mirando al suelo y la punta del pie estirada, en tijera con el brazo;
- el cuerpo vuela tumbado sobre la línea del golpe y aterriza sobre el pie adelantado justo al conectar;
- después la pierna baja por detrás y vuelve la guardia.

Sin articulaciones forzadas ni tirones (auditoría). El puño sale más rápido (15 m/s, antes 11) y el alcance es el mismo.

### Revisión de las caras (0.81)

Todas las caras se compararon con sus fotos de referencia. Cada render de frente se alineó por los ojos con la foto y se midieron sus proporciones con MediaPipe. Solo cambian las texturas de la cara, las gafas y el iris. El pelo, la ropa y la forma de la cabeza que ya estaban aprobados se quedan como estaban; la única excepción es la cara de Zapponi, algo más llena.

- **Ojos de todos:** el iris marrón compartido (`assets/shared/eye_brown`, `shared_eye` en `buildchar.py`) salía ámbar claro en el juego. Ahora es marrón oscuro, que es como los tienen todos (Aleix lleva su propio iris azul).
- **Cejas:** se pintan pelo a pelo (`brow_strokes`) y más oscuras en todos. Antes eran una sombra clara que las gafas casi tapaban.
- **Alejandro:**
  - Gafas al aire por abajo, con una barra negra fina, como en su foto. Antes llevaba una montura cerrada.
  - La perilla y el bigote canosos bien marcados (`beard_salt` concentrado en el centro con `beard_salt_core`, y `goatee_dark`), con barba más corta en las mejillas.
- **Dani:** su foto es un selfie oscuro y blando. Ahora se enfoca antes de proyectarla (`photo_sharpen`) y se le quita menos sombreado (`delight`), así que los párpados, las arrugas y la mirada se leen mejor.
- **Zapponi:**
  - Gafas de pasta negra anchas, como las suyas.
  - Bigote y perilla negros y nítidos.
  - La cara algo más llena: el ajuste a una foto sonriendo la dejaba un 8 % estrecha.
- **Rafa:**
  - Gafas negras menos gruesas y algo más bajas, para que dejen ver las cejas.
  - La barba corta canosa de sus fotos recientes, más blanca en la barbilla.
- **Camilo:** el flash de su foto dejaba manchas pálidas en las mejillas y la frente, y bandas oscuras en los pliegues de la sonrisa, que parecían maquillaje. `flatten` las aplana y deja intacto el detalle fino.
- **Noemí:** cejas algo más definidas, en su castaño.
- Cada luchador puede llevar su propia montura: `lw`, `lh`, `half` y `rim` en `glasses` (`people.py` y `js/fx/accessories.js`).

### Orión, el androide

Orión no sale de una foto: lo genera `tools/pipeline/robotgen.py` sobre la misma base de MakeHuman que los demás (mismo esqueleto y mismos pesos, así que le valen todos los sistemas del juego, los golpes, los agarres y los puñetalitys que cortan, revientan o empalan). Encima lleva un traje sintético oscuro con trama hexagonal y placas plateadas recortadas con contorno suave (pecho, espalda, abdominales en cuatro piezas, cadera, hombreras, brazos, guantes, muslos, rodilleras, espinilleras, botas blindadas y casquete), cada una con su canto de grosor, juntas de panel y remaches; la cara es de cromo, con cuencas oscuras, ojos rojos que brillan, rejilla en la boca, rejillas en las mejillas y módulos de audio en las orejas. Franjas de neón cian en las placas y el emblema «RyC» en neón rosa con marco cian en el pecho. No parpadea ni pone caras, y apenas mueve la boca al hablar. Su voz (frases y gritos) es robótica: modulación en anillo, un eco metálico muy corto y la banda estrecha de un altavoz (`tools/quotes_tts.py` y `robotFx` en `js/audio/audio.js`). Trajes: original, pavonado negro y oro de campeón.

## Tecnología

- **Render:** PBR de Three.js con cadena HDR: MSAA, GTAO, bloom, profundidad de campo en las cinemáticas y un pase final con tonemapping AgX, grading CDL por escenario, viñeta y grano.
  - **Profundidad de campo** (presentación, K.O. y victoria, en calidad alta y ultra; `CineDOF` en `js/engine/post.js`): el fondo se desenfoca como con un teleobjetivo y el enfoque sigue al personaje. El pase de profundidad respeta el recorte de las tarjetas de pelo (antes el pelo era un bloque sólido y dejaba un halo nítido de fondo alrededor de la cabeza) y deja fuera chispas y polvo. Las puntas suaves del pelo (la pasada semitransparente) cuentan como parte de la cabeza a partir de un 15 % de opacidad: antes se desenfocaban como si fueran fondo, y en los primeros planos quedaba un borrón oscuro alrededor del pelo y el borde recortado y pixelado. La profundidad también sigue el balanceo del pelo. (`?dofa=` cambia ese umbral.) El desenfoque recoge muestras en espiral y cada una cuenta solo hasta donde llega su propio desenfoque, así que un luchador enfocado no mancha de color el fondo borroso que tiene detrás.
  - Sombras solares en dos cascadas: una fina que sigue a los luchadores y otra amplia para el escenario (`js/engine/sunshadow.js`).
  - Una luz principal, un contraluz y una luz de relleno que solo afectan a los personajes (`FIGHTER_KEY`). El relleno es suave, frontal y sin brillo propio: abre las cuencas de los ojos y el lado en sombra de la cara, con más fuerza en los primeros planos de la presentación y la victoria; la piel lo recibe entero, el pelo un 70 % y la ropa solo un 30 %, para que una prenda blanca no se queme.
  - Oclusión ambiental contenida (radio de 25 cm, intensidad 0,75): con 35 cm y 0,85, en los primeros planos las manos ensuciaban la cara que tenían delante y las cuencas de los ojos se iban a negro. Un objeto solo hace sombra de contacto a lo que tiene a menos de 40 cm detrás, y el efecto se desvanece entre 20 y 40 cm en vez de cortarse de golpe. Con 1,2 m, un luchador oscurecía la pared que tenía a un metro, como si estuviera pegado a ella, y quedaba un aura oscura alrededor de la figura, muy visible alrededor de la bata blanca de Noemí en el porche. El suavizado de la oclusión ya no la arrastra de la figura al decorado. El bloom arranca a partir de 1,7 en HDR: una bata blanca a pleno sol ya no brilla con halo, y las farolas, las pantallas y las chispas sí lo tienen. (`?aor=`, `?aoi=`, `?aot=` —el grosor—, `?aodp=`, `?noao=1` y `?bloomth=` cambian estos valores para comparar capturas.)
  - Sombras de contacto bajo los pies y reflejos planos en la piscina.
- **Personajes:** malla base de MakeHuman (CC0), ajustada a las fotos.
  - Landmarks faciales con MediaPipe y ajuste de cámara en perspectiva, más campos RBF para la cara.
  - Textura facial proyectada desde la foto, con eliminación de gafas, corrección de color y costura del cuello igualada.
  - Pelo con *hair cards* en dos pasadas (con canas mezcladas en el caso de Rafa) y barba con *fur shells*. El pelo se balancea con la inercia de la cabeza (`js/anim/hairsway.js`): un muelle amortiguado, movido por la aceleración del centro del pelo (giros incluidos) y por la gravedad cuando la cabeza se inclina, retrasa las puntas, y el sombreador desplaza cada vértice de la tarjeta según su posición en el mechón (la raíz no se mueve). Cuánto se mueve depende del peinado (`hairSway` en `styles.js`: la media melena de Noemí más que el pelo corto de Rafa); va con el reloj del combate, así que la cámara lenta también ralentiza el pelo, y en las pausas de impacto se queda quieto. Su sombra y la profundidad del desenfoque cinematográfico se mueven con él. Solo se dibuja: la simulación y el online no lo ven.
  - Manos con el tono de la piel del antebrazo: la piel base de MakeHuman pintaba el dorso más oscuro y rojizo, con una mancha roja en cada nudillo y una franja roja en la muñeca, y de cerca las manos parecían sucias o magulladas (`tools/pipeline/handskin.py`: el tono general va un 65 % hacia el del antebrazo, el detalle fino conserva la mitad de su contraste y la limpieza sube por la muñeca).
  - El casco de Noemí se apoya sobre el pelo: el auricular y la almohadilla del otro lado quedan donde termina su melena (de 3 a 5 cm más allá de la oreja) y no sobre el cuero cabelludo, y la diadema hace un arco que sigue el contorno del pelo por arriba y por los lados. Antes el auricular quedaba enterrado entre los mechones y solo asomaba cuando el pelo se balanceaba, y la almohadilla era una caja plana; ahora es una pieza redondeada que se inclina con la curva de la cabeza.
  - **Manos que giran sobre sus articulaciones** (`js/anim/corskin.js`): el *skinning* lineal mezcla las matrices de los huesos y, al cerrar el puño, la base del pulgar gira 109°: la piel entre la muñeca y el pulgar se hundía hacia el eje y se doblaba sobre sí misma (una franja gris en los primeros planos) y los nudillos se aplanaban. Ahora cada punto de la mano gira alrededor de la articulación entre los huesos que lo mueven (*skinning* con centro de rotación: rotaciones mezcladas como cuaterniones y la escala aparte, porque las manos se dibujan 1,2 veces más grandes que el antebrazo). Se aplica parcheando los sombreadores de *skinning* de Three.js para todos los pases a la vez (color, sombra, oclusión y desenfoque), y cada malla lo activa con su atributo `skinCor`. La piel de las manos es además algo más mate que la de la cara (más rugosa y con menos capa de grasa): en el puño cerrado la base del pulgar ya no refleja el entorno como una mancha gris. `?cor=0` en cualquier página vuelve al *skinning* lineal para comparar.
  - **Zapatillas New Balance** para Alejandro, Rafa y Zapponi, con su «N» en los dos costados de cada pie (`tools/pipeline/nbshoes.py`): las texturas de zapatilla de MakeHuman eran fotos de unas Adidas y unas Nike. Cada píxel se pinta desde su punto en la zapatilla (altura, avance hacia la puntera, lado), así que los paneles siguen sin cortes por las costuras de la textura: empeine, refuerzos de ante o piel, entresuela, suela con dibujo, cordones con relieve que se cruzan por encima y por debajo y el calcetín de canalé. Las dos zapatillas compartían la misma textura en espejo y una letra salía al revés en un pie: ahora cada pie tiene su mitad de una textura el doble de ancha. Alejandro lleva unas de piel blanca con la N azul marino y el talón negro (como en su foto), Rafa unas de correr verde lima con la N perfilada y calcetín negro (como en la suya) y Zapponi unas 574 grises de ante y malla con la N blanca. Llevan mapa de relieve (costuras, perforado, la N, la malla, el dibujo de la suela) y de rugosidad (piel, ante, malla, goma).
  - **Costuras sin líneas** (`tools/pipeline/uvpad.py`): una textura se lee de sus versiones reducidas en cuanto la superficie se aleja o se ve de lado, y entonces cada costura mezclaba lo que hay fuera de la isla de la textura: en la piel era un fondo beis a pocos píxeles del borde (una línea clara en cada costura de manos y brazos de cerca) y su mapa de relieve, calculado desde ese color, marcaba un reborde alrededor de cada isla. Ahora todo el fondo se rellena con los colores de las propias islas, extendidos suavemente (*push-pull*), en todas las texturas de los luchadores, y el relieve pierde el reborde sin perder el detalle de la piel. De paso, las texturas pesan mucho menos: el fondo con ruido era la mayor parte de la de la piel.
  - Ropa como capas skinned con pliegues y relajación del tejido. Accesorios procedurales: gafas, relojes, pulseras y la medalla de finisher.
  - **Ropa que se mueve** (`js/anim/clothsway.js`): el bajo de la bata de Noemí, del polo de Aleix y de las camisas se retrasa con la inercia de la cadera (un muelle amortiguado movido por su aceleración, giros incluidos) y en las vueltas se abre en redondo con la velocidad de giro. Cada vértice se mueve según lo libre que esté: nada en la cintura, del todo en el bajo, nada en las mangas; y solo hacia fuera o a lo largo de la tela, nunca hacia dentro del cuerpo: el lado que va detrás se abre y el que empujan las piernas no las atraviesa. Cuánto se mueve va por luchador (`clothSway` en `styles.js`: la bata ligera del todo, la chaqueta de chándal, con su cintura elástica, menos). Su sombra y el desenfoque cinematográfico se mueven con ella. Solo se dibuja: la simulación y el online no lo ven.
- **Animación:** rig IK propio y claves procedurales para cada golpe, con muelles de inercia en torso y cabeza, parpadeo y cierre de ojos en los golpes y KO.
  - **Expresiones faciales** (`setFace` en `js/anim/rig.js`, solo se dibujan): al recibir un golpe la cara hace una mueca (cejas fruncidas y hacia abajo, aletas de la nariz y labio superior arriba, dientes a la vista); durante la preparación y el impacto de un golpe propio, el gesto se endurece (cejas bajas, boca apretada); al ganar sonríe, y en el K.O. la cara se queda relajada. Usa los huesos faciales del esqueleto (cejas, comisuras, labios), que hasta ahora solo movían párpados y mandíbula, y pasa de un gesto a otro de forma suave.
  - **Presentación:** la toma de cada luchador dura hasta que termina su frase, más que su animación de entrada; al acabarla vuelve a la guardia con los puños a la altura del pecho y no delante de la cara, para que se le vea mientras habla (la guardia completa llega al empezar el asalto).
  - **Pies anclados al suelo** (`js/anim/feet.js`): un pie apoyado se queda fijo en el mundo aunque el cuerpo avance, gire o reciba empuje, y da un paso procedural (con arco y suavizado) cuando se queda atrás. Si la pierna no llega, el pie se pone de puntillas en vez de flotar.
  - **Transiciones con inercia**: al cambiar de animación, la diferencia de postura y su velocidad se amortiguan con un muelle crítico, en lugar de fundir desde una pose congelada; el cuerpo conserva su impulso.
  - Guardia que se cierra en el cuerpo a cuerpo, manos que no atraviesan la cara ni el torso, y curvas de golpe con arranque progresivo y retroceso rápido.
  - Espaciado del tronco: si al lanzar un golpe el torso se inclina hacia un rival muy cercano, la cabeza y el pecho se corrigen hacia atrás en vez de atravesarle.
  - **Volúmenes corporales** (`js/anim/body.js`): cápsulas ajustadas a la malla de cada luchador (elípticas en torso y cabeza, redondas en las extremidades, barriga incluida). Con ellas:
    - las manos, codos y pies no atraviesan el propio cuerpo;
    - los golpes se detienen en la superficie del rival;
    - los brazos rodean el cuerpo del rival en los agarres;
    - las manos apoyadas descansan sobre el suelo.
  - IK suave (el brazo o la pierna nunca se estira de golpe hasta el límite), rodillas y codos con giro estable, límites de tobillo, codo y rodilla, y un filtro anti-saltos críticamente amortiguado en los canales de la pose.
  - **Revisión de movimientos (v0.70)**, medida con `tools/animaudit.mjs` y comprobada en renders fotograma a fotograma (posturas imposibles de cadera, rodilla y cuello: de 2153 fotogramas a 550; brazos y piernas metidos en el propio cuerpo y saltos bruscos, también menos). Los alcances y los frames de los golpes no cambian (solo el barrido de Dani llega 5 cm más lejos):
    - **Rig:** un brazo casi estirado que rozaba el cuerpo podía girar 180° sobre sí mismo de un fotograma a otro (la mano apoyada del barrido daba la vuelta); ahora el codo se aparta como mucho 100° y cada vez menos según el brazo se estira. La cabeza ya no da latigazos en los giros: el seguimiento con la mirada tenía el desvanecido al revés, nunca miraba al rival de frente y lanzaba la cabeza al tope del cuello cuando el rival pasaba por la espalda; se ha quitado, porque todas las poses llevan la cabeza ya orientada. El cuello llega a su tope con suavidad. Al caer tras un agarre los codos vuelven a su sitio (antes los dos brazos rotaban en un fotograma), la mano que pasa junto a la cara se suelta poco a poco y las manos que rodean una cintura en el abrazo del oso y el suplex ya no acaban una dentro de la otra.
    - **Barrido:** mantiene la guardia en vez de dejar la mano colgando como una garra junto al tobillo (no llega al suelo desde esa postura), la cadera gira sobre el pie de apoyo y el pie que barre roza el suelo sin engancharse y aterriza suave.
    - **Patada giratoria de Alejandro:** la rodilla sube por su lado y la patada sale recta desde su cadera (antes los muslos se cruzaban 14 cm), con el tronco más inclinado como contrapeso.
    - **Patada alta:** la cadera se inclina más y el tronco se endereza contra ella (la pierna se abría 20° más de lo que da una cadera).
    - **Patadas en salto** (todas y la voladora de Camilo): la cadera baja en arco desde lo alto del salto y las rodillas amortiguan la caída; antes colgaba en el aire y caía medio metro en dos fotogramas, y los pies tocaban el suelo de puntillas.
    - **Lanzado al aire:** el brazo que queda atrás sale primero hacia fuera en vez de atravesar el pecho. En la patada en carrera de Camilo, el brazo ya no atraviesa la barriga.
    - **Victoria de Alejandro y presentación de Rafa:** la mano que se peina pasa por el lado de la cabeza y el puño de Rafa choca contra la palma en vez de meterse dentro.
    - **Noemí:** guardia más baja y abierta (se le ve la cara) y puñetazos con el puño cerrado y la muñeca alineada, que pegan con los nudillos y no con el dorso de la mano; tras cada golpe vuelve a su propia guardia.
  - **Patadas (v0.73)**, comprobadas en tiras de `fightlab` y medidas fotograma a fotograma (ángulo de la rodilla al estirarse, altura del pie, inclinación del tronco). Los alcances son los mismos de antes con 2-4 cm de diferencia (Noemí, 6 cm más en la patada alta), comprobados cada 2 cm:
    - **Patada frontal (todos), patada en carrera de Camilo y zona perimetral de Noemí (antes «empujón»):** la pierna se estira de verdad. Antes el pie se quedaba a un tercio de metro de una pierna estirada: la rodilla subía y la espinilla colgaba en zigzag (108-128° en la rodilla), más un rodillazo que una patada. Ahora la rodilla sube con el pie recogido, la pierna sale casi recta a la altura del estómago (165-170°) con la cadera empujando y el tronco algo echado atrás, y la espinilla se recoge bajo la rodilla antes de bajar el pie. El cuerpo ya no da un paso adelante detrás de la patada, y por eso el alcance no cambia.
    - **Patada en salto (uf+4 / u+4):** no salía nunca, porque el arriba que va con el botón empezaba el salto en el mismo fotograma y el botón se perdía. Ahora un salto que acaba de empezar admite los golpes de salto. La patada sale recta a la altura del pecho (antes en zigzag) con la otra pierna recogida (antes colgaba estirada) y la cadera inclinada atrás, sin forzar la articulación.
    - **Patada alta:** la pierna llega casi estirada a la cabeza (165°; antes 140°) y la cadera se inclina un poco más, así que se fuerza menos de lo que da la cadera.
    - **Patada baja:** la rodilla ya no queda bloqueada del todo y hay muchos menos saltos bruscos.
    - **Plancha de Aleix:** antes se quedaba sentado en una silla invisible, con la cadera a 36 cm del suelo y la pierna delantera doblada. Ahora la cadera casi toca el suelo, la pierna delantera se estira por el suelo con el pie flexionado y la otra se dobla debajo.
    - **Brazos y cabeza en las patadas** (revisados en tiras desde tres cuartos, donde se ven los brazos, y medidos: codo, posición de la mano respecto al hombro e inclinación de la cabeza):
      - Patada frontal, patada en salto y patada en carrera: la guardia se queda en la cara. Antes las manos bajaban al pecho y se abrían con los codos fuera, o en la patada en salto se quedaban arriba y abiertas, como celebrando.
      - Patada alta, patada en carrera y patada voladora: el brazo del lado que patea baja a lo largo del costado y va hacia atrás como contrapeso. Antes se iba a la cadera y se quedaba doblado detrás, como un ala.
      - Barrido: la mano de atrás queda en una guardia baja delante del pecho, en vez de en alto y abierta.
      - Rodillazo de Alejandro: las manos van al cuello del rival, como en un clinch, en vez de por encima de la cabeza.
      - Plancha de Aleix: la mano de atrás se apoya en el suelo detrás de la cadera y la otra guarda la cara. Antes iba con los brazos en cruz.
      - La mirada se queda en el rival cuando el tronco se echa atrás. En la patada alta miraba al cielo y en la plancha hacia arriba.
  - **Golpes de lado (v0.74):** la patada alta, el revés de Camilo y el bofetón de Dani ya no echan la cabeza del rival hacia atrás mirando al cielo, como si fuera un directo. Ahora la cabeza sale girada hacia el lado contrario al golpe (unos 60°) y se inclina hacia ese hombro sin levantar la barbilla; el tronco se ladea y retrocede sin girarse, los puños caen de la cara y el peso se va a la pierna de atrás; luego la cabeza vuelve la primera, buscando al rival, y se cierra la guardia (reacción `hitHighSide` en `js/fight/moves.js`, medida fotograma a fotograma: giro e inclinación de cabeza, pecho y cadera). El empujón del golpe y las chispas salen en la dirección en que venía el golpe, no siempre de frente (`swing` en el golpe; también en el lariat de Zapponi y el barrido). El golpe lateral solo empuja la cabeza: si giraba también el tronco, el brazo de delante se metía en la pierna que aún está en la cabeza.
  - **Caída girando (v0.74):** cuando la patada alta o el bofetón de Dani tumban en contraataque, el rival ya no cae de espaldas como un bloque: da una vuelta completa sobre sí mismo hacia el lado del golpe, rápida al principio y frenando, con los brazos abiertos por el giro y las piernas rectas en la línea del cuerpo, y cae de espaldas mirando como antes (`spin` en el golpe, clip `spinOut`; el giro lo hace `Fighter` en el estado `air` y va en la instantánea del online).
  - **Patada baja (v0.74):** la pierna golpeada sale barrida hacia atrás y fuera del suelo, con la rodilla cediendo, la cadera de ese lado cae, el brazo de ese lado se abre para equilibrarse y la cabeza mira la pierna; luego apoya el pie con cuidado y vuelve a la guardia. Cede la pierna en la que pega el golpe, la más cercana al punto de impacto (`legStruck` en `js/fight/match.js`): casi siempre la adelantada, la espinilla, a unos 20 cm del suelo; la de atrás si el rival está girado o a la pata coja. El jab agachado, que pega en el estómago, conserva su reacción de siempre (`hitPoke`).
  - **Gancho al hígado de Dani (v0.74):** reacción propia (`hitLiver`). El rival se dobla hacia el lado del hígado (ladeado, sin girarse: girado, el costado se escapaba del puño de Dani y le daba un tirón en la muñeca), el codo derecho baja a taparlo y la mano cubre el costado cuando el puño ya se ha ido; la rodilla derecha cede, vuelve a hundirse a mitad, como cuando el dolor llega tarde, y se endereza despacio.
  - **Puños y manos al golpear** (medido en el fotograma de impacto de cada golpe de los siete luchadores con `tools/palmaudit.mjs` y comprobado en tiras de `fightlab`):
    - Todos los puñetazos rectos (jab, directo, 1-2, puñetazo con avance, jab agachado, golpe al cuerpo, la ráfaga de Alejandro y el Rage Art) impactaban con la palma hacia arriba: el giro del antebrazo iba al revés. Ahora el puño gira en el recorrido, como el de un boxeador: sale de canto desde la guardia y llega con los nudillos horizontales, la palma abajo y algo ladeado (unos 15°); el golpe al cuerpo llega más ladeado (unos 40°). La muñeca queda recta en la línea del antebrazo, y el giro empieza ya en la preparación para no concentrarse en el último tramo.
    - **Guardia:** puños de canto, con las palmas enfrentadas y un poco hacia la cara, y el pulgar hacia uno mismo (antes las palmas miraban a la propia cara, como sujetando una taza).
    - **Uppercut** (y el puñetazo gacela de Dani): la palma mira a quien golpea, con el antebrazo supinado, como se lanza un uppercut.
    - **Golpes especiales:** el *smash* de Rafa termina con la palma abajo (llegaba con la palma arriba); el martillo de Aleix y el hacha a dos manos de Zapponi bajan con el canto del puño, palmas enfrentadas; el revés de Camilo golpea de canto con el dorso de los nudillos por delante; el bofetón de Dani llega con la palma por delante en la dirección del barrido.
    - **Palmadas de Noemí** (aviso de intrusión y botón del pánico, antes triaje y desfibrilador): la mano gira con la palma abajo y se dobla hacia atrás por la muñeca, con los dedos arriba, para golpear con el talón de la mano; antes llegaba con la muñeca recta, como pegando con la punta de los dedos.
    - **Pulgar:** en el puño cerrado se recoge sobre el índice y el corazón, en vez de asomar por debajo (`THUMB_*` en `js/anim/rig.js`; `fightlab.html?thumb=oposición,base,falange2,falange3` prueba otros valores).
    - **Punto de impacto de la mano:** está a la distancia de los nudillos, en la línea del antebrazo, gire como gire la mano o se doble la muñeca (`limbWorld` en `js/fight/fighter.js`). Antes giraba con la mano: al pasar de palma arriba a nudillos arriba se movía unos centímetros de lado y hacia atrás, y las combinaciones del entrenamiento que entran por poco (1 1 2, la rodilla seguida de 1…) dejaban de enlazar. Frente a la versión anterior, medidos de 2 en 2 cm, los alcances cambian entre −2 y +2 cm en casi todos los golpes; los jabs agachados llegan 6 cm más lejos y algunos golpes rectos entre 4 y 8 cm (el jab de Camilo, el directo y el golpe al cuerpo de Zapponi, la ráfaga de Alejandro).
  - **Agarres coreografiados** (`js/fight/throws.js`): cada agarre define la trayectoria de la víctima respecto a quien agarra, dónde se sujeta cada mano (hueso del rival + desfase) y los impactos. Rodillazos, abrazo del oso con levantamiento y suplex por encima de la cabeza; la distancia se ajusta al tamaño del torso de cada pareja.
  - Reacciones propias para cada caso: golpe alto (de frente o de lado), medio, al hígado y bajo (en la pierna que recibe); lanzamiento; caída girando; derribo; barrido (cae de espaldas como un bloque); aterrizaje y levantarse.
  - Máquina de estados de lucha a 60 Hz fijos, con hitstop, empuje, counters, juggles, agarres y knockdowns.
  - Ragdoll Verlet en los KO.
- **Público de La Meta 10K:** los propios luchadores, re-vestidos y posados, pre-renderizados en un atlas de 64 sprites (`crowdlab.html`) y dibujados con una sola llamada instanciada.
- **Audio:** golpes, pasos, caídas y ambiente grabados; música, público y voces grabados.
  - **Golpes grabados** (`assets/sfx/fight.mp3`, 233 KB, con su tabla `fight.json`; los prepara `tools/sfx_build.py`): puñetazos ligeros y fuertes, golpes sordos al cuerpo, bofetadas, bloqueos con un golpe seco de madera, pasos en cemento o en la tarima del festival y silbidos de los golpes al aire. Cada impacto elige una de las cinco tomas al azar (nunca la misma dos veces seguidas), con un poco de variación de tono y volumen, y se mezcla en capas: una patada lleva el puñetazo más grave y un golpe al cuerpo; un golpe fuerte, además, un grave sintetizado para que pese. Un contraataque suena con un chasquido seco, y el golpe que deja K.O., con un retumbe largo. El silbido suena justo antes de que el golpe pueda llegar, no al empezar el movimiento. Mientras el archivo no ha cargado, suenan los golpes sintetizados de antes. Grabaciones CC0 de [Kenney](https://kenney.nl/assets/impact-sounds) y [artisticdude](https://opengameart.org/content/swishes-sound-pack).
  - **Ambiente de cada escenario** (`tools/ambience_build.py`, bucles sin cortes bajo la música): una calle con tráfico en La Portería (IgnasD) y una tarde al aire libre en la azotea (Kresiek The Furry), ambas CC0. Los del Distrito Neón y el PC están sintetizados en el propio script: lluvia sobre el asfalto con gotas, goteras de los canalones, coches sobre mojado a lo lejos y el zumbido de un neón; y los ventiladores con su tono de aspas, el zumbido de la fuente, el pitido de una bobina y los chasquidos y pitidos de los datos. Cuando un luchador habla, la música baja un poco para que se le entienda.
  - **Cámara lenta** (K.O., Rage Art): la música y el ambiente se apagan bajo un filtro, como si el mundo se detuviera, mientras los golpes, las voces y la ovación del público siguen nítidos; vuelven al recuperar la velocidad.
  - **Música** en `assets/music/` (se reproduce en streaming, una pista a la vez; la lista completa está en `assets/music/CREDITS.txt`), de [Kevin MacLeod](https://incompetech.com) con licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), elegida por estilo para que cada escenario tenga su identidad:
    - **La Portería**, funk y hip hop urbano: «MTA», «Rocket Power» y «Wepa»; en la ronda decisiva, «Urban Gauntlet».
    - **La azotea**, disco latino y salsa: «Electro Cabello», «Arroz Con Pollo» y «Disco con Tutti»; en la ronda decisiva, «El Magicia».
    - **La meta 10K**, rock: «Hotrock», «Exhilarate» y «Exit the Premises»; en la ronda decisiva, «Summon the Rawk».
    - **El Festival**, discoteca: «Pamgaea», «District Four», «Who Likes to Party» y «Club Diver»; en la ronda decisiva, «Cut and Run».
    - **Distrito Neón**, synth oscuro y electro: «Voltaic», «Cephalopod» y «Cyborg Ninja»; en la ronda decisiva, «Volatile Reaction».
    - **Dentro del PC**, electro: «Digital Lemonade», «Ouroboros» y «Raving Energy»; en la ronda decisiva, «Darkling».
    - **El gimnasio del barrio**, rock y electro: «Exit the Premises», «Ouroboros» y «Cephalopod»; en la ronda decisiva, «Summon the Rawk».
    - Menús: «Latin Industries»; entrenamiento: «Funkorama» (más tranquila); final del arcade: «Super Power Cool Dude».
    - Cada combate empieza con la siguiente canción del escenario (la primera, al azar) y la música sigue entre asaltos; cuando una termina entra la siguiente, y en la ronda decisiva entra la del final. `tools/music_build.py` las prepara desde los originales: recorta las introducciones largas y silenciosas (una pista puede empezar en mitad de un asalto) y los finales que se apagan, quita los graves por debajo de 32 Hz, iguala el volumen a −16 LUFS (todas a ±0,3 dB) y mide el tempo y el primer pulso de cada una (las luces y el público del festival van a compás).
  - **Acústica de cada escenario:** los golpes, caídas y pasos resuenan en el espacio de cada sitio: una cola de reverberación con su duración y su brillo y los primeros rebotes de lo que hay alrededor (los soportales y fachadas de La Portería responden pronto y muchas veces, la azotea abierta apenas, los edificios altos de la avenida devuelven un eco tardío, la concha del festival da una cola cálida y más larga).
  - **Golpes que se sienten:** con los golpes fuertes, los contraataques y sobre todo el K.O., la música se aparta un instante, como haría una mesa de mezclas, y el público de la calle y del festival reacciona (un murmullo que sube y, en un contraataque, una ovación corta).
  - **Menús** con sonidos grabados (Kenney Interface Sounds, CC0): mover el cursor, confirmar (con un golpe sordo debajo, para que la elección tenga peso) y volver atrás, en lugar de los pitidos sintetizados.
  - **Público de la calle** en `assets/sfx/`: un bucle de ambiente sin cortes y una ovación en cada K.O., de las [grabaciones de Gregor Quendel](https://opengameart.org/content/free-crowd-cheering-sounds) (CC BY 4.0). En El Festival suena el mismo público, más lejos.
  - Los créditos también aparecen en el menú de opciones.
  - **Locutor en español** con voz natural: frases pregrabadas en `assets/voice/` («Ronda uno», «¡A luchar!», «¡K.O.!», «¡Gana Rafa!»…), unos 230 KB en total.
  - Generadas con el sintetizador neuronal [Piper](https://github.com/rhasspy/piper) (voz `es_ES-davefx-medium`), con un ligero eco de pabellón.
  - La voz de davefx se entrenó con datos de dominio público (CC0), pero parte del modelo base *lessac*, con licencia de investigación: úsalas solo en un proyecto no comercial.
  - Si falta un clip, se usa la voz del propio dispositivo.
  - **Frases de victoria** en `assets/voice/quote_*.mp3`, también con Piper (`tools/quotes_tts.py`): voces `es_ES-davefx-medium` y `es_ES-sharvard-medium` (corpus [Sharvard](https://datashare.ed.ac.uk/handle/10283/574), CC BY 3.0, voces masculina y femenina), con un tono distinto para cada luchador. Igual que la del locutor, parten del modelo base *lessac*: solo para un proyecto no comercial.
  - **Gritos de los luchadores** grabados por actores, en `assets/voice/fx/` (unos 820 KB). Cada luchador tiene su propia combinación de voz y tono, con variantes de ataque, dolor, golpe fuerte y K.O. que no se repiten dos veces seguidas.
    - Voces de [HaelDB](https://opengameart.org/content/male-gruntyelling-sounds) (CC0) y de VoiceBosch ([esfuerzos](https://opengameart.org/content/effort-sounds-male-audio-pack) y [daño](https://opengameart.org/content/damage-sounds-male-audio-pack), CC-BY-SA 4.0).
    - La voz de Noemí: [Female Gruntwork 1](https://opengameart.org/content/female-gruntwork-1) de PlumpDev (CC-BY-SA 4.0) y [Female Warrior Grunts](https://opengameart.org/content/female-warrior-grunts) de SkyRae (CC-BY 3.0), separados en gritos sueltos.
    - Créditos y licencias en `assets/voice/fx/CREDITS.txt`.
- **Online** (`js/net/`, `js/ui/online.js`): netcode rollback propio (`rollback.js`), con estado del combate guardado y restaurado en un búfer plano (`simstate.js`). La conexión WebRTC, el servidor de códigos, la búsqueda en la misma WiFi y los QR vienen de la plantilla de PlantillaWeb (`netplay.js`, `link.js`, `signal.js`, `lan.js`, `sdp.js`, `qr.js`).
  - QR: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) para dibujarlos y [jsQR](https://github.com/cozmo/jsQR) (Apache 2.0, licencia en `vendor/qr/LICENSE-jsQR`) para leerlos donde el navegador no tiene `BarcodeDetector`.
  - Presentación de los móviles (código y WiFi): el servidor propio del juego en Cloudflare (`servidor-multijugador`), que habla el mismo idioma que [PeerJS](https://peerjs.com).
- **Móvil y producción** (`js/engine/device.js`, `js/ui/touch.js`):
  - El perfil del dispositivo (móvil, tablet u ordenador; memoria) fija la calidad por defecto, el límite de *pixel ratio* y el tamaño máximo de textura.
  - Carga diferida de personajes con precarga en segundo plano, y mallas comprimidas con gzip que se descomprimen con `DecompressionStream`.
  - Las zonas seguras del notch se respetan con `env(safe-area-inset-*)`.
  - Pausa al perder el foco y recarga si el navegador pierde el contexto WebGL.
  - Pantalla de error si el navegador no tiene WebGL2.
  - PWA con iconos (también *maskable*), pantalla completa y orientación horizontal.
  - Para probar sin un móvil: `?device=phone|tablet|desktop` fuerza el perfil y `?texcap=1024` limita las texturas.

## Herramientas (carpeta `tools/`)

Son los scripts usados para generar los personajes y probar el juego. Se incluyen como referencia: para regenerar los personajes hacen falta los assets de MakeHuman y los modelos de MediaPipe, que no están en el repositorio.

- `tools/pipeline/`: pipeline de construcción de personajes en Python. El punto de entrada es `buildchar.py`; los parámetros de cada luchador están en `people.py` y la ropa en `outfits.py`. `hairgen.py` genera el pelo con tarjetas (la melena rizada de Noemí es `grow_bob`) y `garments.py` la ropa (bata con escote en V recto y caída desde el pecho). `noemi_photo.py` prepara su foto: borra el micrófono del casco que le cruza la mandíbula. Las texturas de mechones `hair_cards_s.png` y `hair_cards_curly_s.png` (las de Alejandro, Aleix, Camilo, Rafa y Dani, y las que toma un luchador nuevo) tienen la raíz densa en la raíz de cada tarjeta y la hacen aparecer poco a poco en el primer 7 % del mechón: el pelo se ve lleno y su nacimiento no dibuja una línea dura de peluca. Las `_r` tienen la raíz densa sin ese difuminado; la melena de Noemí usa `hair_cards_curly_r.png`, que en su raya queda mejor. Las primeras, `hair_cards.png` y `hair_cards_curly.png`, estaban invertidas: dejaban transparente el primer cuarto de cada mechón (pelo ralo, con el cuero cabelludo pintado a la vista); se quedan solo como referencia. **Cuellos:** el escote de las camisetas (y de la chaqueta que llevaba Arnau) va al pie del cuello (`CREW` y `ZIP_NECK` en `outfits.py`; los primeros cortes dejaban un escote ancho y bajo que enseñaba las clavículas) y la tela del cuello se pega a la piel: baja a un tercio de su separación en el borde y la recupera en 7 cm (`neck_snug` de `make_shell`), y cerca del cuello usa los pesos de hueso de la piel que tiene debajo, para que al levantar un brazo no asome la piel. El cuello del polo de Alejandro es como el de un polo real: 2,5 cm de pie, una caída de 3,5 a 4,5 cm con las puntas cortas y un canalé fino. **Trajes temáticos (0.89):** `OUTFIT=<traje de outfits.py> GAME_DIR=<carpeta de pruebas> python3 buildchar.py <luchador>` construye el luchador con otra ropa (`alejandro_run`, `camilo_gym`, `noemi_cra`; cada uno devuelve también las prendas que el luchador conserva, para que el cuerpo tape lo que toca), y `costumepart.py <aprobado> <construcción> assets/chars/<luchador>/<traje> <prendas> [--hide <prendas>]` saca de ahí solo las prendas del traje y qué parte del cuerpo queda a la vista. La camiseta de tirantes recorta la sisa en U con una tira sobre cada hombro (`tank_curve`, con su borde ajustado a la curva en `snap_boundary`) y el polo de Noemí cae del pecho y vuelve al cuerpo poco a poco antes de la cadera (`fade` del `drape`). `pokecheck.py <carpeta> <prenda de fuera> <prendas de dentro>` mide si una prenda asoma por otra en reposo. `garmentswap.py <luchador aprobado> <reconstrucción> <salida> shirt [collar buttons]` pone en un luchador solo las prendas reconstruidas (y qué caras del cuerpo tapan): la cara, el pelo, la barba y todo lo demás se quedan como estaban aprobados. `meshfmt.py` lee y escribe las mallas en sus dos formatos (el cuantizado es el que se publica, y cada dato se guarda como venga mejor comprimido: tal cual, en diferencias con la fila anterior y/o con los bytes agrupados; dos piezas con los mismos datos los comparten; `python3 meshfmt.py <carpeta>` convierte una del formato antiguo y dice el error máximo de cada dato). `nbshoes.py <carpeta> court_white|freshfoam_lime|574_grey [--preview salida.png]` pinta las zapatillas New Balance (lo llama `buildchar.py` con `shoes_nb=` de `people.py`). `uvpad.py <carpetas>` rellena el fondo de las texturas de un luchador con los colores de sus islas y quita el reborde del relieve de la piel y la cabeza (`bodytex.py` y `buildchar.py` ya lo hacen al construir). `keeppart.py <carpeta vieja> <carpeta nueva> hair` devuelve a una reconstrucción el pelo de la versión aprobada: al volver a generar un luchador la cabeza se mueve fracciones de milímetro y los mechones aleatorios salen distintos, aunque el peinado sea el mismo. La barba de Dani lleva en el canal verde de `beard_d.png` la proporción de canas de cada zona (más blanca en la barbilla).
- `tools/festival_prep.py`: limpia la foto del escenario del festival y saca sus texturas (`assets/stage/fest_*`).
- `tools/sfx_build.py <carpeta de Kenney> <carpeta de swishes>`: prepara los golpes grabados (`assets/sfx/fight.mp3` y `fight.json`): recorta cada toma, iguala el volumen de las tomas de cada grupo y las junta en un solo archivo con la tabla de dónde empieza cada una.
- `tools/ambience_build.py <escenario> <grabación>`: prepara el ambiente de un escenario (`assets/sfx/amb_<escenario>.mp3`): filtra, suaviza los momentos fuertes y hace un bucle sin cortes. `neon` y `pc` no necesitan grabación: los sintetiza.
- `tools/ktx2assets.py [luchadores | luchador/traje | stage]` (con `BASISU=<ruta a basisu>`, el compresor de basis_universal compilado; por defecto `~/basis_universal/bin/basisu`): crea la copia KTX2 de cada textura de los luchadores, de sus trajes temáticos y de las fotos de los escenarios con los ajustes de su papel (color, cara, relieve, brillo, transparencia, recortes) y el índice `assets/ktx2.json` que lee el juego; vuelve a comprimir las que tengan la imagen más nueva. Hay que pasarla después de `buildchar.py` y `webpassets.py`. `tools/ktx2test.mjs`: carga un combate con y sin KTX2, cuenta las texturas comprimidas y la memoria gráfica, y saca un primer plano de cada uno para compararlos. `tools/stagektx2test.mjs [escenarios]`: lo mismo con cada escenario (sin luchadores en la cuenta): cuántas fotos se comprimen, cuántas texturas se dibujan por código y la memoria gráfica con y sin KTX2.
- `tools/webpassets.py [luchadores | luchador/traje | stage]`: convierte a WebP las texturas de los luchadores (menos las de la cara, y también el iris propio `eye.png` con su transparencia, como el de Aleix) y de los escenarios, y apunta el juego a ellas; hay que pasarla después de `buildchar.py`.
- `tools/stageshots.sh [escenarios]`: saca las imágenes de la pantalla de escenarios (`assets/stages/<escenario>.webp`): cada escenario sin luchadores (`?nofighters=1`), desde un plano general (`shot` de cada escenario en `js/main.js`), en calidad alta, a 960x540.
- `tools/music_build.py <carpeta con los originales>`: prepara la música (`assets/music/*.mp3`) desde los MP3 originales de incompetech y su catálogo `pieces.json`: recorta introducciones y finales largos, filtra los graves, iguala el volumen a −16 LUFS, codifica a 128 kbps y mide el tempo y el primer pulso de cada pista (imprime la tabla `BEATS` de `js/audio/audio.js`). La lista de pistas por escenario está en su tabla `TRACKS`.
- `tools/quotes_tts.py <carpeta de voces> [--intro | --fatal | --announcer] [luchadores]`: genera con Piper las frases de victoria o, con `--intro`, las de presentación, con `--fatal` las del Puñetality y con `--announcer` el «¡Puñetality!» del locutor, e imprime en qué fotograma acaba cada una.
- `tools/serveprobe.mjs [perdedor]`: el saque de Dani fotograma a fotograma (manos, cordaje, dirección de la raqueta; con `WANT=`, `SOLVE=` y `CONTACT=` calcula las posiciones de la mano, el giro de la muñeca y el punto de impacto).
- `tools/crushprobe.mjs [perdedor]`: el Puñetality de Camilo fotograma a fotograma (dónde caen las mancuernas respecto a la cabeza del rival; con `SOLVE=` el giro de muñeca que las orienta). `tools/fataltest.mjs [--fighter camilo]`: la prueba en el juego real (botón, clic, el remate entero, resultados y logro).
- `tools/fatalpose.mjs [ganador] [perdedor] [desde] [hasta] [paso]`: la pose de cualquier Puñetality fotograma a fotograma sin navegador (manos, pies, codos del ganador; con `LOSER=1` el cuerpo del perdedor medido desde donde estaba, y `BONES=` para elegir huesos).
- `tools/fatalprobe.mjs [ganador] [perdedor]`: el Puñetality fotograma a fotograma sin navegador (mano, base y punta de la espada, por dónde cruza la hoja al rival); con `SOLVE=` o `SEARCH=` busca el giro de antebrazo y muñeca, o la pose del brazo, que apuntan la hoja donde se quiere. `tools/swordgrip.mjs`: dónde va el mango en el puño cerrado.
- `tools/*.mjs`: capturas headless con Playwright (`shot.mjs`), pruebas de flujo de menús (`flow.mjs`, `flow2.mjs`), simulación de combates sin gráficos para equilibrar (`simtest.mjs` y `rr.sh`), banco de dificultad (`diffbench.mjs`: un jugador novato o medio simulado contra cada nivel de la CPU, muchos combates; da el porcentaje de combates y asaltos ganados) y horneado del público (`crowdbake.mjs`). Las herramientas localizan el juego a partir de su propia carpeta; la variable `GAME_ROOT` permite apuntar a otra copia.
- Móvil:
  - `tools/mshot.mjs`: capturas con perfiles de móvil y tablet (844×390 @3x, 667×375 @2x, vertical, 1180×820 @2x).
  - `tools/mtouch.mjs`: prueba los controles táctiles con toques multitáctiles reales (menús, joystick, botones, pulsaciones dobles, deslizamientos, el escudo de bloqueo, los botones ★ con el joystick quieto, atrás y abajo y su nombre en pantalla, pausa, opciones); son 34 comprobaciones.
  - `tools/arcadetest.mjs`: juega el modo arcade completo (los seis rivales, pantalla de carga «COMBATE X DE 6», resultados de cada combate, banner de campeón y vuelta al menú) y comprueba que cada combate carga exactamente dos luchadores.
  - `tools/resultstest.mjs`: un combate de arcade jugado entero por dos CPU. Comprueba la pantalla de resultados, la jugada del combate, que su repetición a cámara lenta es el combate fotograma a fotograma (vida y posición de los dos) y el paso al siguiente rival.
  - `tools/extrastest.mjs`: EXTRAS y desbloqueos. Arcade ganado, final del campeón (texto que se escribe solo, un toque lo muestra entero), logros con sus avisos, galería de finales, cabezones, el traje de campeón en la selección y los trajes distintos en un combate espejo.
  - `tools/loadprof.mjs [Mbps] [latencia]`: mide la primera carga con una red de móvil simulada (20 Mbps por defecto): cuándo se ve la pantalla de carga, cuándo se puede usar el título, cuántos MB se han bajado hasta entonces, las fases del arranque y los ficheros que más pesan.
  - `tools/preloads.py`: regenera en `index.html` la lista de módulos que el navegador pide de golpe al empezar.
  - `tools/necklinecheck.mjs [--fighters a,b]` (con `node --import ./register.mjs`): juega todos los movimientos de cada luchador y mide, fotograma a fotograma, si la piel de la base del cuello sale por el escote de la camiseta. Con los cuellos nuevos, la entrada de Alejandro con los brazos arriba pasa de 24 mm a nada, y solo el barrido y el suplex llegan a 5-10 mm un instante (con las camisetas antiguas eran 28-43 mm).
  - `tools/controlstest.mjs [salida]`: prueba los controles configurables en el juego real: cambiar teclas con clic y tecla, los intercambios (también entre jugadores), Esc, Supr, las teclas reservadas, un mando simulado que maneja la pantalla y cambia botones, RESTAURAR, que todo siga tras recargar, que los menús sigan las teclas nuevas, un combate con la tecla y el botón nuevos, la pausa y la ayuda de EXTRAS; y que un guardado estropeado no rompa nada.
  - `tools/wintest.mjs [salida] [--fighters a,b] [--shots]`: gana un combate con cada luchador y comprueba su frase de victoria: empieza en su fotograma, sale el subtítulo, la boca se abre con ella, un botón no la corta y el móvil de Camilo solo aparece en su gesto. `--shots` guarda una captura de cada uno a media frase.
  - `tools/chaltest.mjs`: los DESAFÍOS en el juego real: el submenú, un combate de Supervivencia a un asalto, la vida que pasa al siguiente (+20 %), el final del intento con su marca en RÉCORDS (y guardada en el dispositivo), el crono del Contrarreloj en pantalla y el tiempo que suma cada combate.
  - `tools/tutorialtest.mjs [salida] [--fighters a,b]`: el TUTORIAL en el juego real: entra desde el menú como un jugador, comprueba que se juega en el gimnasio con el panel de lecciones, y un jugador simulado completa las 15 lecciones con cada luchador (con el compañero atacando, intentando agarrar, junto a la pared y en furia); al final, el logro y la vuelta al menú con los ajustes de entrenamiento de siempre.
  - `tools/costumetest.mjs`: los trajes temáticos en el juego real: un combate con cada uno (sus prendas, las que se quita y el cuerpo que deja a la vista) y la vista previa de la selección de luchador entrando en el traje y volviendo a la ropa de siempre.
  - `tools/trainingtest.mjs [salida] [--fighters a,b]`: juega todas las pruebas de combo de todos los luchadores con un jugador guionizado que prueba distintos tiempos, y falla si alguna no se puede hacer. Además, el bloqueo del sparring, el historial de entradas y la grabación y su repetición.
  - `tools/continuetest.mjs [salida]`: el «continuar» del arcade. Simula que el juego pasa a segundo plano a mitad de combate y se cierra. Comprueba que al volver aparece CONTINUAR, que el combate sigue exactamente igual (fotograma, vida, posiciones, reloj y rival), la cuenta atrás, el guardado solo cada pocos segundos, GUARDAR Y SALIR, el paso al siguiente rival y el borrado al ser campeón.
  - `tools/voicetest.mjs` y `tools/musictest.mjs`: cargan y reproducen todas las voces y gritos, las frases de victoria y de presentación (con la boca moviéndose), y la música del menú y de los escenarios (cambios de pista, pausa al ocultar la página, público de la calle; que dos combates seguidos en un escenario suenen con canciones distintas, que la ronda decisiva cambie a la suya, que al acabar una canción entre la siguiente, la acústica, los sonidos de menú y que las luces del festival vayan a compás; termina con MUSIC OK).
  - `tools/netaudit.mjs`: mide los bytes descargados hasta que el título responde y en una sesión completa, y lista los ficheros que nunca se piden.
  - `tools/perfprobe.mjs`: cuenta las llamadas de dibujo, los triángulos y la memoria de texturas de un combate con cada calidad.
- Modo online (ver [Versus online](#versus-online-dos-móviles)):
  - `node --import ./register.mjs netsim.mjs`: sin navegador. Comprueba que las mismas entradas dan el mismo combate bit a bit y que más de 5000 retrocesos aleatorios se rejuegan exactos. También que una copia del estado por la red sigue igual. Usa 4 parejas de luchadores, con agarres, Rage Arts, KO y fin del combate.
  - `netsim.mjs --only session` (con `netsession.mjs`): dos sesiones de rollback unidas por una red simulada. Las situaciones son WiFi buena, WiFi cargada, móvil lento, red mala con un 20 % de pérdida, una desincronización forzada y un móvil que se atasca de 150 a 450 ms de vez en cuando (con los ajustes de antes y con los de ahora).
    - En todas acaban en el mismo estado, que es el del combate sin red.
    - La desincronización forzada se corrige sola.
    - Con los tirones, el otro móvil no llega a ver el aviso «Esperando a…» y pasa menos de 2,5 s parado cada dos minutos.
  - `netflow.mjs [salida] [chromium|webkit] [wifi|code]`: dos navegadores de principio a fin. Prueba la partida encontrada sola en la «WiFi» (o el código), los nombres, las reglas y la selección sincronizada. Después el combate con rollback y sus comprobaciones de estado, la pausa compartida, un corte de WiFi con vuelta sola y el final. Por último, la repetición (que acaba exactamente igual), la revancha y la salida de un jugador. Con `webkit`, el invitado usa el motor del iPhone.
  - `netqr.mjs [salida]`: sin internet, por QR (VERSUS → 2 JUGADORES), con la cámara falsa de Chromium leyendo el QR del otro móvil. Comprueba también que un QR de otro juego o de otra versión se rechaza, el combate y el aviso al perder la conexión.
  - `mocksignal.mjs`: servidor de códigos de prueba (imita al de PeerJS) para que las pruebas no dependan de internet. Las páginas lo usan con `?sig=ws://localhost:PUERTO/peerjs`. Con `?lankey=testnet` todas las páginas están en la misma «WiFi», y `?netdebug=1` saca mensajes `[net]` en la consola.
- Páginas de laboratorio: `viewer.html` (personajes), `poselab.html` y `animlab.html` (poses y golpes), `fightlab.html` (tiras de fotogramas de combates guionizados sobre suelo cuadriculado), `lineup.html` (proporciones con regla), `stagelab.html` (escenarios), `crowdlab.html` (público) y `postlab.html` (un luchador ante una pared de ventanas con la cadena de posprocesado del juego: oclusión ambiental, profundidad de campo y bloom. Sirve para revisar en segundos, sin arrancar un combate, el pelo contra el fondo desenfocado, los halos alrededor de la silueta, las manos o los accesorios; admite `id`, `dof=0`, `back`, `dist`, `rot`, `fov`, `ty`, `guard=1`, `sway=x,y,z` y los parámetros del posprocesado).
- Control de calidad de la animación (se ejecutan con `node --import ./register.mjs <herramienta>` desde `tools/`):
  - `animaudit.mjs`: la auditoría principal. Recorre todos los golpes de todos los luchadores contra dos rivales, más movimiento, agarres, Rage Arts, poses y combates de la IA, y usa los mismos volúmenes corporales que el rig. Informa de:
    - extremidades dentro del propio cuerpo o del rival;
    - partes bajo el suelo;
    - articulaciones fuera de rango (cuello, columna, cadera, rodilla, tobillo, codo, muñeca);
    - saltos bruscos de postura.
    Admite `--only moves|motion|throws|rage|poses|ai`, `--moves`, `--fighters`, `--json` y `--top`.
  - `posedump.mjs` + `posesheet.py`: hojas de contacto de las cápsulas (vista lateral, frontal y cenital) en segundos, para revisar un golpe sin renderizar.
  - `animtrace.mjs`: aceleración fotograma a fotograma de unos huesos, para localizar un salto.
  - `animqa.mjs`: deslizamiento de pies y saltos en combates simulados.
  - `walltest.mjs [luchadores] [distancia]`: las paredes sin navegador. Lanza cada golpe de cada luchador contra un rival junto a la valla de la carrera y dice cuáles lo estampan (pegado a la pared) o lo hacen rebotar; después, un combo de pared (pegado una sola vez, tres golpes contra la pared y libre al cuarto).
  - `rangeall.mjs`: alcance real de cada golpe de cada luchador; detecta golpes que nunca conectan. Mide cada 10 cm; con `STEP=0.02`, cada 2 cm (para comprobar que un cambio en una animación no cambia el alcance).
  - `palmaudit.mjs [luchadores|all] [golpes]`: hacia dónde mira la mano en el fotograma de impacto de cada golpe con la mano (giro de la palma respecto al antebrazo, flexión de la muñeca, palma de frente y dedos arriba); sirve para fijar el giro del antebrazo (`twist`) de un golpe nuevo: cada radián gira la palma unos 57°, y en positivo la lleva hacia abajo.
  - `proportions.mjs` y `armcheck.mjs`: proporciones corporales frente a normas antropométricas.
- `fightlab.html?scn=...`: además de los escenarios básicos, tiene `punches`, `kicks`, `high`, `sweep`, `lunge`, `spin`, `throw1`, `throw2`, `special`, `fly`, `jumpk`, `hit`, `cmd` (cualquier comando una vez, como se escribe en la lista de golpes: `scn=cmd&cmd=f,f+4`; con `cmd2=2&at2=14` el segundo luchador hace también uno, empezando ese fotograma, para ver contraataques o un golpe que pilla al rival a la pata coja) y `ai` (combate real entre dos IA, con `lvl=1..5` y `start=` para saltar fotogramas), con `dist=` y `noguard=1` (y `wall=<metros>`: una valla sólida detrás del segundo luchador, para ver los golpes contra la pared). La cámara puede ser `cam=side|front|feet|hands|top` o `cam=custom&cp=x,y,z&cl=x,y,z&fov=` (posición y punto al que mira, en x y z relativos al luchador), para ver de cerca, por ejemplo, la mano de un barrido desde su lado. Con `nosway=1` el pelo no se balancea y con `nocloth=1` no se mueve la ropa (para comparar tiras con y sin ellos); `cor=0` vuelve al *skinning* lineal de las manos. Con `thumb=` se prueba otro cierre del pulgar en el puño.
- `viewer.html?face={"hueso":[rx,ry,rz,dx,dy,dz]}`: gira (radianes) y desplaza (metros, en el sistema del personaje: x a su izquierda, y arriba, z adelante) huesos de la cara, para probar gestos antes de llevarlos a `FACE_EXPR` (`js/anim/rig.js`, en milímetros); con `hide=hair,hair_soft` se esconde el pelo para ver las cejas.
