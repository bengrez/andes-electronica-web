/* Común a todas las páginas: botón de tema (alterna claro y oscuro y lo recuerda) y página actual en la barra. */
(function () {
  "use strict";
  var d = document.documentElement, b = document.querySelector(".tema");
  // ancho de la barra de desplazamiento, para anclar el selector de idioma al borde de la ventana (base.css, .idioma)
  function sb() { d.style.setProperty("--sb", (innerWidth - d.clientWidth) + "px"); }
  sb(); addEventListener("resize", sb); addEventListener("load", sb);
  if (b) {
    // botón redondo con un símbolo (2026-10-30): una luna para pasar a oscuro, un sol para pasar a claro
    var LUNA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
    var SOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
    var rotular = function () {
      var claro = d.getAttribute("data-tema") === "claro", texto = claro ? "Cambiar a tema oscuro" : "Cambiar a tema claro";
      b.innerHTML = claro ? LUNA : SOL; b.setAttribute("aria-label", texto); b.title = texto;
    };
    b.addEventListener("click", function () {
      var t = d.getAttribute("data-tema") === "claro" ? "oscuro" : "claro";
      d.setAttribute("data-tema", t);
      try { localStorage.setItem("tema", t); } catch (e) {}
      rotular();
    });
    rotular();
  }
})();
/* Inicio (Benjamin, 2026-11-02): la barra queda fija y el logo parte grande y se achica mientras entra el mapa. --k va
   de 0 (arriba de todo) a 1 (el mapa llega arriba); lo usan base.css (tamaño del logo, fondo de la barra) y el texto
   del mapa, que aparece a medida que entra. Ligado al scroll, no es una animación por sí misma. */
(function () {
  "use strict";
  var portada = document.querySelector(".cordillera");
  if (!portada) return;
  var d = document.documentElement, pedido = false, ultimo = -1;
  function poner() {
    pedido = false;
    // hasta que el mapa llega arriba: el borde superior de .recorrido, que sube bajo la portada (base.css, --solape-mapa)
    var mapa = portada.nextElementSibling, fin = mapa && mapa.classList.contains("recorrido")
      ? mapa.getBoundingClientRect().top + scrollY : portada.offsetHeight;
    var k = Math.min(1, Math.max(0, scrollY / Math.max(1, fin)));
    k = Math.round(k * 1000) / 1000;
    if (k !== ultimo) { ultimo = k; d.style.setProperty("--k", String(k)); }
    mudar(k);
  }
  /* «Andes Electrónica» es el mismo título de la portada, que viaja y se achica hasta su lugar en el mapa (Benjamin,
     2026-11-02: «es el mismo, sólo que mutó»). Para que no salte con la rueda del mouse (el scroll pinta antes que este
     código), el viaje lo hace una copia fija (.h1-viajero), que sólo existe entre k = 0 y k = 1:
     - arriba de todo (k = 0) se ve el h1 real;
     - durante el viaje, la copia fija (aria-hidden), interpolada entre el lugar del h1 y el del mapa;
     - con el mapa arriba (k = 1), el texto del mapa (.mapa-marca), que va fijo con el mapa sin depender de JS.
     Sólo en escritorio y sin movimiento reducido. */
  var h1 = portada.querySelector("h1"), lugar = document.querySelector(".mapa-marca");
  var activo = h1 && lugar && matchMedia("(min-width: 47.51rem) and (prefers-reduced-motion: no-preference)");
  var base = null, copia = null, fase = "";
  function medirBase() {                          // lugar y tamaño del h1 en el documento
    if (!activo || !activo.matches) { base = null; fijarFase(""); d.classList.remove("h1-viaja"); return; }
    var r = h1.getBoundingClientRect();
    base = { x: r.left, y: r.top + scrollY, fs: parseFloat(getComputedStyle(h1).fontSize) };
    if (!copia) {
      copia = document.createElement("div"); copia.className = "h1-viajero"; copia.setAttribute("aria-hidden", "true");
      copia.textContent = h1.textContent; document.body.appendChild(copia);
    }
    copia.style.fontSize = base.fs + "px";
    d.classList.add("h1-viaja");
  }
  function fijarFase(f) {                        // "arriba" | "viaje" | "mapa"
    if (f === fase) return; fase = f;
    d.classList.toggle("h1-en-viaje", f === "viaje");
    d.classList.toggle("h1-en-mapa", f === "mapa");
  }
  function mudar(k) {
    if (!base) return;
    if (k <= 0) { fijarFase("arriba"); return; }
    if (k >= 1) { fijarFase("mapa"); return; }
    fijarFase("viaje");
    var L = lugar.getBoundingClientRect(), esc = parseFloat(getComputedStyle(lugar).fontSize) / base.fs;
    var x = base.x + (L.left - base.x) * k, y = (base.y - scrollY) + (L.top - (base.y - scrollY)) * k, s = 1 + (esc - 1) * k;
    copia.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" + s.toFixed(4) + ")";
  }
  if (activo) {
    var rehacer = function () { medirBase(); ultimo = -1; poner(); };
    if (activo.addEventListener) activo.addEventListener("change", rehacer);
    addEventListener("load", rehacer);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(rehacer);
    medirBase();
  }
  addEventListener("scroll", function () { if (!pedido) { pedido = true; requestAnimationFrame(poner); } }, { passive: true });
  addEventListener("resize", function () { if (activo) medirBase(); ultimo = -1; poner(); });
  poner();
})();

