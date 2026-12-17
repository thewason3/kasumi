# Kasumi · Aldea y valle
[Jugar en GitHub Pages](https://thewason3.github.io/kasumi/)

Juego local para un jugador con teclado y ratón. Si WebGL 2 no está disponible se activa el renderizado por CPU. Usa un navegador de escritorio con aceleración gráfica. Personajes, escenarios y sonidos generados por código. No requiere servicios de terceros durante la partida.

## Versión 2.6 · Campaña ninja

[Entrar a la campaña](https://thewason3.github.io/kasumi/?v=2.6)

![Primer encargo en el mercado](docs/campana.jpg)

Elige **Explorar aldea**. Acércate a Sakura, a tu derecha, y pulsa **L**. La brújula de misión indica el siguiente objetivo. **I** abre el diario, **M** muestra el destino de campaña en coral y **Z** alterna paseo y trote. Al terminar cada misión, regresa a quien te la encargó y pulsa **L** para cobrar.

| Misión | Responsable | Objetivo | XP | Ryō |
|---|---|---|---:|---:|
| D | [Sakura](art/reparto/Sakura/vista.jpg) | Recoge tres paquetes con L | 80 | 70 |
| C | [Towa](art/reparto/Towa/vista.jpg) | Vence a dos asesinos al sur | 130 | 110 |
| B | [Sasuke](art/reparto/Sasuke/vista.jpg) | Derrota al captor, libera a Suzu con L y acompáñala al hospital | 160 | 150 |
| A | [Kakashi](art/reparto/Kakashi/vista.jpg) | Vence al jefe del campo de práctica | 240 | 200 |
| S | [Kaede](art/reparto/Kaede/vista.jpg) | Defiende el Consejo y vence al general | 340 | 320 |

Los ANBU defienden la puerta y al Kage con ataques de apoyo cuando tienen línea de visión. **T** fija a un enemigo. Tras una derrota reapareces en la avenida y conservas los objetivos completados. El circuito puede repetirse después de cobrar S.

- [Naruto](art/reparto/Naruto/vista.jpg) entrena la recarga de técnicas durante 90 segundos con **U**. Busca a Mugi al otro lado de la avenida para comprar tónicos con **U**. También puedes comprarlos en el hospital con **L**.
- **O** consume un tónico de 35 ryō y recupera hasta 50 de vida y 40 de chakra.
- Comienzas como estudiante. Los ascensos a Genin, Chūnin, Jōnin y capitán ANBU requieren 80, 210, 610 y 950 XP totales. Cada ascenso añade 15 puntos porcentuales al daño elemental de campaña. La progresión es compartida por los seis ninjas jugables y no se aplica a las partidas competitivas.

### Guardado

La campaña guarda automáticamente en este navegador el personaje elegido, los objetivos, el número de misiones, la experiencia, el dinero, los tónicos, la patrulla y los kunais ligeros. Se reanuda desde la avenida. La posición, el estado de una pelea y los efectos temporales no se guardan. En el menú o con **Esc**, usa **Exportar** para conservar el archivo JSON y **Restaurar** para cargarlo. Borrar datos del sitio o cerrar una sesión privada puede eliminar la copia local. No hay sincronización entre dispositivos.

### Reparto y modelos

[Galería de campaña](art/reparto/README.md) · [Accesorios de Blender](art/Guardia.blend) · [Animaciones](art/Paseo.blend)

Los personajes de referencia son adaptaciones visuales de imágenes aportadas para el proyecto y usan el esqueleto de Kasumi. Los papeles y encargos pertenecen a esta campaña. El reparto de campaña es no jugable. Los complementos se regeneran con `blender -b -P art/roles.py`. El trote y el paseo se generan con `blender -b art/Kasumi.blend -P art/walk.py`. Con Vite en el puerto 5173, `python tests/campaign.py` verifica los objetivos, los pagos y la recuperación del archivo. Usa posiciones y daño controlados para probar las transiciones.

## Versión 2.5 · Aldea viva

[Exploración libre](https://thewason3.github.io/kasumi/?map=aldea) · [Combate urbano](https://thewason3.github.io/kasumi/?modo=combate) · [Combate en el valle](https://thewason3.github.io/kasumi/?map=valle)

![Vista aérea de la aldea desde una cámara de desarrollo](docs/aldea.jpg)

Elige un ninja y pulsa **Explorar aldea**. Usa **M** para abrir el mapa y **N** para cambiar el destino. Sigue la flecha y acércate a pie para registrar la visita. El contador dura hasta que recargues la página. Corre hacia una fachada con **Shift** para trepar mientras tengas chakra. Pulsa **Esc** para cambiar de modo. Ambos combates conservan el pergamino, el cierre del círculo y los cinco rivales.

![Calle del mercado en partida](docs/mercado.jpg)

### Vivir en Kasumi

Seis vecinos hacen recorridos con paradas. Habla con ellos mediante **H**. En las entradas marcadas pulsa **B** para entrar y vuelve a pulsar **B** para salir. Dentro usa **H** para interactuar.

| Lugar | Actividad |
|---|---|
| Mercado · Ramen | Recupera chakra y mejora su regeneración durante 60 segundos |
| Armería | Equipa kunais con la mitad del tiempo de recarga |
| Hospital | Recupera vida, chakra y disponibilidad de técnicas |
| Academia | Completa la secuencia **J**, **K**, **Q** siguiendo las indicaciones |

![Restaurante del mercado](docs/ramen.jpg)

Al salir de la academia después de la práctica, camina unos metros para que Aya y dos aprendices se incorporen a la patrulla. Siguen tu recorrido a pie, se apartan de la cámara y se reagrupan al volver de los tejados. Son acompañantes de exploración. Los dos modos de combate siguen siendo individuales.

[Armería](docs/armeria.jpg) · [Academia](docs/academia.jpg) · [Hospital](docs/hospital.jpg)

El mobiliario y los locales son originales. Los habitantes reutilizan los modelos de Kasumi con otras paletas. Para regenerar el [ciclo de paseo](art/Paseo.blend) ejecuta `blender -b art/Kasumi.blend -P art/walk.py`. Comprueba las cuatro visitas y la patrulla con `python tests/life.py` en el servidor local de Vite.

### Preparación del modo historia

Los ocho destinos tienen identificadores y coordenadas de entrada en [village.ts](src/physics/village.ts). Para registrar una visita se requiere una distancia horizontal menor de 2,8 m y una altura del centro del jugador inferior a 3 m. El contador de lugares visitados se reinicia en cada nueva sesión. El progreso de campaña se conserva por separado.

[Escena editable de Blender](art/Aldea.blend) · [Modelo web](public/models/aldea.glb)

Para regenerar ambos archivos desde el diseño modular ejecuta `blender -b -t 4 -P art/village.py` con Blender 4.3.2. Guarda por separado cualquier edición manual antes de regenerar. Las colisiones se exportan en la propiedad `solids` en coordenadas de juego absolutas. Si se desplaza un edificio, hay que actualizar esa propiedad y su entrada. Ejecuta `python tests/village.py` con Vite en el puerto 5173, Playwright y Chromium instalados para verificar las rutas, la escalada, el descenso y el combate.

## Versión 2.3.1 · Los seis ninjas

[Galería y descargas](https://thewason3.github.io/kasumi/art/personajes/) · [Archivos por personaje](art/personajes/) · [Fuentes y licencia de la base anatómica](art/FUENTES.md)

Elige un ninja antes de entrar o al terminar la partida. Cada uno tiene sus propias afinidades, tanto si lo controlas tú como si lo controla la IA.

| Ninja | 1 | 2 |
|---|---|---|
| Kasumi | Rayo | Viento |
| Rei | Fuego | — |
| Akio | Tierra | Fuego |
| Sora | Agua | — |
| Yume | Viento | Agua |
| Ren | Fuego | Rayo |

## Movimiento y rivales

Para subir a un árbol, mantén Shift y avanza hacia el tronco. Al coronarlo, suelta las teclas para quedarte en el disco de madera. Las ramas y hojas son decorativas. Si una viga impide subir, suelta Shift y cambia de ruta.

Mantén Shift al avanzar para cruzar el río sobre la superficie. Se necesitan 6 puntos de chakra para empezar y se consumen 17 por segundo. Si te quedas sin chakra o sueltas Shift, pasas a vadear y puedes volver a la orilla. El puente sigue siendo una ruta sin coste.

Al trepar con Shift, pulsa Espacio para impulsarte por 8 puntos de chakra. La flecha junto a «Árbol» indica un tronco alcanzable. Mantén V para mirar alrededor sin cambiar el rumbo. Si no hay un tronco adecuado, rebotas desde la pared. Mantén Shift durante el salto para conservar la asistencia al llegar.

Cada rival tiene preferencias propias. Rei presiona de cerca, Akio mantiene la distancia, Sora prioriza la defensa, Yume se desplaza por los flancos y Ren combina Katon con taijutsu. Pueden anticipar el movimiento, esquivar, bloquear, contraatacar, buscar el pergamino o retirarse. Las etiquetas sobre la vida indican guardia, canalización o técnica en preparación.

## Cinco elementos

Elige el elemento inicial en el menú. Durante el combate, gira la rueda para cambiar de técnica y pulsa E o el botón central para lanzarla. Las teclas 1 y 2 lanzan las técnicas de tu ninja. La segunda solo funciona con dos afinidades. También puedes pulsar Tab y hacer clic en la barra lateral. Las técnicas del ninja comparten recarga, determinada por la última que lanzaste.

| Técnica | Efecto | Chakra | Recarga | Daño normal / potenciado |
|---|---|---:|---:|---:|
| Katon · Fuego | Explosión y brasas visuales | 30 | 4 s | 34 / 48 |
| Fuuton · Viento | Empuje y elevación | 20 | 2,6 s | 20 / 30 |
| Raiton · Rayo | Paraliza durante 0,51 o 0,74 s. Rompe muros de tierra y alcanza más lejos en el agua | 28 | 3,6 s | 26 / 38 |
| Doton · Tierra | Levanta un muro durante 4 o 6 s si hay espacio | 25 | 5 s | 18 / 28 |
| Suiton · Agua | Ola rasante que empuja y apaga las brasas | 24 | 3,2 s | 24 / 36 |

En los choques entre técnicas, el fuego supera al viento, el viento al rayo, el rayo a la tierra, la tierra al agua y el agua al fuego. La ventaja del 15 % solo afecta al choque. Una técnica potenciada tiene un 25 % más de fuerza de choque. En empate, ambas desaparecen.

## Cámara y taijutsu

La cámara conserva la dirección del ratón durante el acercamiento. La tecla T activa el seguimiento del rival, con margen para desplazamientos cortos. En el primer golpe el personaje puede dar un paso lateral si hay suelo y espacio. El juego reduce la resolución interna cuando los fotogramas tardan demasiado, también en modo compatible.

### Personajes de Blender

Arrastra al personaje en la portada para girarlo. Pulsa **Ver taijutsu** para revisar los siete movimientos a cámara lenta. En la partida, los golpes siguen el tiempo del combate.

Los seis luchadores comparten un esqueleto y tienen rostros, peinados, proporciones y colores propios. Cada uno tiene su propia pose. Hay 22 animaciones para desplazamiento, salto, escalada, aterrizaje, guardia, ataques, carga y reacción al daño. En modo compatible, los rivales a 20 m o más usan el modelo simplificado para reducir el trabajo de la CPU.

El [archivo editable de Blender](art/Kasumi.blend) incluye la malla, el esqueleto y las acciones. El navegador descarga [un único GLB](public/models/kasumi.glb). La versión 2.3.1 se editó en la interfaz de Blender. La escena maestra es la fuente de la geometría actual. Para exportar el GLB desde la raíz usa Blender 4.3.2. El generador histórico de la 2.3 sobrescribiría las modificaciones manuales.

```sh
blender --background art/Kasumi.blend --python-exit-code 1 --python tools/export_master.py
```

## Arranque
Con Node 22.12+ ejecuta `npm ci` y `npm run dev`. Abre la dirección de Vite. Para producción, `npm run build` seguido de `npm run preview`. Las rutas relativas permiten publicar el contenido de dist en cualquier subdirectorio. Para actualizar GitHub Pages, publica la compilación en la raíz de la rama gh-pages. El enlace de descarga del menú apunta al código fuente de main.

## Partida
Queda en pie frente a cinco rivales. La primera contracción empieza a los 30 s. Sigue la flecha al pergamino o, fuera de zona, al centro. El pergamino aparece a los dos segundos y solo se recoge una vez.

| Entrada | Acción |
|---|---|
| WASD, ratón | Desplazamiento y vista. Ajusta la sensibilidad en el menú o en pausa. Si el navegador no captura el puntero, el ratón sigue girando la cámara |
| Clic central o E | Lanza la técnica elegida en movimiento. Puedes corregir la mira hasta que salga. Respeta el coste de chakra y la recarga |
| Tab y clic en un icono | Libera el cursor para activar la técnica y vuelve a la cámara al elegir. El icono de chakra canaliza durante 1,5 s. Tab cancela la selección |
| Mantener V + WASD | Gira la vista sin desviar la marcha mientras mantienes V |
| X | Avanza en línea recta sin necesidad de mantener teclas. Pulsa X otra vez o una dirección para cancelar |
| Shift + dirección | Sprint. Corre de frente contra el tronco o pared para ascender mientras quede chakra |
| Espacio dos veces, F | Salto extra, impulso en la dirección elegida |
| Clic izquierdo o J | Mantén pulsado frente a un rival visible a 5 m o menos. Si sigues acertando al mismo rival, encadenas seis impactos (13, 13, 22, 9, 11 y 19 de daño). El quinto eleva a ambos y el sexto remata en el aire |
| K | Patada alta de 22 de daño. En el aire remata hacia abajo con 19 de daño |
| S + K | Barrido de 16 de daño que interrumpe al rival |
| Clic derecho o G | Mantén la guardia para reducir el daño frontal de taijutsu a cerca del 20 %. Si bloqueas en los 150 ms previos al contacto, anulas el golpe e inicias una respuesta automática. La ventana se puede activar cada 0,6 s |
| A o D + F | Esquiva lateral. Puede interrumpir tu propio combo y comparte la recarga del impulso |
| C mantenida | Canalización |
| Q | Kunai de 15 de daño |
| C + E | Mantén C al menos 0,75 s y pulsa E para potenciar la técnica si tienes 15 puntos extra de chakra |
| T | Fijar un rival visible. Vuelve a pulsar T o gira manualmente para soltarlo |
| Flechas | Girar la cámara sin ratón |
| R o Shift izquierdo al recibir daño | Sustitución, 10 s de espera |
| Esc o P | Pausa |

## Pruebas
Con Vite en localhost:5173, Python 3, Playwright para Python y Chromium en /usr/bin/chromium, ejecuta `npm test`, `python3 tests/melee.py`, `python3 tests/landing.py`, `python3 tests/animation.py`, `python3 tests/combat.py`, `python3 tests/mouse.py`, `python3 tests/elements.py`, `python3 tests/traversal.py` , `python3 tests/ai.py`, `python3 tests/recovery.py` y `python3 tests/ninjas.py`. Los escenarios controlados suspenden la decisión de los bots para aislar colisiones, daño, cierre, victoria y reinicio. Las herramientas de inspección de partida solo se incluyen en desarrollo.

## Extender
Consulta [el documento de diseño](docs/GDD_ROADMAP.md). Para probar un modelo externo, llama a `await player.rig.replace('/avatar.glb', ['/clips.glb'])` tras crear al jugador. Usa eje Y vertical, frente +Z, mismo esqueleto y nombres idle, run, air, charge, strike1, strike2, strike3, cast y throw.
