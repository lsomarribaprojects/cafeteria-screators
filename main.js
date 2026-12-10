/* ==========================================================================
   CAFETERÍA S-CREATORS · Comportamiento
   Un regalo de Sinsajo Creators para sus estudiantes.

   Índice
   0. Utilidades
   1. Encabezado que se vuelve sólido (y claro sobre las secciones crema)
   2. Hero: el video avanza con el scroll ("scrub")
        2a. Textos divididos en palabras
        2b. Bandas de texto (opacidad y entrada según el scroll)
        2c. Cargar el video como Blob con anillo de progreso
        2d. Saltos controlados + interpolación suave (requestAnimationFrame)
        2e. Activar / desactivar según "reducir movimiento"
   3. Carrusel del menú (3b. horario de hoy)
   4. Revelado al entrar en pantalla y parallax
   ========================================================================== */
(() => {
  'use strict';

  /* 0. UTILIDADES -------------------------------------------------------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const root = document.documentElement;

  // smoothstep: una rampa suave de 0 a 1 entre e0 y e1 (sin "escalón" en los extremos).
  const smoothstep = (p, e0, e1) => {
    const t = clamp((p - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Preferencia del sistema "reducir movimiento". La consultamos en vivo, no solo al cargar.
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');


  /* 1. ENCABEZADO -------------------------------------------------------- */
  const header = $('.site-header');
  const hero = $('.hero');
  const navCta = $('#nav-cta');                       // el botón "Cómo llegar" del encabezado
  const lightSections = $$('.menu, .full');           // secciones de fondo crema
  let headerSolid = null;
  let headerLight = null;

  function updateHeader() {
    // Sólido cuando el hero ya salió por arriba de la pantalla.
    const solid = hero.getBoundingClientRect().bottom <= header.offsetHeight + 1;   // +1: margen por decimales de píxel
    // Claro cuando la franja del encabezado está sobre el carrusel o la carta.
    const y = header.offsetHeight / 2;
    const light = solid && lightSections.some((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= y && r.bottom > y;
    });
    if (solid !== headerSolid || light !== headerLight) {          // escribimos en el DOM solo si algo cambió
      headerSolid = solid;
      headerLight = light;
      header.classList.toggle('is-solid', solid);
      header.classList.toggle('on-light', light);
      // El botón cambia de piel para no ser igual al del hero: contorno sobre el video,
      // crema sobre fondo oscuro y oscuro sobre fondo crema.
      navCta.classList.remove('btn--ghost', 'btn--light', 'btn--dark');
      navCta.classList.add(!solid ? 'btn--ghost' : light ? 'btn--dark' : 'btn--light');
    }
  }


  /* 2. HERO -------------------------------------------------------------- */
  const stage = $('.hero__stage');
  const video = $('#hero-video');
  const ring = $('.ring__bar');
  const ringEl = $('.ring');

  /* 2a. Dividimos los títulos en palabras (<span class="w">) para animarlas una por una.
     Para lectores de pantalla dejamos el texto completo en un span oculto visualmente. */
  function splitWords(el) {
    const total = el.textContent.trim().split(/\s+/).length;
    let n = 0;
    const walk = (node) => {
      const frag = document.createDocumentFragment();
      node.childNodes.forEach((ch) => {
        if (ch.nodeType === 3) {                              // texto
          ch.textContent.split(/(\s+)/).forEach((tok) => {
            if (!tok) return;
            if (/^\s+$/.test(tok)) { frag.append(' '); return; }
            const w = document.createElement('span');
            w.className = 'w';
            w.style.setProperty('--th', ((n++ / total) * 0.45).toFixed(3)); // umbral: cuándo entra esta palabra
            w.textContent = tok;
            frag.append(w);
          });
        } else if (ch.nodeType === 1) {                       // elemento (<em>, <br>)
          const c = ch.cloneNode(false);
          c.append(walk(ch));
          frag.append(c);
        }
      });
      return frag;
    };
    const plain = el.textContent.trim().replace(/\s+/g, ' ');
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    visual.append(walk(el));
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = plain;
    el.textContent = '';
    el.append(sr, visual);
  }
  $$('[data-split]').forEach(splitWords);

  /* 2b. Bandas de texto. Cada una vive en un tramo [from, to] del progreso (0 a 1). */
  const bands = $$('.band').map((el) => ({
    el,
    a: parseFloat(el.dataset.from),
    b: parseFloat(el.dataset.to),
    op: -1, k: -1,                       // últimos valores escritos (para no tocar el DOM de más)
  }));

  let loadK = 0;                          // la primera banda se arma sola al cargar (rampa por tiempo)

  function updateBands(p) {
    const last = bands.length - 1;
    bands.forEach((bd, i) => {
      const { a, b, el } = bd;
      const f = Math.min(0.02, (b - a) / 3);                  // largo de las rampas (0.02 = unos 8vh)
      let op = smoothstep(p, a, a + f) * (1 - smoothstep(p, b - f, b));
      if (i === 0) op = 1 - smoothstep(p, b - f, b);          // la primera abre ya visible
      if (i === last) op = smoothstep(p, a, a + f);           // la última se queda en el reposo final
      op = Math.round(op * 100) / 100;
      if (op !== bd.op) {
        bd.op = op;
        el.style.opacity = op;
        el.style.pointerEvents = op > 0.5 ? 'auto' : 'none';
      }
      // --k: cuánto "armado" está el texto (0 a 1); lo usa el CSS para animar cada palabra.
      let k = clamp((p - a) / Math.min(0.03, (b - a) * 0.35), 0, 1);
      if (i === 0) k = Math.max(k, loadK);
      if (Math.abs(k - bd.k) > 0.008 || ((k === 0 || k === 1) && k !== bd.k)) {
        bd.k = k;
        el.style.setProperty('--k', k.toFixed(3));
      }
    });
  }

  // Mapeo por tramos: el plano general (hasta el corte) ocupa el 42% del scroll; el primer plano y el
  // final ocupan el resto. Así el ritmo no se acelera después del fundido. El tiempo se lee de video.duration.
  const SPLIT_P = 0.42;
  const CUT_T = 6.42;                   // segundo del video donde ocurre el fundido entre planos
  function timeAt(p) {
    const dur = video.duration;
    if (!dur) return 0;
    return p < SPLIT_P ? (p / SPLIT_P) * CUT_T : CUT_T + ((p - SPLIT_P) / (1 - SPLIT_P)) * (dur - CUT_T);
  }

  // Progreso del scroll dentro del hero: 0 arriba, 1 al llegar al reposo final.
  function heroProgress() {
    const r = hero.getBoundingClientRect();
    const range = r.height - stage.offsetHeight;
    return range > 0 ? clamp(-r.top / range, 0, 1) : 0;
  }

  /* 2c. Cargar el video como Blob.
     Muchos servidores no admiten descargas parciales (HTTP Range) y sin eso el video
     no se deja "saltar" de un tiempo a otro. Bajándolo completo a memoria funciona en todos lados. */
  // En un celular la diferencia de nitidez se nota mucho menos que la diferencia de peso:
  // la copia de 720p son unos 3 MB en vez de 8 (menos datos, menos memoria y el video aparece antes).
  // "bytes" es el tamaño aproximado: respaldo para el anillo si el servidor no envía Content-Length.
  const VIDEO_GRANDE = { url: 'assets/hero-scrub.mp4', bytes: 8370000 };
  const VIDEO_CELULAR = { url: 'assets/hero-scrub-720.mp4', bytes: 3175229 };
  let videoFile = VIDEO_GRANDE;
  let heroStarted = false;

  async function loadHeroBlob() {
    const ctrl = new AbortController();
    let watchdog = setTimeout(() => ctrl.abort(), 20000);    // si pasan 20 s sin datos, se aborta y queda el póster
    const res = await fetch(videoFile.url, { priority: 'low', signal: ctrl.signal });
    if (!res.ok) throw new Error('video ' + res.status);
    const total = Number(res.headers.get('Content-Length')) || videoFile.bytes;
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0, lastRing = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      clearTimeout(watchdog);
      watchdog = setTimeout(() => ctrl.abort(), 20000);
      chunks.push(value);
      got += value.length;
      const now = performance.now();
      if (now - lastRing > 100) {                            // el anillo se actualiza ~10 veces por segundo
        lastRing = now;
        ring.style.setProperty('--ld', Math.round(126 * (1 - Math.min(1, got / total))));
      }
    }
    clearTimeout(watchdog);
    ring.style.setProperty('--ld', 0);
    video.src = URL.createObjectURL(new Blob(chunks, { type: 'video/mp4' }));
    video.load();
    video.addEventListener('canplay', () => {
      requestSeek(timeAt(shown));                          // caer justo en la posición actual del scroll
      stage.classList.add('video-ready');                    // el CSS funde el video sobre el póster
    }, { once: true });
  }

  function initHeroOnce() {
    if (heroStarted) return;
    heroStarted = true;
    // Ahorro de datos activado: no se baja el video; queda el póster.
    if (navigator.connection && navigator.connection.saveData) {
      stage.classList.add('video-failed');
      ringEl.style.opacity = 0;
      return;
    }
    // El archivo se elige una sola vez, aquí: girar el teléfono no vuelve a descargar nada.
    if (matchMedia('(max-width: 600px)').matches) videoFile = VIDEO_CELULAR;
    // Primero gana el póster (ya está en el HTML); el video se pide después, con prioridad baja.
    // Un reintento a los 1,5 s si la descarga falla (red móvil inestable); si vuelve a fallar, queda el póster.
    loadHeroBlob()
      .catch(() => new Promise((r) => setTimeout(r, 1500)).then(loadHeroBlob))
      .catch(() => {
      stage.classList.add('video-failed');                   // la página sigue completa sobre el póster
      ringEl.style.opacity = 0;
    });
  }

  /* 2d. Saltos controlados: nunca escribimos currentTime mientras un salto anterior sigue en curso.
     Si llegan varios pedidos, nos quedamos solo con el más nuevo. */
  let seekBusy = false;
  let pendingTime = null;

  function requestSeek(t) {
    if (!video.duration) return;
    t = clamp(t, 0, video.duration - 0.05);   // pedir exactamente el final deja a veces un cuadro negro
    if (seekBusy) { pendingTime = t; return; }
    seekBusy = true;
    video.currentTime = t;
  }
  video.addEventListener('seeked', () => {
    seekBusy = false;
    if (pendingTime !== null) { const t = pendingTime; pendingTime = null; requestSeek(t); }
  });
  video.addEventListener('error', () => { seekBusy = false; pendingTime = null; });

  // Interpolación: "shown" persigue a "target" suavemente; el bucle descansa cuando converge.
  let target = 0, shown = 0, rafId = null, lastTick = 0;
  let heroOnScreen = true;
  let scrubOn = false;

  function tick(now) {
    const dt = Math.min(100, now - (lastTick || now));
    lastTick = now;
    const k = 0.16;                                           // suavizado por cuadro a 60 fps
    shown += (target - shown) * (1 - Math.pow(1 - k, dt / 16.667));
    if (Math.abs(target - shown) < 0.0005) { shown = target; rafId = null; lastTick = 0; }
    else rafId = requestAnimationFrame(tick);
    requestSeek(timeAt(shown));
    updateBands(shown);
  }

  function onScroll() {
    target = heroProgress();
    if (rafId === null && heroOnScreen) rafId = requestAnimationFrame(tick);
  }

  // El bucle no corre mientras el hero está fuera de pantalla.
  new IntersectionObserver(([e]) => { heroOnScreen = e.isIntersecting; if (heroOnScreen && scrubOn) onScroll(); }).observe(hero);

  // Si alguien llega con Tab a un botón de la banda final (aún invisible), lo llevamos al reposo final.
  // 'instant' ignora el scroll suave del CSS: el foco no se queda esperando a un botón sin ver.
  $('.band--final').addEventListener('focusin', () => {
    if (!root.classList.contains('scrub-on') || heroProgress() > 0.8) return;
    window.scrollTo({ top: hero.offsetTop + hero.offsetHeight - stage.offsetHeight, behavior: 'instant' });
  });
  // Lo mismo con "Ver el menú" (banda de la marca): si el hero ya pasó el inicio, volvemos arriba.
  $('.band--brand').addEventListener('focusin', () => {
    if (!root.classList.contains('scrub-on') || heroProgress() <= 0.15) return;
    window.scrollTo({ top: hero.offsetTop, behavior: 'instant' });
  });

  /* 2e. Activar o desactivar el scrub según la preferencia de movimiento. */
  function enableScrub() {
    if (scrubOn) return;
    scrubOn = true;
    root.classList.add('scrub-on');
    initHeroOnce();
    addEventListener('scroll', onScroll, { passive: true });
    bands.forEach((b) => { b.op = -1; b.k = -1; });
    shown = target = heroProgress();
    updateBands(shown);
    // Rampa de armado de la primera banda: de 0 a 1 en ~1.1 s, para que el hero abra con texto.
    const t0 = performance.now();
    const loadTick = (now) => {
      loadK = smoothstep(now - t0, 0, 1100);
      updateBands(shown);
      if (loadK < 1) requestAnimationFrame(loadTick);
    };
    requestAnimationFrame(loadTick);
    onScroll();
  }

  function disableScrub() {
    if (!scrubOn) return;
    scrubOn = false;
    root.classList.remove('scrub-on');
    removeEventListener('scroll', onScroll);
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    // Quitamos los estilos que escribió el scrub para que el modo estático se vea limpio.
    bands.forEach(({ el }) => { el.style.opacity = ''; el.style.pointerEvents = ''; el.style.removeProperty('--k'); });
    $$('.reveal').forEach((el) => el.classList.add('is-in'));
  }

  function applyHeroMode() { reduceMQ.matches ? disableScrub() : enableScrub(); }
  reduceMQ.addEventListener('change', applyHeroMode);
  applyHeroMode();   // (el <head> ya puso .scrub-on para evitar un parpadeo; enableScrub() la deja coherente)

  // Encabezado: al hacer scroll o cambiar el tamaño de la ventana.
  let headerRaf = false;
  const onScrollHeader = () => {
    if (headerRaf) return;
    headerRaf = true;
    requestAnimationFrame(() => { headerRaf = false; updateHeader(); });
  };
  addEventListener('scroll', onScrollHeader, { passive: true });
  addEventListener('resize', () => { onScrollHeader(); if (scrubOn) onScroll(); });
  updateHeader();


  /* 3. CARRUSEL ----------------------------------------------------------
     La pista es un contenedor con scroll horizontal y scroll-snap (CSS). Aquí solo agregamos:
     tarjeta activa, texto que cambia, flechas, puntos, teclado y arrastre con el mouse. */
  const track = $('#track');
  const allCards = $$('.card', track);
  let cards = allCards.filter((c) => c.dataset.cat === 'bebidas');   // las visibles (empieza en Bebidas)
  const switchBtns = $$('.seg');
  const info = $('#info');
  const dotsBox = $('#dots');
  const prevBtn = $('#prev');
  const nextBtn = $('#next');
  const switchBox = $('.carousel__switch');
  let active = -1;
  let infoTimer = null;
  let want = null;          // tarjeta a la que va el scroll suave en curso (para encadenar clics rápidos)
  let wantTimer = null;
  let swapTimer = null;     // temporizador del cambio de categoría

  // Un punto (botón) por tarjeta visible. Se rehacen al cambiar de categoría.
  let dots = [];
  function buildDots() {
    dotsBox.textContent = '';
    dots = cards.map((card, i) => {
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'dot';
      d.setAttribute('aria-label', `Ver ${card.dataset.name}`);
      d.addEventListener('click', () => goTo(i));
      dotsBox.append(d);
      return d;
    });
    cards.forEach((c, i) => c.setAttribute('aria-label', `${c.dataset.name}, ${i + 1} de ${cards.length}`));
  }

  // Posición de scroll en la que una tarjeta queda centrada (en móvil y en escritorio).
  const posOf = (card) => card.offsetLeft + card.offsetWidth / 2 - track.clientWidth / 2;

  // Índice de la tarjeta más cercana a su sitio.
  function nearest() {
    let best = 0, dist = Infinity;
    cards.forEach((c, i) => {
      const d = Math.abs(posOf(c) - track.scrollLeft);
      if (d < dist) { dist = d; best = i; }
    });
    return best;
  }

  // Durante un scroll suave `active` todavía no llegó a su destino: los clics y teclas que llegan
  // en ese momento parten de `want` (el destino pedido), así que 3 clics seguidos avanzan 3 tarjetas.
  const current = () => (want ?? active);
  const clearWant = () => { want = null; };

  function goTo(i) {
    i = clamp(i, 0, cards.length - 1);
    const left = posOf(cards[i]);
    clearTimeout(wantTimer);
    if (Math.abs(left - track.scrollLeft) < 1) { want = null; return; }   // ya está ahí: no hay scroll ni 'scrollend'
    want = i;
    wantTimer = setTimeout(clearWant, 400);   // respaldo si el navegador no emite 'scrollend'
    track.scrollTo({ left, behavior: reduceMQ.matches ? 'auto' : 'smooth' });
  }
  track.addEventListener('scrollend', () => { clearTimeout(wantTimer); want = null; });

  // Bebidas | Postres: la pastilla se desliza al instante; la pista sale con un fundido, se cambian
  // las tarjetas y la nueva categoría entra desde la derecha.
  function setCategory(cat) {
    switchBtns.forEach((b) => {
      const on = b.dataset.cat === cat;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    switchBox.dataset.on = cat;
    const swap = () => {
      allCards.forEach((c) => { c.hidden = c.dataset.cat !== cat; });
      cards = allCards.filter((c) => !c.hidden);
      buildDots();
      active = -1;
      want = null;
      track.scrollTo({ left: posOf(cards[0]), behavior: 'auto' });
      setActive(0, reduceMQ.matches);
    };
    clearTimeout(swapTimer);
    if (reduceMQ.matches) { swap(); return; }
    track.classList.add('is-leaving');
    swapTimer = setTimeout(() => {
      swap();
      track.classList.remove('is-leaving');
      track.classList.add('is-entering');      // posición de partida (opacidad 0, 16px a la derecha), sin transición
      void track.offsetWidth;                  // forzamos el cálculo para que el navegador la tome
      track.classList.remove('is-entering');   // y de ahí viaja a su sitio con la transición del CSS
    }, 120);
  }
  switchBtns.forEach((b) => b.addEventListener('click', () => setCategory(b.dataset.cat)));

  // Cambia el texto con un fundido: sale, se reemplaza, entra.
  function setInfo(card, instant) {
    const apply = () => {
      $('#info-name').textContent = card.dataset.name;
      $('#info-desc').textContent = card.dataset.desc;
      $('#info-price').textContent = card.dataset.price;
      info.classList.remove('is-out');
    };
    clearTimeout(infoTimer);
    if (instant || reduceMQ.matches) { apply(); return; }
    info.classList.add('is-out');
    infoTimer = setTimeout(apply, 120);
  }

  function setActive(i, instant) {
    if (i === active) return;
    active = i;
    cards.forEach((c, n) => c.classList.toggle('is-active', n === i));
    dots.forEach((d, n) => (n === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
    prevBtn.setAttribute('aria-disabled', String(i === 0));
    nextBtn.setAttribute('aria-disabled', String(i === cards.length - 1));
    setInfo(cards[i], instant);
  }

  let trackRaf = false;
  track.addEventListener('scroll', () => {
    if (trackRaf) return;
    trackRaf = true;
    requestAnimationFrame(() => { trackRaf = false; setActive(nearest()); });
    if (want !== null) { clearTimeout(wantTimer); wantTimer = setTimeout(clearWant, 150); }   // sigue moviéndose: seguimos esperando
  }, { passive: true });

  prevBtn.addEventListener('click', () => goTo(current() - 1));
  nextBtn.addEventListener('click', () => goTo(current() + 1));

  // Teclado: flechas, Inicio y Fin cuando la pista tiene el foco.
  track.addEventListener('keydown', (e) => {
    const map = { ArrowLeft: current() - 1, ArrowRight: current() + 1, Home: 0, End: cards.length - 1 };
    if (!(e.key in map)) return;
    e.preventDefault();
    goTo(map[e.key]);
  });

  // Arrastre con el mouse (en pantallas táctiles el navegador ya hace el swipe solo).
  let dragging = false, startX = 0, startLeft = 0;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dragging = true;
    startX = e.clientX;
    startLeft = track.scrollLeft;
    track.classList.add('is-dragging');            // apaga el imán mientras se arrastra
    track.setPointerCapture(e.pointerId);
  });
  track.addEventListener('pointermove', (e) => {
    if (dragging) track.scrollLeft = startLeft - (e.clientX - startX);
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove('is-dragging');
    goTo(nearest());                               // al soltar, imantar a la tarjeta más cercana
  };
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);

  // Estado inicial: solo Bebidas, primera tarjeta en su sitio y su texto.
  allCards.forEach((c) => { c.hidden = c.dataset.cat !== 'bebidas'; });
  buildDots();
  goTo(0);
  setActive(0, true);
  addEventListener('resize', () => goTo(active));


  /* 3b. Horario de hoy bajo "Abrir en el mapa" (sábado y domingo abren a las 8:00). */
  const hoursMini = $('#hours-mini');
  const weekend = [0, 6].includes(new Date().getDay());
  hoursMini.textContent = weekend ? 'Hoy: 8:00 a 15:00' : 'Hoy: 7:00 a 19:00';


  /* 4. REVELADO Y PARALLAX ----------------------------------------------- */
  // Los elementos .reveal aparecen cuando entran en pantalla (el CSS hace la animación).
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); revealIO.unobserve(e.target); }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach((el) => revealIO.observe(el));

  // Parallax leve de la foto del salón: la imagen se desplaza un poco más lento que la página.
  const salon = $('.salon__frame');
  const salonImg = $('.salon__img');
  let salonVisible = false, salonRaf = false, lastPy = null;

  function updateParallax() {
    salonRaf = false;
    if (!salonVisible || reduceMQ.matches) return;
    const r = salon.getBoundingClientRect();
    const vh = window.innerHeight;
    const t = clamp((r.top + r.height / 2) / (vh + r.height) , 0, 1);   // 0 = arriba de la pantalla, 1 = abajo
    const py = (-16 + t * 16).toFixed(2);                                  // entre -16% y 0% de la altura de la imagen
    if (py !== lastPy) { lastPy = py; salonImg.style.setProperty('--py', py + '%'); }
  }
  new IntersectionObserver(([e]) => { salonVisible = e.isIntersecting; updateParallax(); }).observe(salon);
  addEventListener('scroll', () => {
    if (salonVisible && !salonRaf) { salonRaf = true; requestAnimationFrame(updateParallax); }
  }, { passive: true });
})();