/* Portada en dos tiempos (Benjamin, 2026-12-14): al cargar se ven el título, la bajada y las cumbres; el primer gesto de
   bajar (rueda, toque o teclado) no mueve la página: muestra la frase «Electrónica a la altura de Chile…» con su eje de
   altitud y, después, la flecha para bajar. Los gestos siguientes ya bajan. Si la página carga más abajo, o se usa la
   barra de desplazamiento, se muestra de una. Sólo en escritorio y sin movimiento reducido (base.css, --revela).
   Embudo hacia Av Pág (Benjamin, 2026-12-17: «hacer un funnel de todas las acciones del usuario a una primera activación
   del botón avanzar página, una vez»): ese primer gesto, sea cual sea, vale por una pulsación de Av Pág y nada más. La
   ráfaga que lo sigue (inercia del trackpad, más muescas, la tecla sostenida) se traga hasta que se calma, para que la
   página no salte al mapa. Pasada esa vez, todo vuelve a etapas.js.
   Guía (mismo pedido): un aviso que recomienda recorrer la página con Av Pág (en Mac, fn + ↓). Es un botón: hace lo mismo
   que la tecla. Aparece al cargar la portada, antes incluso de la frase «De Arica a Punta Arenas…» y de la montaña
   (Benjamin, 17-dic, cuarta vuelta; antes, a los 0,5 s del primer gesto, y antes de eso al acabar la cima o al mover el
   mouse): sale a los 1,2 s de cargar; si el primer gesto llega antes, a los 0,5 s de él. Al aparecer, su tecla se hunde.
   Se va al dejar la portada. */
