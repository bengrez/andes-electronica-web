/* Productos y servicios del inicio (Benjamin, 2026-11-09, plan aprobado). El mismo hilo que el mapa: la escena avanza en 4 fases
   (una por paso de la rueda, flecha o AvPág; etapas.js da las muescas y la transición corre sola):
   0) Qué es un tacógrafo (Benjamin, 2026-12-18: «una sección extra antes de Hecho en Andes para describir qué es un
      tacógrafo»; después: «no quiero agregar una subsección extra»): una parada sin número, con un párrafo de entrada
      (.prod-intro) que se pliega al llegar a la fase 1. El tacógrafo cerrado, de frente, y bajo él el registro de un día
      que se va trazando sobre los tramos de conducción y descanso; cada vez que se completa, se le suma encima otra
      variable: velocidad, consumo de combustible, aceleración y presión de frenos. Al pasar a la fase 1 el equipo se abre.
      Internamente es A de 0 a 1; las fases de antes siguen midiendo a = A − 1;
   1) Hecho en Andes: el tacógrafo 3D de Productos, abierto («Por dentro», taco-inicio.js; Benjamin, 15-dic), que se
      cierra y gira de frente hacia la fase 2. Mientras el modelo no llega, o en el celular, un despiece plano en el que
      la placa pasa de v.1 a v.4 (antes: una fila «v.1 · v.2 · v.3 · v.4» y, por un rato, el taco en líneas);
   2) Lo que se conecta: la SmartCard y el display cuelgan del taco, con pulsos de cobre;
   3) En sintonía con SACEL: el tacógrafo y sus periféricos entran al primer bus. Luego aparece la flota en una columna
      y la nube de SACEL. Los datos suben (cobre) y el firmware baja (tinta).
   Texto a la izquierda: la fase activa se destaca y despliega su texto. En el celular (con movimiento), la escena va bajo
   el título y recorre sola las fases en bucle; con movimiento reducido, quieta en la fase 3. */
