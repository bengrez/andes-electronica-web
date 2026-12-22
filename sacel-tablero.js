/* Tablero ilustrado de SACEL (Benjamin, 2026-12-18, revisión de la página SACEL, punto 1; segunda vuelta con Mapa SACEL
   en producción como referencia). Dibuja en el mapa de la ventana un trazado real (datos/h25.js, © OpenStreetMap, ODbL),
   sin nombrarlo, con los siete buses de la lista avanzando por él (el 103 con exceso de velocidad y el 104 detenido), y
   el gráfico de velocidad de la ficha con su límite. Datos de ejemplo. Respeta el tema (lee los colores de base.css) y,
   con movimiento reducido, queda quieto. */
(function () {
  "use strict";
  var fig = document.querySelector(".tablero"), lienzo = fig && fig.querySelector(".tablero-mapa canvas");
  if (!lienzo) return;
  var quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var col = {};
  function colores() {
    var cs = getComputedStyle(document.documentElement);
    col.tinta = cs.getPropertyValue("--tinta").trim() || "#00104f";
    col.tinta3 = cs.getPropertyValue("--tinta-3").trim() || "#5d637e";
    col.linea = cs.getPropertyValue("--linea").trim() || "rgba(0,16,79,.16)";
    col.acento = cs.getPropertyValue("--acento").trim() || "#8f5213";
    col.pagina = cs.getPropertyValue("--pagina").trim() || "#ebeeec";
  }

  // ─── gráfico de velocidad de la ficha (SVG): conducción con un tramo sobre el límite y una pausa ───
  var svg = fig.querySelector(".ficha-grafico");
  function velocidad(u) {
    if (u > 0.42 && u < 0.52) return 0;                                  // detenido (pausa)
    var v = 72 + 14 * Math.sin(u * 37) + 8 * Math.sin(u * 91 + 1) + 5 * Math.sin(u * 211);
    if (u > 0.8 && u < 0.9) v += 22 * Math.sin((u - 0.8) / 0.1 * Math.PI);   // el exceso de la alerta
    var borde = Math.min(1, Math.abs(u - 0.42) / 0.015, Math.abs(u - 0.52) / 0.015);
    return Math.max(0, v * (u > 0.4 && u < 0.54 ? borde : 1));
  }
  function grafico() {
    if (!svg) return;
    var W = 400, H = 130, MAX = 120, LIM = 100, y = function (v) { return H - v / MAX * H; }, pts = [];
    for (var i = 0; i <= 200; i++) { var u = i / 200; pts.push((u * W).toFixed(1) + "," + y(velocidad(u)).toFixed(1)); }
    var marcas = [0, 40, 80, 120].map(function (v) {
      return '<line x1="0" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="' + col.linea + '" stroke-width="1" vector-effect="non-scaling-stroke"/>';
    }).join("");
    svg.innerHTML = marcas +
      '<polygon points="0,' + H + " " + pts.join(" ") + " " + W + "," + H + '" fill="' + col.tinta + '" fill-opacity=".08"/>' +
      '<polyline points="' + pts.join(" ") + '" fill="none" stroke="' + col.tinta + '" stroke-width="1.4" vector-effect="non-scaling-stroke"/>' +
      '<line x1="0" x2="' + W + '" y1="' + y(LIM) + '" y2="' + y(LIM) + '" stroke="' + col.acento + '" stroke-width="1" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>';
  }

  // ─── mapa: trazado normalizado (0–1) con su largo acumulado, para ubicar los buses por distancia recorrida ───
  var conRuta = !!(window.H25 && window.H25.ruta), P = [], L = [0], total = 1, ancho = 1, alto = 1;
  if (conRuta) {
    var R = window.H25.ruta, mx = Infinity, my = Infinity, Mx = -Infinity, My = -Infinity;
    R.forEach(function (p) { mx = Math.min(mx, p[0]); my = Math.min(my, p[1]); Mx = Math.max(Mx, p[0]); My = Math.max(My, p[1]); });
    var lado = Math.max(Mx - mx, My - my);
    P = R.map(function (p) { return [(p[0] - mx) / lado, (p[1] - my) / lado]; });
    for (var i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    total = L[L.length - 1]; ancho = (Mx - mx) / lado; alto = (My - my) / lado;
  }
  function punto(f) {                                   // f: fracción del largo (con vuelta)
    var d = ((f % 1) + 1) % 1 * total, lo = 0, hi = L.length - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (L[m] < d) lo = m; else hi = m; }
    var t = (d - L[lo]) / Math.max(1e-9, L[hi] - L[lo]);
    return [P[lo][0] + (P[hi][0] - P[lo][0]) * t, P[lo][1] + (P[hi][1] - P[lo][1]) * t];
  }
  // los mismos siete buses de la lista: [número, posición inicial, velocidad relativa, estado]
  var BUSES = [["101", 0.04, 1, ""], ["102", 0.17, 1.2, ""], ["103", 0.31, 1.35, "exceso"], ["104", 0.45, 0, "detenido"],
    ["105", 0.58, 1, ""], ["106", 0.72, 0.85, ""], ["107", 0.86, 1.1, ""]];
  var dpr = 1, W = 0, H = 0;
  function medir() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = lienzo.clientWidth; H = lienzo.clientHeight;
    lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
  }
  function dibujar(t) {
    if (!W || !H || !conRuta) return;
    var c = lienzo.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    var m = 22, s = Math.min((W - 2 * m) / ancho, (H - 2 * m - 40) / alto), ox = (W - ancho * s) / 2, oy = (H - 40 - alto * s) / 2;
    c.lineJoin = c.lineCap = "round";
    c.beginPath(); P.forEach(function (p, k) { var x = ox + p[0] * s, y = oy + p[1] * s; if (k) c.lineTo(x, y); else c.moveTo(x, y); });
    c.globalAlpha = .14; c.strokeStyle = col.tinta; c.lineWidth = 9; c.stroke();
    c.globalAlpha = .6; c.lineWidth = 1.8; c.stroke(); c.globalAlpha = 1;
    BUSES.forEach(function (b) {
      var q = punto(b[1] + (quieto ? 0 : t * 0.004 * b[2])), x = ox + q[0] * s, y = oy + q[1] * s;
      if (b[3] === "exceso") {                          // halo que late, como la alerta de la ficha
        var u = quieto ? .5 : (Math.sin(t * 4) + 1) / 2;
        c.globalAlpha = .22 + .25 * u; c.fillStyle = col.acento; c.beginPath(); c.arc(x, y, 10 + 4 * u, 0, 7); c.fill(); c.globalAlpha = 1;
      }
      c.fillStyle = b[3] === "detenido" ? col.pagina : b[3] === "exceso" ? col.acento : col.tinta;
      c.strokeStyle = b[3] === "detenido" ? col.tinta3 : col.pagina; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.stroke();
      c.font = "600 10px 'DM Sans', sans-serif"; c.fillStyle = col.tinta3; c.textBaseline = "middle";
      c.fillText(b[0], x + 10, y - 9);
    });
  }
  var raf = 0, visible = false;
  function cuadro(ms) { raf = 0; dibujar(ms / 1000); if (visible && !quieto && !document.hidden) raf = requestAnimationFrame(cuadro); }
  function arrancar() { if (!raf) raf = requestAnimationFrame(cuadro); }
  colores(); medir(); grafico();
  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) arrancar(); }).observe(lienzo);
  new ResizeObserver(function () { medir(); arrancar(); }).observe(lienzo);
  new MutationObserver(function () { colores(); grafico(); arrancar(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
  document.addEventListener("visibilitychange", arrancar);
  if (document.fonts) document.fonts.ready.then(arrancar);
  arrancar();
})();