(function () {
  "use strict";
  var d = document.documentElement, portada = document.querySelector(".cordillera");
  if (!portada) return;
  if (!matchMedia("(min-width: 47.51rem) and (prefers-reduced-motion: no-preference)").matches) { d.classList.add("portada-revelada"); return; }
  var revelada = scrollY > 5;
  if (revelada) d.classList.add("portada-revelada");

  // la guía
  var mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var guia = document.createElement("button");
  guia.type = "button"; guia.className = "guia-avpag";
  guia.innerHTML = (mac ? "<kbd>fn</kbd><kbd>↓</kbd>" : "<kbd>Av Pág</kbd>") +
    "<span>para recorrer la página</span>";
  guia.setAttribute("aria-label", mac ? "Recorre la página con fn y flecha abajo" : "Recorre la página con la tecla Avanzar página");
  portada.appendChild(guia);
  var vista = false, hundir = 0, ANTES_MONTANA = 500;
  function pulsar() { if (!vista) return; guia.classList.add("pulsada"); clearTimeout(hundir); hundir = setTimeout(function () { guia.classList.remove("pulsada"); }, 260); }
  function mostrar() { if (!vista && scrollY < innerHeight * 0.15) { vista = true; guia.classList.add("visible"); setTimeout(pulsar, 900); } }
  addEventListener("scroll", function () { guia.classList.toggle("fuera", scrollY > innerHeight * 0.15); }, { passive: true });
  // el botón hace lo mismo que la tecla: una pulsación sintética de Av Pág (la atrapa el embudo o etapas.js)
  guia.addEventListener("click", function () {
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "PageDown", code: "PageDown", bubbles: true, cancelable: true }));
  });
  addEventListener("keydown", function (e) { if (e.key === "PageDown" && !e.repeat) pulsar(); }, true);

  // el embudo
  var op = { passive: false, capture: true }, tocY = null, hasta = 0, tope = 0;
  function tragar(e) { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); }
  function abajo(e) { return /^(ArrowDown|PageDown|End| )$/.test(e.key) && !e.shiftKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || ""); }
  function revelar(e) {
    if (e) tragar(e);
    revelada = true; d.classList.add("portada-revelada");
    setTimeout(mostrar, ANTES_MONTANA);
    var ahora = performance.now(); hasta = ahora + 900; tope = ahora + 2500;
  }
  function calmo() {   // terminó la vez: se sueltan los gestos
    if (!revelada || performance.now() < hasta) return false;
    ["wheel", "touchstart", "touchmove", "keydown"].forEach(function (n, i) { removeEventListener(n, [rueda, toque0, toque, tecla][i], op); });
    removeEventListener("scroll", desplazo);
    return true;
  }
  function rueda(e) {
    if (calmo()) return;
    if (!revelada) { if (e.deltaY > 0) revelar(e); return; }
    tragar(e); hasta = Math.min(tope, Math.max(hasta, performance.now() + 250));   // la inercia del trackpad alarga la espera
  }
  function toque0(e) { tocY = e.touches[0].clientY; }
  function toque(e) {
    if (calmo()) return;
    if (!revelada) { if (tocY !== null && tocY - e.touches[0].clientY > 8) revelar(e); return; }
    tragar(e);
  }
  function tecla(e) {
    if (calmo() || !abajo(e)) return;
    if (!revelada) revelar(e); else tragar(e);
  }
  function desplazo() { if (!revelada && scrollY > 5) revelar(); }   // la barra de desplazamiento: se muestra de una
  if (!revelada) {
    setTimeout(mostrar, 1200);
    addEventListener("wheel", rueda, op); addEventListener("touchstart", toque0, op); addEventListener("touchmove", toque, op);
    addEventListener("keydown", tecla, op); addEventListener("scroll", desplazo, { passive: true });
  }
})();

/* Telemetría sobre el mapa de Chile de la portada (Benjamin, 2026-12-14: «al iniciar la animación de la altura ... que
   aparezcan las ciudades más importantes de Chile, su carretera Panamericana y puntos moviéndose. La idea es relacionar
   la marca con telemetría»). Con el primer gesto de bajar (.portada-revelada), la Ruta 5 se traza de norte a sur, las
   ciudades se encienden a su paso y luego unos vehículos la recorren. Misma proyección que img/cono-sur-*.png
   (equirectangular a 36° S; norte -16,5°, sur -56,2°, oeste -77,5°, este -52°). Trazado aproximado por localidades. */
