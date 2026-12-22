/* Etapas por gesto (Benjamin, 2026-11-02; reemplaza a seguir.js y sus botones Seguir y Saltar).
   Las secciones que avanzan con el scroll (un contenedor alto con un hijo fijo) dicen sus etapas en data-etapas
   (avances de 0 a 1). Dentro de una de ellas:
   - cualquier gesto de desplazamiento vale lo mismo que Av Pág (o RePág hacia arriba) (Benjamin, 2026-12-17: «desde la
     siguiente vista de página, cualquier forma de interactuar con un scroll sea lo mismo que apretar el botón Av Pág»):
     una muesca o una ráfaga de muescas de la rueda, un deslizamiento del trackpad con su inercia, una flecha, AvPág/RePág
     o el espacio llevan, con la misma animación de 1,8 s, a la etapa siguiente o a la anterior; pasada la última, a donde
     termina la sección; antes de la primera, a su comienzo. Un gesto es una sola parada: lo que sigue del mismo gesto
     (eventos separados por menos de 180 ms) y lo que llega durante la animación se descarta. Antes, el trackpad recorría
     libre y la rueda iba en 850 ms;
   - fuera de las secciones con etapas, el desplazamiento es el normal. La barra de desplazamiento y el dedo no se tocan.
   No se «aprende» un modo con el primer gesto (Benjamin lo descartó): cada evento se juzga solo.
   En inicio, la portada cordillera cuenta como la etapa 0 del mapa: una muesca desde arriba baja al mapa.
   Con movimiento reducido no hace nada: queda el scroll nativo y las secciones no quedan fijas. */
(function () {
  "use strict";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var conts = [].slice.call(document.querySelectorAll("[data-etapas]"));
  if (!conts.length) return;

  // puntos de detención de cada sección, en px de scroll
  function puntos(c) {
    var fijo = c.querySelector("[data-fijo]") || c.firstElementChild;
    var arriba = parseFloat(getComputedStyle(fijo).top) || 0;
    var inicio = c.getBoundingClientRect().top + scrollY - arriba;
    var largo = Math.max(1, c.offsetHeight - fijo.offsetHeight);
    var ps = [inicio];
    c.getAttribute("data-etapas").split(",").filter(Boolean).forEach(function (e) { ps.push(inicio + Number(e) * largo); });
    ps.push(inicio + c.offsetHeight - arriba);              // donde la sección suelta lo fijo y entra la siguiente
    if (c.id === "mapa" && c.previousElementSibling && c.previousElementSibling.classList.contains("cordillera")) ps.unshift(0);
    return ps;
  }
  // destino de un paso (dir = 1 abajo, -1 arriba) o null si estamos fuera de toda sección con etapas
  function destino(dir) {
    var y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    for (var i = 0; i < conts.length; i++) {
      var ps = puntos(conts[i]), a = ps[0], b = ps[ps.length - 1];
      if (dir > 0 ? (y >= a - 2 && y < b - 2) : (y > a + 2 && y <= b + 2)) {
        for (var k = 0; k < ps.length; k++) {
          var q = dir > 0 ? ps[k] : ps[ps.length - 1 - k];
          if (dir > 0 ? q > y + 2 : q < y - 2) return Math.max(0, Math.min(max, q));
        }
      }
    }
    return null;
  }

  // animación propia: duración fija, independiente de la distancia; un clic o un toque la corta. La misma duración para
  // todo gesto, la del teclado, para que el movimiento se lea como parte de la explicación (Benjamin, 2026-11-02: «darle
  // mayor importancia al movimiento como recurso educativo»)
  var DUR_TECLADO = 1800;
  var anim = null;
  function ir(y, dur) {
    var y0 = scrollY, t0 = performance.now();
    dur = dur || DUR_TECLADO;
    if (anim) cancelAnimationFrame(anim.raf);
    anim = { raf: 0 };
    (function cuadro(t) {
      var u = Math.min(1, (t - t0) / dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      scrollTo(0, y0 + (y - y0) * e);
      if (u < 1) anim.raf = requestAnimationFrame(cuadro); else anim = null;
    })(t0);
  }
  function cortar() { if (anim) { cancelAnimationFrame(anim.raf); anim = null; } }
  window.EtapasIr = ir;                           // el botón «siguiente vista» (sitio.js) usa la misma animación

  // la rueda y el trackpad: un gesto, una parada (como Av Pág). Un gesto es una serie de eventos separados por menos de
  // GESTO ms (las muescas seguidas de la rueda o la inercia del trackpad); si empezó dentro de una sección con etapas, el
  // resto del gesto se descarta aunque la animación ya haya terminado, para que la inercia no arrastre la página
  var GESTO = 180, ultimaRueda = 0, atrapado = false;
  addEventListener("wheel", function (e) {
    if (e.defaultPrevented || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;   // zoom con pellizco o gesto lateral
    var ahora = performance.now(), nuevo = ahora - ultimaRueda > GESTO; ultimaRueda = ahora;
    if (!nuevo && atrapado) { e.preventDefault(); return; }
    if (anim) { e.preventDefault(); atrapado = true; return; }
    var dir = e.deltaY > 0 ? 1 : e.deltaY < 0 ? -1 : 0;
    if (!dir) return;
    var y = destino(dir);
    atrapado = y !== null;
    if (!atrapado) return;
    e.preventDefault(); ir(y, DUR_TECLADO);
  }, { passive: false });

  addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target, tag = t && t.tagName;
    if (t && (t.isContentEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT")) return;
    var dir = 0;
    if (e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) dir = 1;
    else if (e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey)) dir = -1;
    if (!dir) return;
    if (e.key === " " && (tag === "BUTTON" || tag === "A")) return;   // el espacio activa el control enfocado
    var y = destino(dir);
    if (y === null) return;
    e.preventDefault(); ir(y, DUR_TECLADO);
  });
  ["touchstart", "mousedown"].forEach(function (n) { addEventListener(n, cortar, { passive: true }); });
})();
