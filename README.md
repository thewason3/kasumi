# Kasumi · El valle del sello
[Jugar en GitHub Pages](https://thewason3.github.io/kasumi/)

Juego local para un jugador con teclado y ratón. Si WebGL 2 no está disponible se activa el renderizado por CPU. Usa un navegador de escritorio con aceleración gráfica. Personajes, escenarios y sonidos generados por código. No requiere servicios de terceros durante la partida.

## Arranque
Con Node 22.12+ ejecuta `npm ci` y `npm run dev`. Abre la dirección de Vite. Para producción, `npm run build` seguido de `npm run preview`. Las rutas relativas permiten publicar el contenido de dist en cualquier subdirectorio. Para actualizar GitHub Pages, publica la compilación en la raíz de la rama gh-pages. El enlace de descarga del menú apunta al código fuente de main.

## Partida
Queda en pie frente a cinco rivales. La primera contracción empieza a los 30 s. Sigue la flecha al pergamino o, fuera de zona, al centro. El pergamino aparece a los dos segundos y solo se recoge una vez.

| Entrada | Acción |
|---|---|
| WASD, ratón | Desplazamiento y vista. Si se deniega el bloqueo del puntero, arrastra con el botón derecho |
| Shift + dirección | Sprint. Corre de frente contra el tronco o pared para ascender mientras quede chakra |
| Espacio dos veces, F | Salto extra, impulso en la dirección elegida |
| Clic repetido | Cadena de tres golpes. Acércate y mantén al rival delante |
| C mantenida | Canalización |
| Q, E | Kunai, Katon con coste de 30 |
| R o Shift izquierdo al recibir daño | Sustitución, 10 s de espera |
| Esc o P | Pausa |

## Pruebas
Con Vite en localhost:5173, Python 3, Playwright para Python y Chromium en /usr/bin/chromium, ejecuta `npm test`. Los escenarios controlados suspenden la decisión de los bots para aislar colisiones, daño, cierre, victoria y reinicio. Las herramientas de inspección de partida solo se incluyen en desarrollo.

## Extender
Consulta [el documento de diseño](docs/GDD_ROADMAP.md). Para probar un modelo externo, llama a `await player.rig.replace('/avatar.glb', ['/clips.glb'])` tras crear al jugador. Usa eje Y vertical, frente +Z, mismo esqueleto y nombres idle, run, air, charge, strike1, strike2, strike3, cast y throw. No se incluyen archivos GLB.