(function () {
  "use strict";
  var caja = document.querySelector(".chile-fondo"), d = document.documentElement;
  if (!caja || getComputedStyle(caja).display === "none") return;
  var ANCHO = 728, ALTO = 1400, LAT0 = -16.5, LAT1 = -56.2, LON0 = -77.5, LON1 = -52;
  function xy(lat, lon) { return [(lon - LON0) / (LON1 - LON0) * ANCHO, (LAT0 - lat) / (LAT0 - LAT1) * ALTO]; }
  var RUTA = [[-18.48,-70.31],[-19.6,-70.0],[-20.26,-69.79],[-21.65,-69.55],[-22.6,-69.75],[-23.45,-70.15],[-24.25,-70.3],[-25.4,-70.25],
    [-26.35,-70.55],[-27.37,-70.33],[-28.57,-70.76],[-29.9,-71.25],[-30.6,-71.4],[-31.9,-71.5],[-32.79,-71.2],[-33.45,-70.67],[-34.17,-70.74],
    [-34.98,-71.24],[-35.43,-71.66],[-36.61,-72.1],[-37.47,-72.35],[-38.74,-72.6],[-39.8,-72.75],[-40.57,-73.14],[-41.47,-72.94],
    [-41.79,-73.43],[-42.48,-73.76],[-43.12,-73.62]];
  // sutil (Benjamin, 14-dic: «demasiada información»): sólo cinco ciudades y cuatro vehículos
  // [nombre, lat, lon, tipo, lon de la costa más occidental a esa latitud]: el nombre va justo al oeste de la costa
  var CIUDADES = [["Arica",-18.48,-70.31,0,-70.35],["Antofagasta",-23.65,-70.4,0,-70.6],["Santiago",-33.45,-70.67,2,-71.7],["Puerto Montt",-41.47,-72.94,0,-74.0],
    ["Punta Arenas",-53.16,-70.92,0,-74.6]];
  var NS = "http://www.w3.org/2000/svg";
  function el(n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; }
  var svg = el("svg", { "class": "chile-telemetria", viewBox: "0 0 " + ANCHO + " " + ALTO, preserveAspectRatio: "none", "aria-hidden": "true" });
  var ruta = el("polyline", { "class": "ruta5", points: RUTA.map(function (p) { return xy(p[0], p[1]).join(","); }).join(" ") });
  svg.appendChild(ruta);
  var ciudades = CIUDADES.map(function (c) {
    var p = xy(c[1], c[2]), g = el("g", { "class": "ciudad" + (c[3] === 2 ? " capital" : ""), transform: "translate(" + p[0].toFixed(1) + " " + p[1].toFixed(1) + ")" });
    g.appendChild(el("circle", { r: c[3] === 2 ? 7 : 5 }));
    // el nombre va fuera de Chile, al oeste de su costa, con una guía corta hasta el punto (no se monta sobre el mapa)
    var gx = xy(c[1], c[4])[0] - 10 - p[0];   // pegado a su ubicación: justo al oeste de la costa (Benjamin, 14-dic)
    g.appendChild(el("line", { "class": "guia", x1: gx + 6, y1: 0, x2: -8, y2: 0 }));
    var t = el("text", { x: gx, y: 7 }); t.textContent = c[0]; g.appendChild(t);
    svg.appendChild(g); return { g: g, y: p[1] };
  });
  // latido de la red (Benjamin, 14-dic): cada 5 s las ciudades laten una tras otra, de norte a sur, con un anillo suave
  var anillos = [];
  caja.appendChild(svg);
  // las etiquetas de Arica y Punta Arenas pasan a ser parte de la telemetría
  [].forEach.call(caja.querySelectorAll(".chile-punto"), function (p) { p.hidden = true; });
  var largo = ruta.getTotalLength();
  ruta.style.strokeDasharray = largo; ruta.style.strokeDashoffset = largo;
  ciudades.forEach(function (c, n) { c.p = xy(CIUDADES[n][1], CIUDADES[n][2]); });
  var t0 = 0, proximo = 0, LATIDO = 5000, PASO = 260;
  function cuadro(ahora) {
    if (!d.classList.contains("portada-revelada")) { requestAnimationFrame(cuadro); return; }
    if (!t0) { t0 = ahora; proximo = ahora + 2400; svg.classList.add("activa"); }
    var p = Math.min(1, Math.max(0, (ahora - t0 - 250) / 2000)), e = 1 - Math.pow(1 - p, 3);   // la ruta se traza de norte a sur
    ruta.style.strokeDashoffset = (largo * (1 - e)).toFixed(1);
    var frente = ruta.getPointAtLength(largo * e).y;
    ciudades.forEach(function (c) { c.g.classList.toggle("encendida", c.y <= frente + 4 || p >= 1); });
    if (ahora >= proximo) {
      ciudades.forEach(function (c, n) { anillos.push({ c: c, t0: ahora + n * PASO, e: null }); });
      proximo = ahora + LATIDO;
    }
    anillos = anillos.filter(function (a) {
      var f = (ahora - a.t0) / 1400; if (f < 0) return true;
      if (!a.e) { a.e = el("circle", { "class": "ping", cx: a.c.p[0].toFixed(1), cy: a.c.p[1].toFixed(1), r: 5 }); svg.appendChild(a.e); a.c.g.classList.add("late"); }
      if (f >= 1) { a.e.remove(); a.c.g.classList.remove("late"); return false; }
      a.e.setAttribute("r", (5 + 20 * f).toFixed(1)); a.e.style.opacity = (0.7 * (1 - f) * (1 - f)).toFixed(3); return true;
    });
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
})();

/* Los dibujos de las tarjetas del panorama se descomponen al pasar el mouse (Benjamin, 2026-12-14): cada pieza recibe
   un desplazamiento hacia afuera, proporcional a su distancia del centro del dibujo, y un giro leve que alterna. */
addEventListener("load", function () {
  "use strict";
  [].forEach.call(document.querySelectorAll(".haceres svg.arte"), function (svg) {
    [].forEach.call(svg.children, function (pieza, n) {
      var b; try { b = pieza.getBBox(); } catch (e) { return; }
      var cx = b.x + b.width / 2 - 50, cy = b.y + b.height / 2 - 50, d = Math.hypot(cx, cy) || 1;
      var k = 7 + Math.min(d, 40) / 40 * 9;   // de 7 a 16 unidades del dibujo (100 de ancho); 14-dic: «un poco más exagerada» (antes 3 a 8)
      var esc = svg.getBoundingClientRect().width / 100 || 1;
      pieza.style.setProperty("--dx", (cx / d * k * esc).toFixed(1) + "px");
      pieza.style.setProperty("--dy", (cy / d * k * esc).toFixed(1) + "px");
      pieza.style.setProperty("--giro", ((n % 2 ? 1 : -1) * (10 + (n * 7) % 17)) + "deg");   // de 10 a 26° (antes 4 a 12)
      pieza.style.setProperty("--escala", n % 3 === 0 ? "1.12" : n % 3 === 1 ? ".9" : "1.04");   // y cada pieza cambia un poco de tamaño
    });
  });
});

// estrellas sólo sobre las montañas (Benjamin, 14-dic): el borde inferior del mapa 3D en pantalla corta la capa de
// estrellas (base.css, body::before); más abajo, el grano de la página
(function () {
  // 14-dic, segunda vuelta: sólo sobre las cumbres del inicio; en «Cada viaje llega a SACEL» ya no hay estrellas,
  // así que el corte es el borde inferior de la portada (.cordillera), más un 30 % de pantalla para que el inicio quede entero con estrellas
  var mapa = document.querySelector(".cordillera"); if (!mapa) return;
  var raiz = document.documentElement, pedido = false;
  function poner() { pedido = false; raiz.style.setProperty("--limite-estrellas", Math.round(mapa.getBoundingClientRect().bottom + innerHeight * 0.3) + "px"); }
  function pedir() { if (!pedido) { pedido = true; requestAnimationFrame(poner); } }
  addEventListener("scroll", pedir, { passive: true }); addEventListener("resize", pedir); poner();
})();

/* SACEL marcado en el texto corrido (Benjamin, 2026-12-17: «cambia el font (color y bold) cada vez que aparezca SACEL en
   algún párrafo de texto»): cada «SACEL» de un párrafo, ítem o nota pasa a <span class="marca-sacel"> (base.css: negrita
   y cobre). No se tocan títulos, enlaces, botones ni la barra de navegación, ni lo que ya está marcado. */
(function () {
  "use strict";
  var RE = /\bSACEL\b/, nodos = [];
  var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
    if (!RE.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
    var p = n.parentElement;
    if (!p || p.closest("a, button, h1, h2, h3, h4, h5, h6, .marca-sacel, svg, script, style, title, nav, .barra, .boton, [aria-hidden='true']")) return NodeFilter.FILTER_REJECT;
    return p.closest("p, li, small, dd, figcaption, blockquote, td") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
  } });
  while (w.nextNode()) nodos.push(w.currentNode);
  nodos.forEach(function (n) {
    var f = document.createDocumentFragment();
    n.nodeValue.split(/(\bSACEL\b)/).forEach(function (t) {
      if (t === "SACEL") { var s = document.createElement("span"); s.className = "marca-sacel"; s.textContent = t; f.appendChild(s); }
      else if (t) f.appendChild(document.createTextNode(t));
    });
    n.parentNode.replaceChild(f, n);
  });
})();

