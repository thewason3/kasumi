# Anatomía de los seis personajes

El archivo heads.json guarda la parte de la malla hm08 correspondiente a la cabeza y el cuello con seis mezclas de objetivos de adulto joven. Se normalizaron alrededor del eje de los ojos para el esqueleto del juego. El código de Blender añade la piel mediante color de vértice, los ojos, el pelo, el vestuario y las acciones.

La [malla base](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj) y los [objetivos](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/targets/macrodetails) proceden del proyecto MakeHuman. Los archivos originales indican su publicación bajo CC0 en septiembre de 2020. Créditos a Manuel Bastioni, Data Collection AB, Joel Palmius y Jonas Hauquier. Se usaron las variantes adultas jóvenes asian-female, asian-male, caucasian-female, caucasian-male y african-male. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

## Regeneración

Desde la raíz, ejecuta el exportador de Blender descrito en README.md. Con el servidor de Vite en el puerto 5173, ejecuta `python3 tools/export.py` con Playwright y Chromium instalados. Después, `blender -b --factory-startup --python-exit-code 1 -P tools/individual.py` guarda las copias editables con la escala y los colores del juego. Estos pasos reemplazan las copias de trabajo en art/personajes. Guarda los cambios manuales antes de regenerar.
