# KASUMI · El valle del sello
Documento de diseño 1.0 | Acción en tercera persona | Supervivencia individual

## 0 · Investigación y decisiones
El objetivo es que cada desvío por un recurso implique renunciar a posición o tiempo. La partida empieza con seis rivales contando al jugador. Gana el último en pie. Una misión siempre es opcional. El valle es continuo, explorable a pie y en altura. Personajes, siluetas, emblemas y geografía son originales.

Lecturas y trazabilidad (sinopsis consultadas, contienen spoilers)
- [Naruto, primera temporada](https://en.wikipedia.org/wiki/Naruto_season_1), episodios 1, 6–11, 22 y 27–30. Un pergamino transmite conocimiento. Una escolta C puede ocultar una amenaza mayor. El ascenso a los árboles enseña precisión al concentrar energía en los pies. El combate físico presiona antes de que el rival pueda responder. Los pergaminos complementarios obligan a buscar rivales. En el valle un único premio visible provoca encuentros sin exigir una ruta lineal.
- [Segunda temporada](https://en.wikipedia.org/wiki/Naruto_season_2), episodios 36, 52 y 68–69. Un engaño perceptivo puede agotar recursos, caminar sobre agua exige ajuste continuo y una ilusión colectiva admite ruptura. Aplicación propuesta para F2 y F3, con pistas audiovisuales y límites de duración.
- Referencia primaria para ampliar el análisis de transformación de naturaleza en F2, manga Naruto, capítulos 315–317 y 333. Se distingue la forma espacial de una técnica de sus propiedades elementales. Los costes, efectos de estado, rangos de evento y tiempos siguientes son diseño propio.

## 1 · Economía y lectura del combate
La ficción une energía corporal y mental. Moldear chakra significa concentrar, dar forma y, cuando procede, transformar su naturaleza. Compartir reserva entre desplazamiento y ataque hace que asaltar una altura reduzca las opciones de remate. F1 usa 100 unidades, regeneración pasiva, concentración voluntaria C que sacrifica movilidad y delata la posición, ascenso sostenido y gasto al iniciar Katon. Sin saldo se pierde adherencia. El salto extra permite salvar el borde. En F2 el agua requerirá mantener caudal en superficie móvil. Fallar llevará a vadeo lento con salida por la orilla.

|Familia|Lectura|Respuesta prevista|
|---|---|---|
|Taijutsu|Anticipación, ventana activa espacial y recuperación. Dos golpes cortos y patada con desplazamiento|Salir lateralmente, sustituirse o castigar el final|
|Ninjutsu|Sellos visibles antes de liberar la forma. F1 automatiza el gesto. F2 encadena entradas breves opcionales para reducir coste|Interrumpir antes de liberar o romper línea de visión|
|Genjutsu F3|Señuelos locales de imagen y sonido por 2 s, sin alterar la simulación|Pulso de chakra para disipar. El borde real y la vida siguen visibles|
|Equipo ninja|Kunai virtual como presión de bajo coste, cadencia limitada. Futuras variantes de botín intercambian ritmo y alcance|Cobertura, esquiva y distancia|
|Kawarimi|Romper contacto, humo, tronco con masa y breve inmunidad. Enfriamiento largo independiente de reserva|Esperar la reaparición antes del remate|

Afinidad favorece eficiencia y deja disponibles las otras escuelas. Ventaja circular prevista del 15 % solo al colisionar técnicas, nunca daño gratuito al personaje.

|Naturaleza|Forma jugable|Vence a|Interacción ambiental prevista|
|---|---|---|---|
|Katon, fuego|Esfera y explosión F1|Fuuton|Vapor sobre agua|
|Fuuton, viento|Frente de empuje|Raiton|Disipa humo|
|Raiton, rayo|Pulso breve|Doton|Propaga marca en agua|
|Doton, tierra|Cobertura temporal|Suiton|Bloquea corriente|
|Suiton, agua|Ola rasante|Katon|Apaga suelo ardiente|

## 2 · Director de eventos
F1 activa un pergamino C al comienzo de la partida tras unos segundos. Baliza dorada y distancia en HUD. Primer contacto gana velocidad y regeneración hasta terminar. Los bots pueden disputarlo. Alejarse del círculo causa daño periódico creciente. El último cierre fuerza resolución incluso con combatientes ocultos.

Evolución prevista. Cada 15 s evaluar vivos, radio futuro, distancia transitable y contratos activos. Elegir un punto alcanzable antes del cierre con 8 s de margen. Avisar 5 s antes de activar. Resolver simultaneidad por tick y luego id. Cancelar al morir el objetivo, expirar el plazo o quedar fuera del siguiente círculo. Un evento mayor a la vez. Sin nuevos contratos en duelo final.

|Rango|Condición de partida ampliada|Objetivo y plazo|Recompensa táctica|
|---|---|---|---|
|D|Inicio, más de 12 vivos|Reconocer dos hitos en 45 s|Píldora de chakra|
|C|6 o más|Robar pergamino en 60 s o escoltarlo al santuario|Movilidad y recarga|
|B|5–12|Contrato de caza de un líder, pista cada 10 s durante 50 s|Equipo ninja especial|
|A|4–10 y radio mayor de 35 m|Derrotar guardián de zona en 45 s con aviso público|Jutsu raro de un uso|
|S|4–8, tras A|Interceptar reliquia del jefe y sostenerla 25 s con posición revelada|Elegir técnica avanzada o restauración|

No acumular multiplicadores iguales. Medir adopción, muertes durante desvío y victoria del portador frente a jugadores con salud equivalente. Si la ventaja supera diez puntos porcentuales, probar duración limitada antes de aumentar daño rival.

## 3 · Roadmap en cinco fases
1. **Valle local.** Vite, TS, Three, Rapier a 60 Hz. Separar entrada y cámara, representación articulada o GLB, terreno físico, acciones compartidas por humanos y bots, zona y HUD. Salida al poder ganar, perder y reiniciar contra cinco bots, capturar C y recorrer superficies verticales.
2. **Afinidades y travesía.** Extraer las acciones a AbilityDef con coste, preparación, ventanas, efecto e id. Migrar Katon conservando tiempos. Añadir las otras cuatro naturalezas, sellos opcionales, detección de superficie acuática y gasto por segundo. Probar las 25 parejas, agotamiento en agua y transición orilla, pared y salto. Validar clips GLB con la misma cápsula.
3. **Percepción y contratos.** Separar estado público de estímulos privados para Genjutsu. Director con semilla, eventos D/C/B y escolta, inventario limitado, navegación por rutas. Reproducir empate de captura, desconexión simulada y cancelación por cierre.
4. **Mundo ampliado.** Sectores con carga por proximidad, LOD, navegación vertical, jefes A/S y hasta 24 participantes simulados. Perfilar memoria durante diez partidas y exigir tiempos de simulación por debajo de 16 ms en equipo objetivo.
5. **Red y lanzamiento.** Simulación autoritativa en servidor, comandos numerados, predicción local, reconciliación e interpolación remota. Validar recompensas en servidor. Probar 120 ms de latencia, pérdida del 3 %, reconexión, accesibilidad y equilibrio antes de publicar.

Mantener el orden entrada → IA → acciones → paso físico → resolución → presentación. Los clips nunca deciden daño. Para F2 empezar con pruebas de regresión de coste, instante de salida y radio de Katon, luego sustituir su lógica por datos y añadir una escuela por iteración.

## Estudio visual 2.3.1 y continuidad para la aldea

Las fichas usan tres referencias de clan para organizar los diseños originales. Las parejas se eligieron para este juego y no constituyen parentescos oficiales. Las afinidades siguen siendo individuales. Ninguna selección añade técnicas hereditarias.

| Referencia | Figuras de Kasumi | Lenguaje visual del juego |
|---|---|---|
| Hyūga | Kasumi y Sora | Mirada despejada, gamas lavanda y azul, siluetas diferenciadas por coleta o capucha |
| Uchiha | Rei y Ren | Contraste rojo y azul oscuro, cuello alto, máscara o cabello recogido |
| Nara | Akio y Yume | Verde oliva, bolsillos y correas visibles, cabello corto o largo |

### Referencias consultadas

- [Directorio oficial NARUTOP99](https://narutop99.naruto-official.com/en/) para nombres y comparación del reparto.
- [Naruto](https://naruto-official.com/en/anime/naruto1) para la aldea, la aspiración de ascenso, los equipos de tres con un instructor y el punto de partida de las misiones.
- [Shippuden](https://naruto-official.com/en/anime/naruto2) para siluetas de mayor edad, bloques de color y lectura del grupo en combate.
- [Boruto](https://naruto-official.com/en/anime/boruto) para la transición generacional y el contraste de vestuario con el futuro entorno moderno.

### Criterios para la futura campaña

Distinguir clan, equipo y rango en los datos de partida. Una misión debe conservar al instructor, los compañeros, el objetivo y la condición de regreso aunque el grupo cambie de zona. Antes de construir la aldea, comprobar a pie el recorrido entre academia, punto de asignación, puerta y zona de entrenamiento. Reservar las azoteas para atajos y probar si se puede volver al suelo sin quedar atrapado. La campaña y la aldea todavía no están implementadas.
