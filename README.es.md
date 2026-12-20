<p align="center">
  <img src="public/art/logo.png" alt="Tato" width="420">
</p>

<p align="center">
  <b>🐱 Un gato héroe, una casa llena de puertas, con juegos y actividades para niños que hablan poco.</b><br>
  Se juega con el dedo. La voz es bienvenida, y nunca se pide.
</p>

<p align="center">
  <a href="https://tatogato.com"><b>▶ Jugar: tatogato.com</b></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="AGENTS.md">Reglas del proyecto</a> · <a href="CONTRIBUTING.md">Cómo aportar</a> · <a href="docs/decisions.md">Por qué es como es</a>
</p>

---

<p align="center">
  <img src="docs/media/hallway.jpg" alt="Tato en el pasillo de su casa, con cuatro puertas" width="820">
</p>

## 🧶 ¿Qué es esto?

**Tato** es un juego para tablet y teléfono, hecho para niños que hablan poco o que todavía no hablan.

Tato es un gato de capa roja. En el pasillo de su casa, cada puerta lleva a un juego o una actividad: un laberinto, un juego de memoria, un globo que no tiene que tocar el suelo, un mapa lleno de gatos donde él se esconde. La puerta la elige el niño.

Todo se juega con el dedo. Si el niño hace un sonido, pasa algo gracioso de más: el gato se despierta de un salto, al globo le llega un soplo de viento, Tato planea un poco más lejos. **Ninguna pantalla le pide que hable**, y por quedarse callado no se pierde nada.

Empezó como un proyecto de familia y se comparte aquí por si le sirve a alguien más.

> ⚠️ **No es un tratamiento ni reemplaza a un profesional.** Es un juego. Busca que el niño se divierta y descubra, a su tiempo, que su voz hace que pasen cosas.

## 🎮 Juegos y actividades

<p align="center">
  <img src="docs/media/games.jpg" alt="Nueve de los juegos y actividades: el gato duerme, laberintos, buscar, memoria, globo arriba, piso es lava, buscar a Tato, Tato vuela y dibujar" width="820">
</p>

| | Juego | Qué hace el niño |
|---|---|---|
| 😴 | **El gato duerme** | Cuida a Tato: lo despierta, le da de comer, juegan, le pone música, lo baña y lo acuesta |
| 🤪 | **Disparates** | Toca cosas y pasa algo absurdo |
| 🔍 | **Buscar** | Elige un color y encuentra las cosas de ese color |
| 🧩 | **Laberintos** | Lleva a Tato arrastrándolo por un laberinto |
| 🃏 | **Memoria** | Encuentra los pares, solo o por turnos con alguien |
| 🔗 | **Unir** | Junta lo que va con qué |
| 🎈 | **Globo arriba** | Mantiene un globo en el aire hasta un regalo |
| 🌋 | **Piso es lava** | Salta de piedra en piedra hasta una bandera |
| 🗺️ | **Buscar a Tato** | Lo busca en un mapa grande lleno de gatos |
| 🦸 | **Tato vuela** | Toca para aletear entre nubes, cometas y faros |
| 🎨 | **Dibujar** | Colores, pinceles y stickers; los dibujos cuelgan en una galería y un adulto puede compartirlos |

Están agrupados por lo que le piden al niño: *para empezar* (tocar y ver qué pasa, sin poder fallar), *un poco más* (arrastrar, recordar, asociar) y *con más desafío* (reflejos, paciencia, tolerar un tropiezo).

## 👨‍👩‍👧 Para el adulto

<p align="center">
  <img src="docs/media/welcome.es.png" alt="La pantalla de la primera vez, donde Tato guía al adulto" width="820">
</p>

- **La primera vez.** Tato guía a un adulto en cuatro pasos cortos: para qué es el micrófono, con qué juegos empezar, un código para las pantallas de adultos e instalarlo como app.
- **Tú eliges las puertas.** Qué juegos hay y en qué orden. Un juego que sumas después aparece envuelto como regalo.
- **Cuánto cuesta equivocarse.** Tres opciones, desde "nunca se pierde nada" hasta "vuelve al último punto".
- **Duración de la sesión.** Sin límite por defecto, o de 5 a 60 minutos; cuando se acaba el tiempo, Tato se despide.
- **Registros.** Por juego: cuántas veces entró, cuánto jugó, cuántas veces usó la voz, rondas terminadas y tropiezos. Se copia como texto para compartirlo con quien quieras.
- **Qué hace la voz.** En cada juego Tato muestra primero su efecto de voz, unas ondas amarillas responden a la voz del niño y una frase corta dice qué pasa («¡Con tu voz, sopla viento!»). Puedes apagar la frase, y la pantalla de Puertas lo dice por escrito bajo cada juego.
- **Idiomas.** Inglés y tres españoles (neutro latinoamericano, Argentina, España), en las pantallas y en las palabras que dice el juego. Se elige solo según el idioma del navegador y un adulto puede cambiarlo.

### 🔒 Privacidad

- Nada sale del aparato: sin cuentas, sin estadísticas, sin publicidad.
- El micrófono sólo se usa para detectar *que hay* voz. Nada se graba, se guarda ni se envía.
- Funciona también sin micrófono, y sin internet una vez instalado.

## 🚀 Probarlo

