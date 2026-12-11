/* ==========================================================================
   CAFETERÍA S-CREATORS · Chat con Hanna
   Un regalo de Sinsajo Creators para sus estudiantes.

   Índice
   0. ¿Se activa aquí?
   1. Crear el botón y el panel
   2. Pintar mensajes (siempre como texto, nunca como HTML)
   3. Hablar con el servidor
   4. Abrir y cerrar
   5. El botón se aparta cuando estorba

   Hanna necesita un servidor propio (POST /api/hanna-chat/). Tu copia del sitio
   no lo tiene, así que ahí este archivo no hace nada.
   ========================================================================== */
(() => {
  'use strict';

  /* 0. ¿SE ACTIVA AQUÍ? --------------------------------------------------- */
  const { hostname, pathname, search } = location;
  const publicado = /(^|\.)sinsajocreators\.com$|\.vercel\.app$/.test(hostname) && pathname.startsWith('/cafeterias/screators');
  // Para probar en tu computadora: ?hanna=demo (las respuestas hay que simularlas).
  const demo = /^(127\.0\.0\.1|localhost)$/.test(hostname) && new URLSearchParams(search).get('hanna') === 'demo';
  if (!publicado && !demo) return;

  const API = '/api/hanna-chat/';
  const CORREO = 'sales@sinsajocreators.com';
  const SALUDO = 'Hola, soy Hanna, una inteligencia artificial. Puedo ayudarte con la carta de esta cafetería de demostración y con los servicios de Sinsajo Creators: webs, agentes de IA y capacitación. ¿Te recomiendo algo de la carta o quieres una web como esta?';
  const PREGUNTAS = ['¿Qué me recomiendas?', 'Quiero una web así', '¿Qué es Sinsajo?'];
  const CONTACTO = 'https://www.sinsajocreators.com/es/get-started/';   // la cuarta opción es un enlace
  // Nuestras páginas se muestran con un texto corto: la dirección entera se cortaría a media palabra.
  const PAGINA = /^https:\/\/(?:www\.)?sinsajocreators\.com\/es\/(get-started|book|privacidad)\/?(?:[?#].*)?$/;
  const CORTOS = { 'get-started': 'pedir tu web', book: 'agendar una llamada', privacidad: 'nuestra privacidad' };


  /* 1. CREAR EL BOTÓN Y EL PANEL ------------------------------------------
     Este HTML es fijo y nuestro; lo que escribe la gente o el servidor entra
     más abajo con textContent. */
  const raiz = document.createElement('div');
  raiz.className = 'hanna';
  raiz.innerHTML = `
    <button class="hanna__abrir" type="button" aria-expanded="false" aria-controls="hanna-panel">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5h16v11H10l-5 4v-4H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
      <span class="hanna__etiqueta"><span class="hanna__largo">Habla con </span>Hanna</span>
    </button>
    <div class="hanna__panel" id="hanna-panel" role="dialog" aria-labelledby="hanna-titulo" hidden>
      <div class="hanna__cabeza">
        <h2 class="hanna__titulo" id="hanna-titulo">Hanna <span>asistente con IA de Sinsajo Creators</span></h2>
        <button class="hanna__cerrar" type="button" aria-label="Cerrar el chat">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </button>
      </div>
      <div class="hanna__mensajes" role="log" aria-live="polite" aria-label="Conversación" tabindex="0"></div>
      <div class="hanna__rapidas" role="group" aria-label="Preguntas rápidas"></div>
      <form class="hanna__form">
        <label class="sr-only" for="hanna-texto">Tu mensaje para Hanna</label>
        <input class="hanna__texto" id="hanna-texto" type="text" maxlength="600" autocomplete="off" enterkeyhint="send" placeholder="Escribe tu mensaje">
        <button class="hanna__enviar" type="submit">Enviar</button>
      </form>
      <p class="hanna__aviso">Es una IA y puede equivocarse. La cafetería es de demostración: no toma pedidos ni cobra. La conversación se guarda; no escribas datos sensibles.
        <a href="aviso-legal.html#privacidad" target="_blank" rel="noopener">Ver privacidad<span class="sr-only"> (se abre en otra pestaña)</span></a></p>
    </div>`;

  const q = (sel) => raiz.querySelector(sel);
  const abrirBtn = q('.hanna__abrir');
  const panel = q('.hanna__panel');
  const cerrarBtn = q('.hanna__cerrar');
  const mensajes = q('.hanna__mensajes');
  const rapidas = q('.hanna__rapidas');
  const form = q('.hanna__form');
  const entrada = q('.hanna__texto');
  const enviarBtn = q('.hanna__enviar');

  const historial = [];           // solo en memoria: no usamos almacenamiento del navegador
  let ocupado = false;
  let terminado = false;


  /* 2. PINTAR MENSAJES ---------------------------------------------------- */
  // Agrega el texto al elemento; solo las direcciones https y los correos se vuelven enlaces.
  function conEnlaces(el, texto) {
    texto.split(/(https:\/\/[^\s<>"'()\[\]]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/).forEach((trozo, i) => {
      if (i % 2 === 0) { el.append(trozo); return; }               // append() de una cadena = texto plano
      const [, url, cola] = trozo.match(/^(.*?)([.,;:!?*_]*)$/);   // el punto final no es parte del enlace
      const pagina = url.match(PAGINA);
      el.append(enlace(url.startsWith('https:') ? url : `mailto:${url}`, pagina ? CORTOS[pagina[1]] : url), cola);
    });
  }

  function enlace(href, texto) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = texto;
    if (href.startsWith('https:')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    return a;
  }

  // quien: 'bot' o 'yo'. Devuelve el globo para poder agregarle cosas.
  function agregar(quien, texto) {
    const globo = document.createElement('div');
    globo.className = `hanna__msg hanna__msg--${quien}`;
    const autor = document.createElement('span');
    autor.className = 'sr-only';
    autor.textContent = quien === 'bot' ? 'Hanna: ' : 'Tú: ';
    globo.append(autor);
    conEnlaces(globo, texto);
    mensajes.append(globo);
    // De una respuesta larga se ve primero el principio.
    mensajes.scrollTop = quien === 'bot' ? globo.offsetTop - 12 : mensajes.scrollHeight;
    return globo;
  }

  agregar('bot', SALUDO);
  PREGUNTAS.forEach((texto) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hanna__rapida';
    b.textContent = texto;
    b.addEventListener('click', () => enviar(texto));
    rapidas.append(b);
  });
  const contacto = enlace(CONTACTO, 'Hablar con Sinsajo');
  contacto.className = 'hanna__rapida';
  contacto.insertAdjacentHTML('beforeend', '<span class="sr-only"> (se abre en otra pestaña)</span>');
  rapidas.append(contacto);


  /* 3. HABLAR CON EL SERVIDOR ---------------------------------------------
     Se envía la conversación y llega { message, endOfConversation? }.
     Con error 429 también llega un message amable. */
  async function enviar(texto) {
    texto = texto.trim();
    if (!texto || ocupado || terminado) return;
    ocupado = true;
    enviarBtn.disabled = true;
    rapidas.hidden = true;
    entrada.value = '';
    entrada.focus();
    agregar('yo', texto);
    historial.push({ role: 'user', content: texto });

    const espera = document.createElement('p');
    espera.className = 'hanna__espera';
    espera.textContent = 'Hanna está escribiendo…';
    mensajes.append(espera);
    mensajes.scrollTop = mensajes.scrollHeight;

    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: historial.slice(-20), pageLanguage: 'es', contexto: 'cafeteria' }),
        signal: AbortSignal.timeout?.(45000),             // Safari 15 no lo trae: allí espera sin límite
      });
      const data = await res.json();
      if (typeof data.message !== 'string' || !data.message) throw new Error('sin respuesta');
      espera.remove();
      agregar('bot', data.message);
      // Si no hubo respuesta de verdad (429), la pregunta sale del historial para no repetirla después.
      if (res.ok) historial.push({ role: 'assistant', content: data.message });
      else historial.pop();
      if (data.endOfConversation) {
        terminado = true;
        cerrarBtn.focus();                                // al apagar el campo, el foco no se sale del panel
        entrada.disabled = true;
        entrada.placeholder = 'Conversación terminada';
      }
    } catch {
      historial.pop();
      espera.remove();
      const globo = agregar('bot', 'No pude responder ahora. Revisa tu conexión e inténtalo otra vez, o escríbenos a ');
      globo.append(enlace(`mailto:${CORREO}`, CORREO), '.');
      mensajes.scrollTop = mensajes.scrollHeight;
    }
    ocupado = false;
    enviarBtn.disabled = terminado;
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); enviar(entrada.value); });


  /* 4. ABRIR Y CERRAR ----------------------------------------------------- */
  const movil = matchMedia('(max-width: 600px)');
  const fondo = () => document.querySelectorAll('body > .skip, body > header, body > main, body > footer');

  // En el celular el panel ocupa casi todo: el fondo no se toca ni se desplaza.
  function bloquearFondo(si) {
    document.documentElement.classList.toggle('hanna-sin-scroll', si);
    fondo().forEach((el) => { el.inert = si; });
    si ? panel.setAttribute('aria-modal', 'true') : panel.removeAttribute('aria-modal');
  }

  // Con el teclado abierto la parte visible es más chica: el panel se ajusta a ella.
  function ajustarAlTeclado() {
    const v = window.visualViewport;
    if (!v) return;
    panel.style.setProperty('--vv-alto', v.height + 'px');
    panel.style.setProperty('--vv-abajo', Math.max(0, innerHeight - v.height - v.offsetTop) + 'px');
  }
  window.visualViewport?.addEventListener('resize', ajustarAlTeclado);
  window.visualViewport?.addEventListener('scroll', ajustarAlTeclado);

  function abrir() {
    panel.hidden = false;
    raiz.classList.add('is-abierto');
    abrirBtn.setAttribute('aria-expanded', 'true');
    ajustarAlTeclado();
    bloquearFondo(movil.matches);
    entrada.focus({ preventScroll: true });
  }

  function cerrar() {
    panel.hidden = true;
    raiz.classList.remove('is-abierto');
    abrirBtn.setAttribute('aria-expanded', 'false');
    bloquearFondo(false);
    abrirBtn.focus({ preventScroll: true });
    revisar();
  }

  abrirBtn.addEventListener('click', () => (panel.hidden ? abrir() : cerrar()));
  cerrarBtn.addEventListener('click', cerrar);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) cerrar(); });
  movil.addEventListener('change', () => { if (!panel.hidden) bloquearFondo(movil.matches); });
  // La rueda del mouse sobre el panel no mueve la página de atrás.
  panel.addEventListener('wheel', (e) => {
    if (!mensajes.contains(e.target) || mensajes.scrollHeight <= mensajes.clientHeight) e.preventDefault();
  }, { passive: false });


  /* 5. EL BOTÓN SE APARTA CUANDO ESTORBA ----------------------------------
     Si debajo del botón hay texto, un botón, un enlace o el anillo de carga, se esconde
     (sigue disponible con el teclado) y vuelve cuando el rincón queda libre. */
  document.body.append(raiz);
  document.documentElement.classList.add('hanna-activa');   // deja un hueco al final del pie

  const controles = document.querySelectorAll('main a, main button, main .ring, main .cue__line, footer a');
  const conTexto = new Set();
  document.querySelectorAll('main, footer').forEach((zona) => {
    const nodos = document.createTreeWalker(zona, NodeFilter.SHOW_TEXT);
    for (let n = nodos.nextNode(); n; n = nodos.nextNode()) {
      if (n.textContent.trim() && !n.parentElement.closest('.sr-only, [hidden]')) conTexto.add(n.parentElement);
    }
  });

  const visible = (el) => !el.checkVisibility || el.checkVisibility({ opacityProperty: true, visibilityProperty: true });

  function hayChoque() {
    const m = 6;                                              // margen alrededor del botón
    const z = {
      left: abrirBtn.offsetLeft - m, top: abrirBtn.offsetTop - m,
      right: abrirBtn.offsetLeft + abrirBtn.offsetWidth + m, bottom: abrirBtn.offsetTop + abrirBtn.offsetHeight + m,
    };
    const cruza = (r) => r.width > 0 && r.left < z.right && r.right > z.left && r.top < z.bottom && r.bottom > z.top;
    for (const el of controles) if (cruza(el.getBoundingClientRect()) && visible(el)) return true;
    // En los textos miramos las líneas reales, no la caja del párrafo (que suele ser más ancha).
    const rango = document.createRange();
    for (const el of conTexto) {
      if (!cruza(el.getBoundingClientRect()) || !visible(el)) continue;
      for (const nodo of el.childNodes) {
        if (nodo.nodeType !== 3 || !nodo.textContent.trim()) continue;
        rango.selectNodeContents(nodo);
        if ([...rango.getClientRects()].some(cruza)) return true;
      }
    }
    return false;
  }

  let pendiente = false;
  let despues = [];
  function revisar() {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      pendiente = false;
      if (!panel.hidden) return;
      raiz.classList.toggle('is-esquivando', hayChoque());
    });
  }
  // Las escenas terminan de moverse un poco después del último scroll: miramos otra vez.
  function revisarYLuego() {
    revisar();
    despues.forEach(clearTimeout);
    despues = [250, 700].map((ms) => setTimeout(revisar, ms));
  }
  document.addEventListener('scroll', revisarYLuego, { passive: true, capture: true });   // capture: también el carrusel
  document.addEventListener('transitionend', revisar, { passive: true });
  document.addEventListener('click', revisarYLuego);
  addEventListener('resize', revisarYLuego);
  addEventListener('load', revisarYLuego);
  revisarYLuego();
  setTimeout(revisar, 1600);                                  // el texto del hero entra durante el primer segundo
})();