/* Botón «siguiente vista» (Benjamin, 2026-12-18: «a lo largo de la página inicial, agrégale un botón para saltar
   directamente a la siguiente vista; que sea minimalista y esté en el centro inferior de cada vista»). Una flecha fija al
   pie de la pantalla que salta al comienzo de la vista siguiente (cada sección con data-etapas: el mapa, Productos, la
   casona, los clientes y el contacto), sin pasar por las paradas de la vista actual (Benjamin, 18-dic: «el botón debe
   llevar a la siguiente vista, no a la siguiente animación de la secuencia»); con la animación de etapas.js. Reemplaza a
   la flecha de la portada (.bajar). En la portada aparece con la frase; se oculta al final de la página. Sólo en el inicio. */
(function () {
  "use strict";
  var d = document.documentElement;
  if (!document.querySelector(".cordillera")) return;
  var b = document.createElement("button");
  b.type = "button"; b.className = "siguiente-vista"; b.setAttribute("aria-label", "Ir a la siguiente vista");
  b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5"/></svg>';
  document.body.appendChild(b);
  d.classList.add("con-siguiente");
  var vistas = [].slice.call(document.querySelectorAll("[data-etapas]")), quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function inicio(c) {                             // donde la vista queda fija arriba (como etapas.js)
    var f = c.querySelector("[data-fijo]") || c.firstElementChild;
    return c.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(f).top) || 0);
  }
  b.addEventListener("click", function () {
    var max = d.scrollHeight - innerHeight, y = scrollY, destino = max;
    for (var i = 0; i < vistas.length; i++) { var v = Math.max(0, Math.min(max, inicio(vistas[i]))); if (v > y + 4) { destino = v; break; } }
    if (window.EtapasIr && !quieto) window.EtapasIr(destino, 1800); else scrollTo(0, destino);
  });
  var pedido = false;
  function poner() { pedido = false; b.classList.toggle("al-final", scrollY >= d.scrollHeight - innerHeight - 4); }
  addEventListener("scroll", function () { if (!pedido) { pedido = true; requestAnimationFrame(poner); } }, { passive: true });
  addEventListener("resize", poner); poner();
})();

