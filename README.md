# Cafetería S-Creators

Un sitio de demostración de una sola página, hecho con HTML, CSS y JavaScript puros (sin frameworks, sin npm, sin paso de compilación). Tiene un hero cinematográfico cuyo video avanza con el scroll, un carrusel de productos tipo Apple, un bloque de proceso con revelado suave, una carta en dos columnas y una sección de visita.

Es una cafetería ficticia. Las fotos y el video fueron generados con IA.

**Un regalo de Sinsajo Creators para sus estudiantes.** Todo el código está comentado en español para que lo estudies, lo rompas y lo hagas tuyo.

## Qué hay en la carpeta

```
index.html        la estructura de la página
aviso-legal.html  aviso legal y privacidad
styles.css        colores, tipografía, animaciones
main.js           el hero con scrub, la escena "de la taza a la mesa", el carrusel, el revelado
hanna.js          el chat con Hanna (solo se activa en la versión publicada por Sinsajo)
hanna.css         los estilos del chat
assets/           el video (hero-scrub.mp4 y hero-scrub-720.mp4), el póster, las fotos
LICENSE           licencia MIT
```

## Abrirla en tu computadora

El video del hero se descarga con `fetch`, y los navegadores bloquean eso si abres el archivo con doble clic (`file://`). Por eso conviene servir la carpeta con un servidor local. Cualquiera de estas dos formas sirve:

1. Con Node instalado, desde la carpeta del sitio:

   ```
   npx serve .
   ```

   y abre la dirección que te muestra la terminal (normalmente `http://localhost:3000`).

2. En Visual Studio Code, instala la extensión **Live Server**, haz clic derecho sobre `index.html` y elige "Open with Live Server".

Si abres `index.html` con doble clic verás igual la página completa, pero el hero se queda en la imagen fija en lugar de avanzar con el scroll.

## Cambiar lo tuyo

- **Marca y textos.** Todo el texto está en `index.html`. Busca "S-Creators" para cambiar el nombre (aparece en el encabezado, en el hero, en el título y en las etiquetas de la página). Los textos del hero están dentro de los bloques `.band`.
- **Colores.** En `styles.css`, al principio, la sección `:root` define la paleta (`--espresso`, `--crema`, `--cobre`, `--laton`, `--tinta`). Cambiar esas líneas cambia todo el sitio. Si cambias un color de texto, revisa que el contraste siga siendo suficiente.
- **Tipografías.** El enlace de Google Fonts está en el `<head>` de `index.html` y los nombres se usan en `--serif` y `--sans` en `styles.css`.
- **Productos del carrusel.** Cada `<div class="card">` tiene su nombre, precio y descripción en los atributos `data-name`, `data-price` y `data-desc`. Para agregar uno, copia una tarjeta, cambia la foto y actualiza los números "1 de 6" de `aria-label`.
- **Fotos.** Reemplaza los archivos de `assets/` conservando el nombre, o cambia la ruta en el HTML. Las fotos de producto son 4:5 (1000 x 1250) con fondo crema.
- **Antes de publicar tu negocio real.** Cambia cada afirmación (origen del café, "tostado en casa", horario, precios) por lo que sea verdad, y reemplaza las fotos de `assets/` por fotos de tus productos.
- **Video del hero.** Reemplaza `assets/hero-scrub.mp4` y `assets/hero-poster.jpg` (primer cuadro) y `assets/hero-final.jpg` (último cuadro) conservando los nombres. El código lee la duración del video, así que puede durar lo que quieras. Para que avance bien con el scroll, el video debe tener un cuadro clave cada 8 cuadros:

  ```
  ffmpeg -i original.mp4 -c:v libx264 -g 8 -crf 24 -an -movflags +faststart hero-scrub.mp4
  ```

  Los tramos de cada texto del hero se ajustan con `data-from` y `data-to` (de 0 a 1) en cada `.band` del HTML. La altura del hero (440vh) está en `.scrub-on .hero` de `styles.css`.
- **Video para celular.** En pantallas de hasta 600px se descarga `assets/hero-scrub-720.mp4`, mucho más liviano. Si cambias el video, genera también esa copia: `ffmpeg -i original.mp4 -vf scale=1280:720 -c:v libx264 -g 4 -crf 29 -an -movflags +faststart hero-scrub-720.mp4`
- **Aviso legal y privacidad.** `aviso-legal.html` y el contacto del pie describen esta demo: adáptalos a tu negocio real (quién eres, qué vendes y qué datos recoge tu web) antes de publicarlo.
- **Chat con Hanna.** En tu copia (GitHub Pages, tu dominio o tu computadora) el chat **no se activa**: no aparece el botón ni se hacen peticiones, porque necesita el servidor de Sinsajo Creators. La condición está al principio de `hanna.js`. Si no lo quieres, borra `hanna.js`, `hanna.css` y sus dos líneas en `index.html`, y quita de `aviso-legal.html` la parte del chat.- **Dirección, horario y correo.** Están en la sección `#visita` de `index.html`. El correo de ejemplo (`hola@example.com`) no es real: cámbialo por el tuyo.

## Publicarla gratis

**En Vercel**

1. Sube esta carpeta a un repositorio de GitHub.
2. En vercel.com, "Add New Project", elige el repositorio y publica. No necesitas configurar nada: es un sitio estático.

**En GitHub Pages**

1. Sube esta carpeta a un repositorio de GitHub.
2. En el repositorio, entra a Settings, luego Pages, y elige la rama principal y la carpeta raíz (o la carpeta que contenga `index.html`).
3. Espera un minuto y abre la dirección que te da GitHub.

Todas las rutas son relativas (`assets/...`), así que el sitio funciona igual en la raíz de un dominio o dentro de una subcarpeta.

Antes de publicar: en el `<head>` de `index.html` hay un comentario que empieza con «Si publicas tu propia copia». Cambia `og:url` y `og:image` por las direcciones completas de tu sitio y de tu imagen para que se vea la vista previa al compartir el enlace. Y quita la línea `<meta name="robots" content="noindex">` si quieres que los buscadores indexen tu sitio.

## Accesibilidad y movimiento

- Si la persona tiene activada la opción "reducir movimiento" en su sistema, el hero no avanza con el scroll: se ve el último cuadro con los textos apilados, y se apagan las animaciones.
- La segunda escena ("De la taza a la mesa") tampoco aparece con "reducir movimiento" ni sin JavaScript: la carta ya muestra las mismas piezas.
- El video es decorativo, por eso está oculto para lectores de pantalla y fuera del orden de tabulación.
- El carrusel funciona con flechas, puntos, arrastre con el mouse, flechas del teclado y swipe en el celular.

## Crédito y licencia

Un regalo de Sinsajo Creators para sus estudiantes. https://www.sinsajocreators.com

Licencia MIT (ver `LICENSE`). Puedes usar, copiar y modificar el código libremente.

La licencia MIT cubre el código. Las fotos y el video de `assets/` se generaron con IA (Higgsfield) y se incluyen solo como ejemplo para el curso.