Hace falta [Node](https://nodejs.org) 22 o más nuevo.

```sh
npm install
npm run dev
```

Abre la dirección que imprime. En una tablet de la misma red el micrófono necesita HTTPS: ver [CONTRIBUTING.md](CONTRIBUTING.md).

```sh
npm run build      # la versión instalable, en dist/: archivos estáticos para cualquier servidor web
npm test           # pruebas unitarias
npm run e2e        # pruebas en el navegador
```

Es una aplicación web instalable (PWA): en el menú del navegador, "Agregar a la pantalla principal". Después abre a pantalla completa, funciona sin conexión y toma las versiones nuevas sola la próxima vez que se abre.

## 🛠️ Cómo está hecho

| | |
|---|---|
| Lenguaje | TypeScript, estricto |
| Motor de juego | [Phaser 4](https://phaser.io) |
| Empaquetado | [Vite](https://vite.dev), con un service worker para funcionar sin conexión |
| Dibujos | SVG escrito como código en `src/art/`: sin archivos de imagen, nítido a cualquier tamaño |
| Sonidos | En su mayoría generados por código con la Web Audio API |
| Detección de voz | Un AudioWorklet que mide la energía contra el ruido del ambiente; distingue voz de silencio, no un sonido de otro |
| Palabras habladas | Un archivo corto por palabra e idioma, hecho con un modelo de voz abierto y local, reemplazable por grabaciones propias |
| Almacenamiento | `localStorage` e IndexedDB (los dibujos), en el aparato |
| Pruebas | [Vitest](https://vitest.dev) y [Playwright](https://playwright.dev), con niños simulados que juegan cada nivel |

Casi todo el código lo escribieron agentes de IA ("vibe coding") dirigidos por una persona, con un conjunto de reglas escritas y una prueba para casi todo. Las reglas están en [AGENTS.md](AGENTS.md); más detalle en [docs/technology.md](docs/technology.md).

## 📐 Las reglas con las que se hizo

Son las que siguió el autor. No son un requisito para cada aporte, pero explican por qué el juego es como es.

1. 👆 **Con el dedo alcanza.** Todo juego se termina sin emitir un sonido.
2. 🗣️ **La voz sólo suma.** Hace que pasen cosas graciosas de más. El juego nunca la pide ni juzga qué sonido fue.
3. 🙅 **No existe el "incorrecto".** Sin chicharras ni cruces. Tocar lo que no es da una reacción neutra o cómica.
4. 🩹 **Tropiezos pequeños.** Donde se puede fallar, cuesta poco, se reintenta enseguida y no se pierde lo ganado.
5. 🔤 **Sin texto para el niño.** Sólo las pantallas de adultos tienen palabras.
6. ⏳ **Sin apuro.** Sin vidas, sin fin de juego, sin puntaje, sin cuenta regresiva.
7. 🚪 **Elige el niño.** Las puertas quedan donde están; un adulto decide cuáles existen.
8. 🟥 **El rojo es del héroe.** Todo lo demás es suave, para que Tato siempre se encuentre fácil.
9. 🎯 **Blancos grandes** para dedos pequeños.
10. 🏠 **Todo queda en el aparato.**
11. 🧑‍🏫 **A los adultos se les avisa antes** para qué es el micrófono, antes de que el navegador pida permiso.
12. ✏️ **Sólo trabajo original.** Se puede tomar una mecánica; personajes, arte y nombres, no.

Cada una tiene su porqué, y algunas cambiaron en el camino: [docs/decisions.md](docs/decisions.md) (en inglés). Los estudios que se consultaron están en [docs/evidence.md](docs/evidence.md), con sus límites: ninguno muestra que un juego así mejore el habla.

## 🎙️ Tu propia voz

El juego dice una palabra cuando el niño elige un color, encuentra una cosa o forma un par. Por defecto es una voz sintética. Una voz conocida es mejor: graba las palabras y ponlas en `public/sound/words/<idioma>/<clave>.mp3`. Las carpetas de idioma son `es` (español neutro), `es-AR`, `es-ES` y `en`, cada una con sus palabras. Las claves y las palabras están en `src/content/words.ts`.

MP3, mono, de 0,3 a 1,5 segundos, sólo la palabra, sin artículo. Un archivo que falta no es un error: esa palabra simplemente no se dice.

```sh
ffmpeg -i grabacion.m4a -ac 1 -ar 44100 \
  -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-18:TP=-1.5" \
  -c:a libmp3lame -q:a 2 public/sound/words/es/color-red.mp3
```

## 🤝 Aportar

Se reciben juegos nuevos, niveles, idiomas, dibujos, grabaciones y relatos de cómo les fue. Empieza por [CONTRIBUTING.md](CONTRIBUTING.md); si trabajas con un agente de código, muéstrale [AGENTS.md](AGENTS.md).

Las ideas que todavía no se hicieron están en [docs/roadmap.md](docs/roadmap.md).

## 📄 Licencia

[GNU General Public License v3.0 o posterior](LICENSE): se puede usar, cambiar y compartir, conservando los avisos de autoría y compartiendo los cambios bajo la misma licencia. Los sonidos grabados y su origen están en [public/sound/LICENSES.md](public/sound/LICENSES.md); la música y las palabras habladas se generaron con modelos abiertos.

<p align="center">
  <img src="public/icons/icon-192.png" alt="" width="96"><br>
  <i>Hecho con cariño, para quien lo necesite.</i>
</p>