/* Submenú de página (.subnav, Benjamin, 2026-12-18: Productos y servicios): marca la sección que ocupa la parte alta de
   la pantalla. Sin dependencias; sin JS el submenú igual funciona como enlaces. */
(function () {
  "use strict";
  var nav = document.querySelector(".subnav");
  if (!nav) return;
  var enlaces = [].slice.call(nav.querySelectorAll('a[href^="#"]')), secciones = enlaces.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  var pedido = false, raiz = document.documentElement, barra = document.querySelector(".barra");
  function medir() {   // la barra es fija sólo en escritorio: el submenú va bajo ella
    var fija = barra && getComputedStyle(barra).position === "sticky", alto = fija ? barra.offsetHeight : 0;
    raiz.style.setProperty("--alto-barra", alto + "px");
    raiz.style.setProperty("--tope-subnav", (alto + nav.offsetHeight) + "px");
  }
  function marcar() {
    pedido = false;
    var linea = nav.getBoundingClientRect().bottom + innerHeight * 0.25, actual = -1;
    secciones.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= linea) actual = i; });
    enlaces.forEach(function (a, i) { if (i === actual) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }
  addEventListener("scroll", function () { if (!pedido) { pedido = true; requestAnimationFrame(marcar); } }, { passive: true });
  addEventListener("resize", function () { medir(); marcar(); }); medir(); marcar();
  if (document.fonts) document.fonts.ready.then(medir);
})();