(function () {
  "use strict";
  var rec = document.querySelector(".prod-recorrido"), sec = rec && rec.querySelector(".prod-relato");
  var esc = sec && sec.querySelector(".prod-escena"), capa = esc && esc.querySelector(".prod-capa");
  if (!rec || !sec || !esc || !capa || !capa.getContext) return;
  var fases = [].slice.call(sec.querySelectorAll(".prod-fases li"));
  var elTaco = esc.querySelector(".esc-taco"), elSC = esc.querySelector(".esc-smartcard"), elDi = esc.querySelector(".esc-display"),
      elBus = esc.querySelector(".esc-bus"), elVer = esc.querySelector(".esc-version");
  var mqVivo = matchMedia("(min-width: 47.51rem) and (prefers-reduced-motion: no-preference)");
  var mqMov = matchMedia("(prefers-reduced-motion: no-preference)");
  var N = 3, DUR = 1.6, DUR_FLOTA = 2.6, A = 0, a = 0, raf = 0, tPrev = 0, visible = false, faseVisible = -1;
  var NB = 7, flota = [];

  // la flota: copias del bus, sin ids
  var svgBus = elBus && elBus.querySelector("svg");
  for (var i = 0; i < NB - 1 && svgBus; i++) {
    var d = document.createElement("div"); d.className = "esc esc-bus esc-copia";
    var s = svgBus.cloneNode(true); [].forEach.call(s.querySelectorAll("[id]"), function (n) { n.removeAttribute("id"); });
    var t = s.querySelector("title"); if (t) t.remove(); var df = s.querySelector("defs"); if (df) df.remove();
    s.removeAttribute("aria-labelledby"); s.setAttribute("aria-hidden", "true");
    d.appendChild(s); esc.insertBefore(d, capa); flota.push(d);
  }

  // 2 tarjetas más detrás de la principal (2.5D): escala, corrimiento (en anchos de la tarjeta), opacidad y desfase
  var TARJETAS = [{ s: 0.82, dx: 0.14, dy: -0.22, op: 0.5, d: 0.1 }, { s: 0.66, dx: 0.26, dy: -0.4, op: 0.3, d: 0.2 }], tarjetas = [];
  var svgSC = elSC && elSC.querySelector("svg");
  TARJETAS.forEach(function () {
    if (!svgSC) return;
    var d = document.createElement("div"); d.className = "esc esc-smartcard esc-copia";
    var s = svgSC.cloneNode(true); [].forEach.call(s.querySelectorAll("[id]"), function (n) { n.removeAttribute("id"); });
    var t = s.querySelector("title"); if (t) t.remove(); var df = s.querySelector("defs"); if (df) df.remove();
    s.removeAttribute("aria-labelledby"); s.setAttribute("aria-hidden", "true");
    d.appendChild(s); esc.insertBefore(d, elSC); tarjetas.push(d);
  });

  var COL = {};
  function colores() {
    var claro = document.documentElement.getAttribute("data-tema") === "claro";
    COL = { claro: claro, nube: claro ? ["255,255,255", "232,235,241", "170,176,192"] : ["196,204,226", "130,140,170", "40,48,80"], nubeA: claro ? 1 : 0.85,
            cobre: claro ? "184,112,42" : "246,196,138", tinta: claro ? "0,16,79" : "242,237,227", texto: claro ? "rgba(0,16,79,.75)" : "rgba(242,237,227,.75)" };
    var cs = getComputedStyle(document.documentElement);
    COL.pagina = cs.getPropertyValue("--pagina").trim() || (claro ? "#ebeeec" : "#01030f");
    COL.pagina2 = cs.getPropertyValue("--pagina-2").trim() || COL.pagina;
    COL.lado = claro ? "#c9cfd5" : "#2a2e3a";
  }
  function cl(x) { return Math.max(0, Math.min(1, x)); }
  function suave(x) { x = cl(x); return x * x * (3 - 2 * x); }
  function k(a, d, h) { return suave((a - d) / (h - d)); }
  function lerp(p, q, t) { return p + (q - p) * t; }
  function acel(u) { return (Math.exp(4 * u) - 1) / (Math.exp(4) - 1); }

  // la nube de SACEL, igual a la del mapa
  var COPOS = [[-18, 5, 7], [-11, 0, 10], [-3, -5, 12], [6, -6, 10], [12, 0, 10], [19, 5, 7.5], [-8, 6, 9], [3, 5, 10], [12, 7, 8], [-1, 0, 11]];
  function nube(c, x, y, s, brillo) {
    var a0 = c.globalAlpha;
    c.save(); c.translate(x, y); c.scale(s, s);
    COPOS.forEach(function (q) {
      var r = q[2], g = c.createRadialGradient(q[0] - r * 0.2, q[1] - r * 0.3, 0, q[0], q[1], r);
      g.addColorStop(0, "rgba(" + COL.nube[0] + ",.97)"); g.addColorStop(0.62, "rgba(" + COL.nube[0] + ",.92)");
      g.addColorStop(0.86, "rgba(" + COL.nube[1] + ",.55)"); g.addColorStop(1, "rgba(" + COL.nube[1] + ",0)");
      c.globalAlpha = a0 * COL.nubeA; c.fillStyle = g; c.beginPath(); c.arc(q[0], q[1], r, 0, 7); c.fill();
    });
    c.globalAlpha = a0;
    for (var i = 0; i < 4; i++) {
      var hb = 3 + [3, 6, 4, 7][i] * (0.55 + 0.45 * brillo);
      c.fillStyle = "rgba(" + COL.cobre + "," + (0.5 + 0.5 * brillo).toFixed(3) + ")"; c.fillRect(-8 + i * 4.6, 7 - hb, 3, hb);
    }
    c.fillStyle = COL.texto; c.font = "600 15.75px 'Plex Mono', monospace"; c.textAlign = "right"; c.textBaseline = "middle";
    c.fillText("SACEL", -26, 2);
    c.restore();
  }
  function pulso(c, x, y, al, rgb) {
    var g = c.createRadialGradient(x, y, 0, x, y, 6);
    g.addColorStop(0, "rgba(" + (rgb || COL.cobre) + "," + (0.95 * al).toFixed(3) + ")"); g.addColorStop(1, "rgba(" + (rgb || COL.cobre) + ",0)");
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill();
  }
  function linea(c, p, q, al) {
    if (al <= 0.01) return;
    c.save(); c.globalAlpha = al; c.strokeStyle = "rgba(" + COL.tinta + ",.3)"; c.setLineDash([2, 5]); c.lineWidth = 1;
    c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); c.restore();
  }
  function rotulo(c, txt, x, y, al) {
    if (al <= 0.01) return;
    c.save(); c.globalAlpha = al; c.font = "500 10.5px 'Plex Mono', monospace"; c.fillStyle = COL.texto; c.textAlign = "left"; c.textBaseline = "middle";
    c.fillText(txt, x, y); c.restore();
  }
  function poner(el, x, y, w, op) {
    if (!el) return;
    el.style.left = x.toFixed(1) + "px"; el.style.top = y.toFixed(1) + "px"; el.style.width = w.toFixed(1) + "px";
    el.style.opacity = op.toFixed(3); el.style.visibility = op > 0.01 ? "visible" : "hidden";
  }

  if (elVer) elVer.innerHTML = 'Tacógrafo v.<span class="num">4</span>';
  var elNum = elVer && elVer.querySelector(".num");

  // el texto en una matriz de 7 filas de puntos, con una letra de 5 × 7 propia (sólo los signos que se usan)
  var LETRA = {"0": "01110100011001110101110011000101110", "1": "00100011000010000100001000010001110", "2": "01110100010000100010001000100011111", "3": "11110000010000101110000010000111110", "4": "00010001100101010010111110001000010", "5": "11111100001111000001000011000101110", "6": "00110010001000011110100011000101110", "7": "11111000010001000100010000100001000", "8": "01110100011000101110100011000101110", "9": "01110100011000101111000010001001100", "k": "10000100001001010100110001010010010", "m": "00000000001101010101101011010110101", "h": "10000100001011011001100011000110001", "/": "00001000100001000100010000100010000", "c": "00000000000111010000100001000101110", "o": "00000000000111010001100011000101110", "n": "00000000001011011001100011000110001", "d": "00001000010110110011100011000101111", "u": "00000000001000110001100011001101101", "i": "00100000000110000100001000010001110", "ó": "00010001000111010001100011000101110", "r": "00000000001011011001100001000010000", "t": "01000010001110001000010000100100110", "M": "10001110111010110101100011000110001", "R": "11110100011000111110101001001010001", "j": "00010000000011000010000101001001100", "a": "00000000000111000001011111000101111", "s": "00000000000111110000011100000111110", ".": "00000000000000000000000000110001100", ":": "00000011000110000000011000110000000", "·": "00000000000000001100011000000000000", " ": "00000000000000000000000000000000000"};
  var cacheMatriz = {};
  function matriz(txt) {
    if (cacheMatriz[txt]) return cacheMatriz[txt];
    var ancho = txt.length * 6, px = new Uint8Array(ancho * 7);
    for (var n = 0; n < txt.length; n++) {
      var g = LETRA[txt[n]] || LETRA[" "];
      for (var y = 0; y < 7; y++) for (var x = 0; x < 5; x++) px[y * ancho + n * 6 + x] = g.charCodeAt(y * 5 + x) === 49 ? 1 : 0;
    }
    if (Object.keys(cacheMatriz).length > 40) cacheMatriz = {};
    return (cacheMatriz[txt] = { px: px, ancho: ancho });
  }

  // ─── el despiece plano (Benjamin, 15-dic: opción 1, en vez del taco en líneas). El mismo dibujo del taco de la fase 2,
  // en capas: la caja (frente, tapa y lado) se levanta; abajo quedan la placa (en cobre, lo que cambia) y, en la bandeja,
  // las baterías y la impresora. La placa pasa de v.1 a v.4 (de muchas piezas sueltas a pocas integradas) y el título
  // sigue el número. Hacia la fase 2 la caja baja, la vista se aplana y se funde con el dibujo plano.
  // Unidades del viewBox del taco (500 × 190): x a lo ancho (0–464), h en altura (0–126), z en profundidad (0–1).
  var PLACAS = [
    [[14, .1, 56, .28, 9], [84, .12, 36, .2, 7], [130, .1, 36, .22, 7], [178, .12, 62, .26, 9], [252, .1, 46, .28, 11], [312, .14, 44, .22, 7], [368, .1, 40, .26, 8],
     [22, .54, 46, .26, 7], [80, .5, 36, .18, 6], [128, .56, 54, .26, 8], [196, .52, 36, .22, 6], [244, .56, 64, .3, 10], [322, .52, 40, .26, 8], [378, .56, 36, .22, 7],
     [130, .86, 10, .08, 12], [180, .86, 10, .08, 12], [230, .86, 10, .08, 12], [280, .86, 10, .08, 12]],
    [[24, .14, 64, .3, 8], [106, .14, 46, .24, 6], [170, .1, 76, .34, 10], [266, .14, 56, .28, 8], [342, .12, 60, .3, 9],
     [34, .6, 56, .24, 6], [110, .58, 84, .28, 8], [214, .6, 46, .24, 6], [278, .58, 66, .3, 10], [362, .6, 40, .22, 7],
     [160, .88, 10, .07, 11], [220, .88, 10, .07, 11], [280, .88, 10, .07, 11]],
    [[34, .18, 86, .38, 8], [146, .16, 56, .28, 6], [232, .14, 92, .4, 10], [348, .18, 50, .3, 7],
     [56, .66, 66, .24, 6], [168, .64, 48, .22, 5], [262, .66, 78, .24, 6], [200, .88, 10, .07, 10], [250, .88, 10, .07, 10]],
    [[60, .24, 66, .38, 6], [150, .3, 36, .18, 4], [226, .2, 104, .42, 8], [356, .24, 40, .28, 6], [82, .7, 36, .16, 4], [140, .7, 36, .16, 4]]
  ];
  var CONECTORES = [[18, .9, 76, .08, 7], [354, .9, 74, .08, 7]];
  function despiece(c, ox0, oy0, s, ex, al, n, prev, f) {
    if (al <= 0.01) return;
    var dvx = lerp(22, 120, ex), dvy = lerp(-14, -112, ex), ox = ox0 - s * ex * 55, oy = oy0 + s * ex * 150;
    function P(x, h, z) { return [ox + s * (8 + x + z * dvx), oy + s * (178 - h + z * dvy)]; }
    function cara(p, relleno, ra, trazo, ta, lw) {
      c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (var i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); c.closePath();
      if (relleno && ra > 0) { c.globalAlpha = al * ra; c.fillStyle = relleno; c.fill(); }
      if (trazo && ta > 0) { c.globalAlpha = al * ta; c.strokeStyle = trazo; c.lineWidth = lw; c.stroke(); }
    }
    function caja(x, w, z0, z1, h0, h1, e) {        // caras visibles: frente, lado derecho y tapa
      cara([P(x, h0, z0), P(x + w, h0, z0), P(x + w, h1, z0), P(x, h1, z0)], e.frente, e.fa, e.trazo, e.ta, e.lw);
      cara([P(x + w, h0, z0), P(x + w, h0, z1), P(x + w, h1, z1), P(x + w, h1, z0)], e.lado, e.la, e.trazo, e.ta, e.lw);
      cara([P(x, h1, z0), P(x + w, h1, z0), P(x + w, h1, z1), P(x, h1, z1)], e.tapa, e.pa, e.trazo, e.ta, e.lw);
    }
    var tinta = "rgba(" + COL.tinta + ",1)", cobre = "rgba(" + COL.cobre + ",1)";
    var suelto = { frente: COL.pagina, fa: 0.9, lado: COL.lado, la: 0.9, tapa: COL.pagina2, pa: 0.9, trazo: tinta, ta: 0.55, lw: 0.9 };
    c.save(); c.lineJoin = "round";
    // la bandeja y lo que va en ella
    var hM = ex * 40;
    caja(0, 464, 0, 1, 0, 20, { frente: COL.pagina, fa: 0.9, lado: COL.lado, la: 0.9, tapa: COL.pagina2, pa: 0.6, trazo: tinta, ta: 0.45, lw: 0.9 });
    caja(290, 160, 0.02, 0.34, 20 + hM, 64 + hM, suelto);              // impresora, detrás de la ranura del frente
    caja(30, 170, 0.5, 0.9, 20 + hM, 50 + hM, suelto);                // baterías de respaldo
    // la placa, que sube y cambia de versión
    var hP = 70 + ex * 125;
    caja(6, 452, 0.03, 0.97, hP, hP + 4, { frente: COL.pagina, fa: 0.95, lado: COL.pagina, la: 0.95, tapa: COL.pagina, pa: 0.95, trazo: cobre, ta: 0.95, lw: 1.1 });
    caja(6, 452, 0.03, 0.97, hP, hP + 4, { tapa: cobre, pa: 0.07, ta: 0 });
    var sup = hP + 4;
    [[prev, 1 - f], [n, f]].forEach(function (v) {
      if (v[1] <= 0.01 || v[0] < 0) return;
      var pz = PLACAS[v[0]], a0 = al; al = a0 * v[1];
      c.globalAlpha = al * 0.55; c.strokeStyle = cobre; c.lineWidth = 1; c.beginPath();
      for (var i = 0; i < pz.length - 1; i++) {                      // pistas en L entre una pieza y la siguiente
        var p = pz[i], q = pz[i + 1], a1 = P(6 + p[0] + p[2] / 2, sup, p[1] + p[3] / 2), b1 = P(6 + q[0] + q[2] / 2, sup, p[1] + p[3] / 2), c1 = P(6 + q[0] + q[2] / 2, sup, q[1] + q[3] / 2);
        c.moveTo(a1[0], a1[1]); c.lineTo(b1[0], b1[1]); c.lineTo(c1[0], c1[1]);
      }
      c.stroke();
      pz.concat(CONECTORES).forEach(function (p) {
        caja(6 + p[0], p[2], p[1], p[1] + p[3], sup, sup + p[4] * (0.4 + 0.6 * ex), { frente: COL.pagina, fa: 1, lado: COL.pagina, la: 1, tapa: COL.pagina, pa: 1, trazo: cobre, ta: 0.9, lw: 0.9 });
      });
      al = a0;
    });
    // la caja: frente, tapa y lado, como el dibujo plano; se levanta
    var hC = ex * 335;
    caja(0, 464, 0, 1, hC, hC + 126, { frente: COL.pagina, fa: 0.96, lado: COL.lado, la: 0.96, tapa: COL.pagina2, pa: 0.96, trazo: tinta, ta: 1, lw: 1.3 });
    function rect(x, y, w, h) { var p = P(x - 8, hC + 178 - y, 0), q = P(x - 8 + w, hC + 178 - y - h, 0); c.rect(p[0], p[1], q[0] - p[0], q[1] - p[1]); }
    c.globalAlpha = al; c.strokeStyle = tinta; c.lineWidth = 1; c.beginPath();
    rect(22, 66, 62, 98); rect(108, 70, 140, 76); rect(300, 64, 160, 104);
    for (var b = 0; b < 5; b++) rect(262, 70 + b * 19, 22, 13);
    c.stroke();
    // rótulos a la izquierda, cuando la caja ya está arriba
    var r = cl((ex - 0.7) / 0.3) * al;
    if (r > 0.01) {
      c.font = "500 11px 'DM Sans', sans-serif"; c.textBaseline = "middle"; c.textAlign = "right";
      [[P(0, hC + 63, 0), "por fuera, igual desde la v.1", tinta], [P(0, hP + 2, 0.5), "por dentro, la placa cambia", cobre], [P(30, 20 + hM + 15, 0.7), "baterías e impresora", tinta]].forEach(function (q) {
        c.globalAlpha = r * 0.45; c.strokeStyle = q[2]; c.lineWidth = 0.7;
        c.beginPath(); c.moveTo(q[0][0] - 4, q[0][1]); c.lineTo(q[0][0] - 18, q[0][1]); c.stroke();
        c.globalAlpha = r; c.fillStyle = q[2]; c.fillText(q[1], q[0][0] - 22, q[0][1]);
      });
    }
    c.restore();
  }
  // la versión de la placa: v.1 → v.4 cada 1,5 s, se queda 3 s en la v.4 y vuelve a empezar; fundido de 0,4 s
  var verMostrada = 0, verT = -1;                   // verT: cuándo llegó la sección (la cuenta parte ahí)
  function versionPlaca(t, fijo, cierra) {
    if (fijo || cierra > 0.02) return [3, -1, 1];
    if (verT < 0) return [0, -1, 1];
    var u = t - verT, p = u % 9, n = Math.min(3, Math.floor(p / 1.5));
    return [n, n === 0 ? (u < 9 ? -1 : 3) : n - 1, n === 0 && u < 9 ? 1 : cl((p - n * 1.5) / 0.4)];
  }

  // las comunicaciones del equipo, en la fase 1 con el taco 3D vuelto de espaldas: una columna a la izquierda, cada una
  // con su ícono en cobre y una línea a su conector del panel trasero (las posiciones son las notas de tacografo-3d.js)
  var COMS = [["gps", "GPS", "Posición, rumbo y velocidad", [8, [-16.2, 12, 6.8], "atras"], 1], ["4g", "4G-LTE", "Cada viaje a SACEL, en línea", [8, [-54, 12, 6.8], "atras"], 1],
              ["can", "Bus CAN del vehículo", "Consumo, RPM y frenos", [8, [-6.2, -14, 4], "atras"], 1], ["usb", "Puertos seriales y USB", "Periféricos y descarga de datos", [8, [-41, -13, 5], "atras"], 1]];
  // de frente, las piezas (Benjamin, 15-dic: en vez del rótulo de la placa, «pantalla LCD, impresora, batería, etc.»);
  // textos de las notas de Productos
  var PIEZAS = [["bateria", "Paquete de baterías", "Respaldo de energía del equipo", [5, [-36, 18, -104], null], 0],
                ["placa", "Placa electrónica", "Diseño propio, rediseñada en cada versión", [4, [-10, 10, -45], null], 0],
                ["lcd", "Pantalla LCD", "Tiempos de conducción y alertas", [2, [-30.1, 6, 8], "frente"], 0],
                ["sc", "Ranura SmartCard", "El conductor se identifica", [2, [-30, -23.2, 7], "frente"], 0],
                ["impresora", "Impresora térmica", "Comprobantes que exige la normativa", [2, [47.2, -0.9, 8], "frente"], 0]];
  function icono(c, tipo, ix, y) {
    c.lineWidth = 1.3;
    if (tipo === "gps") { c.beginPath(); c.arc(ix, y - 2, 3.6, Math.PI * 0.85, Math.PI * 2.15); c.lineTo(ix, y + 6); c.closePath(); c.stroke(); c.beginPath(); c.arc(ix, y - 2, 1.2, 0, 7); c.fill(); }
    else if (tipo === "4g") { for (var b = 0; b < 4; b++) c.fillRect(ix - 6 + b * 3.4, y + 5 - (b + 1) * 2.6, 2.2, (b + 1) * 2.6); }
    else if (tipo === "can") { [1, -1].forEach(function (sg) { c.beginPath(); for (var u = -6; u <= 6; u += 0.5) { var yy = sg * Math.sin(u * 1.1) * 2.6; if (u === -6) c.moveTo(ix + u, y + yy); else c.lineTo(ix + u, y + yy); } c.stroke(); }); }
    else if (tipo === "usb") { c.strokeRect(ix - 6, y - 3.5, 12, 7); c.fillRect(ix - 3.5, y - 1.2, 2.2, 2.4); c.fillRect(ix + 1.3, y - 1.2, 2.2, 2.4); }
    else if (tipo === "lcd") { c.strokeRect(ix - 6, y - 4.5, 12, 9); c.fillRect(ix - 3.5, y - 2, 7, 1.2); c.fillRect(ix - 3.5, y + 0.6, 4.5, 1.2); }
    else if (tipo === "sc") { c.strokeRect(ix - 4.5, y - 6, 9, 12); c.strokeRect(ix - 2.5, y - 3.5, 4, 3); }
    else if (tipo === "impresora") { c.strokeRect(ix - 6, y - 2, 12, 6); c.beginPath(); c.moveTo(ix - 3.5, y - 2); c.lineTo(ix - 3.5, y - 6.5); c.lineTo(ix + 3.5, y - 6.5); c.lineTo(ix + 3.5, y - 2); c.stroke(); }
    else if (tipo === "bateria") { c.strokeRect(ix - 6, y - 3.5, 11, 7); c.fillRect(ix + 5, y - 1.5, 1.6, 3); c.fillRect(ix - 4, y - 1.5, 5, 3); }
    else { c.strokeRect(ix - 5.5, y - 5.5, 11, 11); c.fillRect(ix - 2.5, y - 2.5, 5, 5); for (var pn = -3; pn <= 3; pn += 3) { c.fillRect(ix - 8, y + pn - 0.5, 2, 1); c.fillRect(ix + 6, y + pn - 0.5, 2, 1); } }
  }
  // edad: segundos desde que aparece la columna. Un rótulo a la vez (Benjamin, 15-dic: «para direccionar la atención»,
  // y «que también vayan desapareciendo»): cada uno dura 1,6 s; entra, su línea se dibuja hasta la pieza, el punto late
  // y se va cuando llega el siguiente. El último queda hasta el giro. Con movimiento reducido se ven todos
  function columna(c, lista, xr, yc, alto, puntos, op, t, fijo, edad) {
    var paso = Math.max(34, Math.min(44, alto * 0.4)), y0 = yc - paso * (lista.length - 1) / 2;
    c.save(); c.textAlign = "right"; c.textBaseline = "middle";
    lista.forEach(function (q, j) {
      var t0 = 0.2 + j * 1.6, sale = fijo || j === lista.length - 1 ? 1 : 1 - cl((edad - t0 - 1.6) / 0.3);
      var ent = fijo ? 1 : cl((edad - t0) / 0.25) * sale, tl = fijo ? 1 : suave((edad - t0 - 0.1) / 0.45);
      var p = puntos[j], y = y0 + j * paso, ix = xr - 8, a = op * ent;
      if (a <= 0.01) return;
      if (p && tl > 0.01) {                          // línea a la pieza; tenue si la pieza todavía no mira a la cámara
        var al = op * sale * (0.25 + 0.75 * p[2]), codo = [Math.min(xr + 22, p[0] - 10), y];
        var L2 = codo[0] - xr - 2, L1 = Math.hypot(p[0] - codo[0], p[1] - codo[1]), hasta = tl * (L1 + L2), fin;
        fin = hasta < L2 ? [xr + 2 + hasta, y] : [lerp(codo[0], p[0], (hasta - L2) / (L1 || 1)), lerp(codo[1], p[1], (hasta - L2) / (L1 || 1))];
        c.globalAlpha = al * 0.75; c.strokeStyle = "rgba(" + COL.cobre + ",1)"; c.lineWidth = 1; c.setLineDash([3, 3]);
        c.beginPath(); c.moveTo(xr + 2, y); if (hasta >= L2) c.lineTo(codo[0], codo[1]); c.lineTo(fin[0], fin[1]); c.stroke(); c.setLineDash([]);
        if (tl > 0.98) {
          var pop = fijo ? 1 : 1 + 0.6 * Math.max(0, 1 - (edad - t0 - 0.55) / 0.3);   // el punto «late» al llegar
          c.globalAlpha = al; c.fillStyle = "rgba(" + COL.cobre + ",1)"; c.beginPath(); c.arc(p[0], p[1], 3 * pop, 0, 7); c.fill();
          c.globalAlpha = al * 0.5; c.lineWidth = 1; c.beginPath(); c.arc(p[0], p[1], 6 * pop, 0, 7); c.stroke();
          if (!fijo && q[4]) {                       // un pulso sale del conector (los datos)
            var f = (t * 0.35 + j * 0.27) % 1, sR = f * (L1 + L2), pp;
            pp = sR < L1 ? [lerp(p[0], codo[0], sR / L1), lerp(p[1], codo[1], sR / L1)] : [lerp(codo[0], xr + 2, (sR - L1) / (L2 || 1)), y];
            pulso(c, pp[0], pp[1], Math.sin(f * Math.PI) * al);
          }
        }
      }
      var dx = (1 - ent) * 8;                        // entra con un corrimiento corto desde la izquierda
      c.globalAlpha = a; c.strokeStyle = c.fillStyle = "rgba(" + COL.cobre + ",1)"; icono(c, q[0], ix - dx, y);
      c.fillStyle = "rgba(" + COL.tinta + ",1)"; c.font = "600 12px 'DM Sans', sans-serif"; c.fillText(q[1], ix - 12 - dx, y - 7);
      c.fillStyle = COL.texto; c.font = "400 11px 'DM Sans', sans-serif"; c.fillText(q[2], ix - 12 - dx, y + 8);
    });
    c.restore();
  }

  // la ruta H-25 en planta: puntos normalizados (0–1 en el lado mayor), largo acumulado y un marcador por fracción
  var H25P = null;
  (function () {
    var R = window.H25 && window.H25.ruta; if (!R || R.length < 2) return;
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    R.forEach(function (q) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
    var lado = Math.max(x1 - x0, y1 - y0), p = R.map(function (q) { return [(q[0] - x0) / lado, (q[1] - y0) / lado]; }), L = [0];
    for (var i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    H25P = { p: p, L: L, w: (x1 - x0) / lado, h: (y1 - y0) / lado };
  })();
  var F0 = 0.06;                                    // dónde queda el primer bus
  function escalaRuta(caja) {
    var s = Math.min((caja[2] - caja[0]) / H25P.w, (caja[3] - caja[1]) / H25P.h);
    return { s: s, x: (caja[0] + caja[2]) / 2 - H25P.w * s / 2, y: (caja[1] + caja[3]) / 2 - H25P.h * s / 2 };
  }
  function marcador(f, caja) {                       // [x, y, ángulo] a la fracción f del largo de la ruta
    var e = escalaRuta(caja), L = H25P.L, obj = (((f % 1) + 1) % 1) * L[L.length - 1], lo = 1, hi = L.length - 1;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (L[mid] < obj) lo = mid + 1; else hi = mid; }
    var a0 = H25P.p[lo - 1], a1 = H25P.p[lo], w = (obj - L[lo - 1]) / ((L[lo] - L[lo - 1]) || 1);
    return [e.x + lerp(a0[0], a1[0], w) * e.s, e.y + lerp(a0[1], a1[1], w) * e.s, Math.atan2(a1[1] - a0[1], a1[0] - a0[0])];
  }

  // ─── fase 0: el registro de un día bajo el tacógrafo cerrado. Tramos de conducción (cobre) y de descanso (tinta) que
  // se trazan de izquierda a derecha en 7,5 s. Cada 9 s se suma una variable que se traza encima de las anteriores
  // (Benjamin, 18-dic: «que las nuevas variables se sobrepongan a velocidad»): velocidad, consumo de combustible,
  // aceleración y presión de frenos; después vuelve a empezar sólo con la velocidad. Datos ilustrativos, derivados de una
  // misma velocidad para que sean coherentes entre sí ───
  var DIA = [[0, 0.21, 1], [0.21, 0.26, 0], [0.26, 0.49, 1], [0.49, 0.6, 0], [0.6, 0.83, 1], [0.83, 1, 0]], CICLO_DIA = 9;
  function velocidad(u) { return 0.62 + 0.18 * Math.sin(u * 61) + 0.1 * Math.sin(u * 173 + 1.3) + 0.05 * Math.sin(u * 407); }
  function aceleracion(u) { return Math.max(-1, Math.min(1, (0.18 * 61 * Math.cos(u * 61) + 0.1 * 173 * Math.cos(u * 173 + 1.3) * 0.5) / 18)); }
  // [nombre, valor (0–1, o −1–1 si es centrada), centrada, color, alfa, grosor, trazos]. Cada variable con su color y en
  // línea continua (Benjamin, 18-dic: «cambia el tipo de línea a color de línea, así las variables se aprecian mejor»)
  function VARIABLES() { var cl0 = COL.claro; return [
    ["velocidad", velocidad, false, COL.cobre, 1, 1.5, []],
    ["consumo de combustible", function (u) { return cl(0.2 + 0.45 * (velocidad(u) - 0.3) + 0.25 * Math.max(0, aceleracion(u))); }, false, cl0 ? "37,99,175" : "120,170,232", 0.95, 1.3, []],
    ["aceleración", aceleracion, true, cl0 ? "62,132,84" : "136,204,150", 0.9, 1.1, []],
    ["presión de frenos", function (u) { var f = Math.max(0, -aceleracion(u) - 0.35) / 0.65; return cl(f * f); }, false, cl0 ? "196,60,70" : "244,118,118", 0.95, 1.3, []]]; }
  function registroDia(c, x, y, w, h, al, t, fijo) {
    if (al < 0.01) return;
    var VS = VARIABLES(), u = fijo ? 1 : Math.min(1, (t % CICLO_DIA) / 7.5), hv = h * 0.62, yb = y + hv + 6, hb = Math.max(5, h * 0.12);
    var nV = fijo ? VS.length : Math.floor(t / CICLO_DIA) % VS.length + 1;   // variables a la vista; la última se está trazando
    var uBarra = fijo || nV > 1 ? 1 : u;
    c.save(); c.globalAlpha = al;
    c.font = "500 10px 'Plex Mono', monospace"; c.fillStyle = COL.texto; c.textBaseline = "bottom"; c.textAlign = "left";
    c.fillText("REGISTRO DE UN DÍA", x, y - 6);
    c.strokeStyle = "rgba(" + COL.tinta + ",.18)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y + hv); c.lineTo(x + w, y + hv); c.stroke();
    DIA.forEach(function (d) {
      var a1 = Math.min(d[1], uBarra); if (a1 <= d[0]) return;
      c.fillStyle = d[2] ? "rgba(" + COL.cobre + ",.85)" : "rgba(" + COL.tinta + ",.35)";
      c.fillRect(x + d[0] * w, yb, (a1 - d[0]) * w - 1, hb);
    });
    for (var j = 0; j < nV; j++) {
      var V = VS[j], hasta = j === nV - 1 ? u : 1, base = V[2] ? y + hv / 2 : y + hv, esc = V[2] ? hv / 2 : hv;
      c.strokeStyle = "rgba(" + V[3] + "," + V[4] + ")"; c.lineWidth = V[5]; c.setLineDash(V[6]);
      DIA.forEach(function (d) {
        var a1 = Math.min(d[1], hasta); if (!d[2] || a1 <= d[0]) return;
        c.beginPath(); c.moveTo(x + d[0] * w, base);
        // el tramo parte y termina en cero (el vehículo detenido): una rampa corta en los bordes
        for (var v = d[0]; v <= a1; v += 0.003) { var r = Math.min(1, (v - d[0]) / 0.012, (d[1] - v) / 0.012); c.lineTo(x + v * w, base - V[1](v) * esc * r); }
        c.lineTo(x + a1 * w, base); c.stroke();
      });
    }
    c.setLineDash([]);
    if (!fijo && u < 1) { c.fillStyle = "rgba(" + COL.cobre + ",1)"; c.beginPath(); c.arc(x + u * w, yb + hb / 2, 2.5, 0, 7); c.fill(); }
    // leyenda: los tramos y, en la fila de abajo, las variables a la vista (la más nueva al final; pasa a otra fila si no cabe)
    c.textBaseline = "top"; c.textAlign = "left"; var yl = yb + hb + 8, lx = x;
    [["conducción", COL.cobre, ".85"], ["descanso", COL.tinta, ".35"]].forEach(function (q) {
      c.fillStyle = "rgba(" + q[1] + "," + q[2] + ")"; c.fillRect(lx, yl + 2, 10, 6);
      c.fillStyle = COL.texto; c.fillText(q[0], lx + 15, yl); lx += 15 + c.measureText(q[0]).width + 18;
    });
    yl += 16; lx = x;
    for (var q = 0; q < nV; q++) {
      var Vq = VS[q], tw = c.measureText(Vq[0]).width;
      if (lx > x && lx + 18 + tw > x + w) { lx = x; yl += 15; }
      c.strokeStyle = "rgba(" + Vq[3] + "," + Vq[4] + ")"; c.lineWidth = 2.5; c.lineCap = "round";
      c.beginPath(); c.moveTo(lx + 1, yl + 5); c.lineTo(lx + 11, yl + 5); c.stroke(); c.lineCap = "butt";
      c.fillStyle = COL.texto; c.fillText(Vq[0], lx + 17, yl); lx += 17 + tw + 18;
    }
    c.restore();
  }

  // ─── la escena para un avance a (0–2) y la apertura de la fase 0 (abre: 0 cerrado, 1 abierto) ───
  var posNube = null;
  function escena(a, t, fijo, abre) {
    if (abre == null) abre = 1;
    var W = esc.clientWidth, H = esc.clientHeight; if (!W || !H) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (capa.width !== Math.round(W * dpr) || capa.height !== Math.round(H * dpr)) { capa.width = Math.round(W * dpr); capa.height = Math.round(H * dpr); }
    var c = capa.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    var e2 = k(a, 0.3, 1), montaje = k(a, 1.16, 1.56), e3 = k(a, 1.66, 1.96);
    var cx = W < 600 ? W / 2 : W * 0.62;
    var wF = Math.min(W * 0.28, H * 0.20, 128);
    var yF = H * 0.91, reunir = k(a, 1.59, 1.91);
    // la fase 3 en planta (Benjamin, 15-dic, opción 1): la ruta H-25 real (datos/h25.js, la misma del mapa del inicio)
    // vista desde arriba; el bus se achica hasta su lugar en la ruta, se vuelve un marcador y se multiplica en una flota
    // que avanza por la ruta y transmite a SACEL
    var caja = [Math.max(12, cx - W * 0.36), H * 0.40, Math.min(W - 12, cx + W * 0.36), H * 0.95];
    var andar = fijo ? 0 : t * 0.0045, enRuta = k(a, 1.6, 1.78);
    var m0 = H25P ? marcador(F0 + andar, caja) : null;
    var busFinW = wF * 0.55;
    var busW = lerp(Math.min(W * 0.56, 330), busFinW, reunir);
    var busX = lerp(cx - Math.min(W * 0.56, 330) / 2, m0 ? m0[0] - busFinW / 2 : cx - busFinW / 2, reunir);
    var busY = lerp(H * 0.69, m0 ? m0[1] - busFinW * 196 / 520 * 0.6 : H * 0.8, reunir);
    var busOp = k(a, 1.02, 1.23) * (H25P ? 1 - enRuta : 1);
    poner(elBus, busX, busY, busW, busOp);
    elBus.style.zIndex = 4;
    var antena = [busX + busW * 462 / 520, busY + busW * 24 / 520];

    // El tacógrafo converge hacia el tablero y los periféricos hacia el interior del primer bus.
    var tacoW = Math.min(W * 0.4, 2 * (W - 16 - cx)), tacoH = tacoW * 190 / 500;
    var tacoY = lerp(H * 0.42, H * 0.30, e2);
    var tw = lerp(tacoW, busW * 44 / 520, montaje);
    var tx = lerp(cx - tacoW / 2, busX + busW * 432 / 520, montaje);
    var ty = lerp(tacoY, busY + busW * 98 / 520, montaje);
    var hardwareOp = 1 - k(montaje, 0.73, 1);
    // fase 1: el despiece; hacia la fase 2 la caja baja, la vista se aplana y cede el lugar al dibujo plano
    var cierra = k(a, 0.05, 0.55), desOp = 1 - k(a, 0.5, 0.75), sT = tacoW / 500;
    // con el modelo 3D ya cargado (taco-inicio.js, sólo escritorio), la fase 1 es la vista «Por dentro» de Productos;
    // si no, el despiece plano. En la fase 0, sin 3D, se ve el tacógrafo dibujado (cerrado)
    var T3 = window.TacoInicio, usa3d = !!(T3 && T3.listo), ver = usa3d ? [3, -1, 1] : versionPlaca(t, fijo, cierra);
    poner(elTaco, tx, ty, tw, hardwareOp * Math.max(k(a, 0.5, 0.75), usa3d ? 0 : 1 - abre));
    elTaco.style.zIndex = 5;
    var w3 = tacoW * 1.5, h3 = w3 * 1.15, x3 = Math.min(cx - w3 / 2, W - 8 - w3), y3 = tacoY + tacoH * 0.5 - h3 * 0.5;
    if (elVer) {
      if (ver[0] !== verMostrada && elNum) { verMostrada = ver[0]; elNum.textContent = ver[0] + 1; }
      elVer.style.left = cx.toFixed(1) + "px";
      elVer.style.top = (usa3d ? lerp(y3 + h3 * 0.1, tacoY - 22, cierra) : tacoY - 22 - sT * 250 * (1 - cierra)).toFixed(1) + "px";   // sobre la caja levantada
      elVer.style.opacity = (1 - k(a, 1.06, 1.26)).toFixed(3);
    }
    esc.style.setProperty("--rotulos-perifericos", (1 - k(a, 1.06, 1.24)).toFixed(3));
    var salida = [tx + tw / 2, ty + tw * 190 / 500 * 0.95];
    if (usa3d) {
      // un ciclo de 22 s desde que llega la sección: 9 s de frente (la placa), 3 s girando, 7 s por detrás (los conectores
      // y sus comunicaciones con el vehículo y SACEL; Benjamin, 15-dic) y 3 s de vuelta
      var u = fijo || verT < 0 ? 0 : (t - verT) % 22, giro = u < 9 ? 0 : u < 12 ? suave((u - 9) / 3) : u < 19 ? 1 : 1 - suave((u - 19) / 3);
      var vaiven = fijo ? 0 : Math.sin(t * 0.3) * 0.18;
      var pb = T3.dibujar(x3, y3, w3, h3, { explode: (1 - cierra) * abre, yaw: lerp(lerp(0.3 + vaiven * 0.5, 0.55 + vaiven + Math.PI * giro, abre), 0, cierra),
        pitch: lerp(lerp(0.18, 0.44, abre), 0.1, cierra),
        anchoFrente: tacoW * 464 / 500, puntos: COMS.concat(PIEZAS).map(function (q) { return q[3]; }) }, desOp);
      var rp = cl((0.3 - cierra) / 0.3) * desOp * k(abre, 0.6, 1), lx = cx - tacoW * 0.64;   // x fija: los rótulos no siguen el vaivén
      var opP = rp * cl(1 - giro * 2.5), opC = rp * cl(giro * 2.5 - 1.5);   // una columna se va antes de que llegue la otra
      if (pb && pb.puntos && opP > 0.01) columna(c, PIEZAS, lx, tacoY + tacoH * 0.5, tacoH, pb.puntos.slice(COMS.length), opP, t, fijo, u > 19 ? 0 : u);
      if (pb && pb.puntos && opC > 0.01) columna(c, COMS, lx, tacoY + tacoH * 0.5, tacoH, pb.puntos, opC, t, fijo, u - 11.6);
    } else if (desOp * abre > 0.01) despiece(c, cx - tacoW / 2, tacoY, sT, 1 - cierra, desOp * abre, ver[0], ver[1], ver[2]);
    // fase 0: el registro de un día bajo el tacógrafo cerrado
    var rw = Math.min(tacoW * 1.4, W - 32), rx = Math.max(16, cx - rw / 2), ry = tacoY + tacoH + Math.max(64, H * 0.13);
    registroDia(c, rx, ry, rw, Math.min(H * 0.2, 150), (1 - k(abre, 0, 0.6)) * desOp, t, fijo);

    var vP = e2 * hardwareOp, pw = tacoW * 0.42, py = tacoY + tacoH + H * 0.08;
    var tarjetaW = pw * 0.75, tarjetaX = Math.min(cx + tacoW * 0.18, W - 16 - tarjetaW * 1.26);
    var scW = lerp(tarjetaW, busW * 14 / 520, montaje);
    var scX = lerp(tarjetaX, busX + busW * 411 / 520, montaje);
    var scY = lerp(py + (1 - e2) * 14, busY + busW * 101 / 520, montaje);
    var dw = lerp(pw * 1.45, busW * 54 / 520, montaje);
    var diX = lerp(cx - tacoW * 0.6, busX + busW * 334 / 520, montaje);
    var diY = lerp(py + pw * 0.1 + (1 - e2) * 14, busY + busW * 83 / 520, montaje);
    poner(elDi, diX, diY, dw, vP);
    poner(elSC, scX, scY, scW, vP);
    elDi.style.zIndex = elSC.style.zIndex = 4;
    var puntas = [[diX + dw / 2, diY + dw * 56 / 480, 1], [scX + scW * 57 / 290, scY + scW * 52 / 290, 1]];
    tarjetas.forEach(function (el, j) {
      var q = TARJETAS[j], v = k(a, 0.4 + q.d, 1 + q.d), w = scW * q.s;
      var x = scX + scW * q.dx, y = scY + scW * q.dy + (1 - v) * 10;
      poner(el, x, y, w, v * q.op * hardwareOp);
      el.style.zIndex = 4;
      if (v > 0.05) puntas.push([x + w * 57 / 290, y + w * 52 / 290, 0.4 * v]);
    });
    if (vP > 0.01) puntas.forEach(function (q, j) {
      var my = (salida[1] + q[1]) / 2;
      c.save(); c.globalAlpha = vP * q[2]; c.strokeStyle = "rgba(" + COL.tinta + "," + (j > 1 ? ".15" : ".3") + ")"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(salida[0], salida[1]); c.lineTo(salida[0], my); c.lineTo(q[0], my); c.lineTo(q[0], q[1]); c.stroke();
      if (!fijo) {
        var f = (t * (j > 1 ? 0.22 : 0.4) + j * 0.37) % 1, L1 = Math.abs(my - salida[1]), L2 = Math.abs(q[0] - salida[0]), L3 = Math.abs(q[1] - my), sR = f * (L1 + L2 + L3), pp;
        if (sR < L1) pp = [salida[0], salida[1] + (my - salida[1]) * sR / L1];
        else if (sR < L1 + L2) pp = [salida[0] + (q[0] - salida[0]) * (sR - L1) / L2, my];
        else pp = [q[0], my + (q[1] - my) * (sR - L1 - L2) / L3];
        pulso(c, pp[0], pp[1], Math.sin(f * Math.PI));
      }
      c.restore();
    });
    // el display muestra datos simulados (Benjamin, 2026-11-09): una matriz de puntitos dibujada aquí, sin fondo, con el
    // texto que corre de derecha a izquierda (velocidad, tiempo de conducción y conductor). Los puntos apagados, tenues;
    // los encendidos, en cobre
    if (vP > 0.01) {
      var dx0 = diX + dw * 36 / 480, dy0 = diY + dw * 71.5 / 480, dsw = dw * 408 / 480, dsh = dw * 45 / 480;
      var filas = 7, paso = dsh / filas, cols = Math.floor(dsw / paso), r = Math.max(0.6, paso * 0.32);
      var vuelta = Math.floor(t / 6), kmh = fijo ? 62 : Math.round(62 + 6 * Math.sin(vuelta * 0.7)), min = 135 + vuelta % 60;   // cambia una vez por vuelta (~6 s)
      var txt = "   " + kmh + " km/h   ·   conducción " + Math.floor(min / 60) + ":" + ("0" + min % 60).slice(-2) + "   ·   conductor M. Rojas   ";
      var bits = matriz(txt), corr = fijo ? 0 : Math.floor(t * 14) % bits.ancho;
      c.save(); c.globalAlpha = vP;
      for (var cx0 = 0; cx0 < cols; cx0++) for (var fy = 0; fy < filas; fy++) {
        var on = bits.px[fy * bits.ancho + (cx0 + corr) % bits.ancho];
        c.fillStyle = on ? "rgba(" + COL.cobre + ",.95)" : "rgba(" + COL.tinta + ",.12)";
        c.beginPath(); c.arc(dx0 + (cx0 + 0.5) * paso, dy0 + (fy + 0.5) * paso, on ? r * 1.15 : r, 0, 7); c.fill();
      }
      c.restore();
    }
    var ants = [];
    flota.forEach(function (el) { poner(el, 0, 0, 10, 0); });   // las copias de perfil ya no se usan en la fase 3
    if (H25P && k(a, 1.5, 1.8) > 0.01) {
      var rOp = k(a, 1.5, 1.8), esc0 = escalaRuta(caja);
      c.save(); c.globalAlpha = rOp; c.lineJoin = c.lineCap = "round";
      c.beginPath(); H25P.p.forEach(function (q, n) { var x = esc0.x + q[0] * esc0.s, y = esc0.y + q[1] * esc0.s; if (n) c.lineTo(x, y); else c.moveTo(x, y); });
      c.strokeStyle = "rgba(" + COL.tinta + ",.08)"; c.lineWidth = 7; c.stroke();
      c.strokeStyle = "rgba(" + COL.tinta + ",.38)"; c.lineWidth = 1.4; c.stroke();
      c.restore();
      // sin rótulo (Benjamin, 2026-12-17): la ruta no se nombra en ninguna parte visible; sólo se deduce explorando las
      // coordenadas GPS del mapa (cuaderno de campo y registro)
      // la flota: cada bus sale del primero y se adelanta por la ruta hasta su lugar; después todos avanzan
      for (var jb = 0; jb < NB; jb++) {
        var v = jb === 0 ? enRuta : k(a, 1.66 + jb * 0.03, 1.86 + jb * 0.03);
        if (v <= 0.01) continue;
        var fr = F0 + andar + v * jb * 0.12, fm = ((fr % 1) + 1) % 1;
        var borde = cl(fm / 0.03) * cl((1 - fm) / 0.03);      // al llegar al final de la ruta vuelve a entrar por el comienzo
        var m = marcador(fm, caja), op = v * borde;
        if (op <= 0.01) continue;
        c.save(); c.translate(m[0], m[1]); c.rotate(m[2]); c.globalAlpha = op;
        var lb = Math.max(9, wF * 0.11), ab = lb * 0.42;
        c.fillStyle = jb === 0 ? "rgba(" + COL.cobre + ",1)" : "rgba(" + COL.tinta + ",.85)";
        c.beginPath(); if (c.roundRect) c.roundRect(-lb / 2, -ab / 2, lb, ab, ab * 0.35); else c.rect(-lb / 2, -ab / 2, lb, ab); c.fill();
        c.restore();
        ants.push([m[0], m[1], op, jb === 0]);
      }
    }
    var escalaNube = Math.min(3.1, W / 150);
    var nx = cx + 23 * escalaNube, ny = H * 0.15;
    var destino = [nx, ny + 12 * escalaNube], brillo = 0;
    posNube = [nx, ny, escalaNube];
    var principal = ants.filter(function (p) { return p[3]; })[0];
    if (principal) antena = [principal[0], principal[1]];
    ants = ants.filter(function (p) { return !p[3]; });
    if (e3 > 0.01) {
      linea(c, antena, destino, e3);
      ants.forEach(function (p, j) {
        linea(c, [p[0], p[1]], destino, 0.15 * p[2] * e3);
        if (!fijo) {
          var f = ((t / 2.8) + j * 0.17) % 1, u = acel(f);
          c.save(); c.globalAlpha = e3 * p[2] * 0.7; pulso(c, lerp(p[0], destino[0], u), lerp(p[1], destino[1], u), Math.sin(f * Math.PI)); c.restore();
          if (f > 0.92) brillo = Math.max(brillo, (f - 0.92) / 0.08);
        }
      });
      if (!fijo) {
        var fu = (t / 2.4) % 1, uu = acel(fu);
        c.save(); c.globalAlpha = e3; pulso(c, lerp(antena[0], destino[0], uu), lerp(antena[1], destino[1], uu), Math.sin(fu * Math.PI)); c.restore();
        if (fu > 0.92) brillo = Math.max(brillo, (fu - 0.92) / 0.08);
        var fb = (t / 5.5) % 1;
        if (fb < 0.6) { var ub = suave(fb / 0.6); c.save(); c.globalAlpha = e3; pulso(c, lerp(destino[0], antena[0], ub), lerp(destino[1], antena[1], ub), Math.sin(fb / 0.6 * Math.PI), COL.tinta); c.restore(); }
      }
      rotulo(c, "datos ↑  ·  firmware ↓", Math.min((antena[0] + destino[0]) / 2 + 10, W - 140), H * 0.285, e3);
      if (puenteVis() > 0) { c.save(); c.globalAlpha = e3; nube(c, nx, ny, escalaNube, brillo); c.restore(); }
    }
  }

  // el puente: al entrar la sección, la nube del mapa baja hacia su lugar en la escena (lienzo fijo) y se desvanece; el
  // mapa deja de dibujarla mientras tanto (flota-3d.js lee SACEL_PUENTE). La nube de la escena aparece en la fase 3
  var puente = null, pPuente = 1, mapaNube = null;
  function puenteVis() { return pPuente > 0 && pPuente < 1 ? 0 : 1; }
  function puenteCuadro() {
    if (!mqMov.matches || !vivo()) { window.SACEL_PUENTE = 0; if (puente) puente.getContext('2d').clearRect(0, 0, puente.width, puente.height); return; }   // sólo en escritorio
    var r = rec.getBoundingClientRect(), u = cl(1 - r.top / innerHeight);
    var m = window.SACEL_MAPA && window.SACEL_MAPA.nube;
    if (m) mapaNube = m;
    pPuente = mapaNube ? u : 1;
    window.SACEL_PUENTE = pPuente > 0 && pPuente < 1 ? 1 : 0;
    if (!puente) { puente = document.createElement("canvas"); puente.className = "puente-nube"; puente.setAttribute("aria-hidden", "true"); document.body.appendChild(puente); }
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    if (puente.width !== Math.round(W * dpr) || puente.height !== Math.round(H * dpr)) { puente.width = Math.round(W * dpr); puente.height = Math.round(H * dpr); }
    var c = puente.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    if (!window.SACEL_PUENTE || !posNube || a < 1.3) return;   // la nube viajera sólo con la fase 3 (no asoma antes)
    var e = esc.getBoundingClientRect(), s = suave(pPuente);
    c.globalAlpha = 1 - s * 0.8;
    nube(c, lerp(mapaNube.x, e.left + posNube[0], s), lerp(mapaNube.y, e.top + posNube[1], s), lerp(mapaNube.esc, posNube[2], s), 0.3);
  }

  // ─── ciclo (como el relato del mapa) ───
  function progreso() { var r = rec.getBoundingClientRect(), largo = r.height - innerHeight; return largo > 0 ? cl(-r.top / largo) : 0; }
  // n = 0 es la entrada (sin número: .prod-intro abierto y las fases atenuadas); n = 1–3, las fases
  function marcarFase(n) {
    sec.classList.toggle("en-intro", n === 0);
    fases.forEach(function (li, i) { li.classList.toggle("destacado", i === n - 1); li.classList.toggle("atenuado", i !== n - 1); });
  }
  function vivo() { return document.documentElement.classList.contains("prod-vivo"); }
  function cuadro(ahora) {
    raf = 0;
    var dt = tPrev ? Math.min(0.1, (ahora - tPrev) / 1000) : 0; tPrev = ahora;
    var t = ahora / 1000;
    if (vivo()) {
      var meta = Math.round(progreso() * N);
      var paso = dt / (Math.min(A, meta) >= 2 ? DUR_FLOTA : DUR);
      A = meta > A ? Math.min(meta, A + paso) : Math.max(meta, A - paso);
    }
    else {                                       // celular con movimiento: recorre solo las fases en bucle
      var PAR = 4.6, CAM = 0.35, T = t % ((N + 1) * PAR), n0 = Math.floor(T / PAR), f = (T - n0 * PAR) / PAR, u = f > 1 - CAM ? suave((f - 1 + CAM) / CAM) : 0;
      A = n0 < N ? n0 + u : N - N * u;
    }
    a = Math.max(0, A - 1);
    // la cuenta de versiones parte cuando la sección llega arriba de la pantalla (no mientras se acerca)
    var llegada = vivo() ? rec.getBoundingClientRect().top < innerHeight * 0.15 : true;
    if (A > 0.5 && a < 0.5 && verT < 0 && llegada) verT = t;   // la cuenta parte al abrirse el equipo (fase 1)
    if (a > 0.9 || A < 0.5 || (!llegada && a < 0.5)) verT = -1;
    var n = Math.round(A); if (n !== faseVisible) { faseVisible = n; marcarFase(n); }
    escena(a, t, false, k(A, 0.15, 1)); puenteCuadro();
    if (visible && !document.hidden && mqMov.matches) raf = requestAnimationFrame(cuadro); else tPrev = 0;
  }
  function arrancar() { if (!raf && visible && mqMov.matches) raf = requestAnimationFrame(cuadro); }
  function quieta() { sec.classList.remove("en-intro"); fases.forEach(function (li) { li.classList.remove("destacado", "atenuado"); }); escena(2, 0, true); }
  var lista = sec.querySelector(".prod-fases");
  function modo() {
    var v = mqVivo.matches;
    document.documentElement.classList.toggle("prod-vivo", v);
    colores();
    // en el celular, la escena va entre el título y las fases; en escritorio, a la derecha
    if (!v && lista && esc.nextElementSibling !== lista) lista.parentNode.insertBefore(esc, lista);
    else if (v && esc.parentNode !== sec) sec.appendChild(esc);
    if (mqMov.matches) { faseVisible = -1; arrancar(); } else quieta();
  }
  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; arrancar(); }, { rootMargin: "0px 0px 300px 0px" }).observe(rec);
  document.addEventListener("visibilitychange", arrancar);
  window.addEventListener("scroll", function () { arrancar(); if (mqMov.matches) puenteCuadro(); }, { passive: true });
  if (mqVivo.addEventListener) mqVivo.addEventListener("change", modo);
  if (mqMov.addEventListener) mqMov.addEventListener("change", modo);
  window.addEventListener("resize", function () { if (!mqMov.matches) quieta(); });
  window.addEventListener("taco3d-listo", function () { if (!mqMov.matches) quieta(); else arrancar(); });
  new MutationObserver(function () { colores(); if (!mqMov.matches) quieta(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
  if (document.fonts) document.fonts.ready.then(function () { if (!mqMov.matches) quieta(); });
  A = Math.round(progreso() * N); a = Math.max(0, A - 1);
  modo();
})();
