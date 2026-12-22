/* Inicio, «Hecho en Andes»: el tacógrafo 3D de Productos en la escena de productos-relato.js (Benjamin, 15-dic: «mejor
   ocupemos esta versión», la vista «Por dentro» de Productos, en vez del taco en líneas o el despiece plano).
   Mismo modelo (datos/tacografo-modelo.js, 2,9 MB, la misma URL que Productos para compartir la caché) y la misma luz que
   tacografo-3d.js, sin notas ni etapas. El modelo se pide sólo en escritorio y cuando la sección se acerca; hasta que llega
   (o sin WebGL), productos-relato.js dibuja el despiece plano. API: window.TacoInicio = {listo, dibujar(x, y, w, h, estado,
   opacidad) → punto de la placa en px de la escena, ocultar()}. */
(function () {
  'use strict';
  var esc = document.querySelector('.prod-escena');
  if (!esc) return;
  var API = { listo: false, dibujar: function () { return null; }, ocultar: function () {} };
  window.TacoInicio = API;
  var mq = matchMedia('(min-width: 47.51rem)'), pedido = false;
  function cargar() {
    if (pedido || !mq.matches) return;
    pedido = true;
    if (window.TACOGRAFO_MODELO) return armar();
    var s = document.createElement('script');
    s.src = 'datos/tacografo-modelo.js?v=20261222a'; s.onload = armar; document.head.appendChild(s);
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { if (e[0].isIntersecting) cargar(); }, { rootMargin: '0px 0px 150% 0px' }).observe(esc);
  mq.addEventListener && mq.addEventListener('change', function () { cargar(); });

  function armar() {
    var data = window.TACOGRAFO_MODELO;
    if (!data || typeof data !== 'object') return;
    var canvas = document.createElement('canvas');
    canvas.className = 'esc-taco3d'; canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;pointer-events:none;visibility:hidden;z-index:4';
    esc.insertBefore(canvas, esc.querySelector('.esc-taco'));
    var gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) { canvas.remove(); return; }

    function identity() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
    function m4(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) for (var k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; }
    function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function translate(p) { var m = identity(); m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; return m; }
    function rotY(a) { return new Float32Array([Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1]); }
    function rotX(a) { return new Float32Array([1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1]); }
    function rotate(v, r) {
      var x = v[0], y = v[1], z = v[2], c = Math.cos(r[0]), s = Math.sin(r[0]), t;
      t = c * y - s * z; z = s * y + c * z; y = t;
      c = Math.cos(r[1]); s = Math.sin(r[1]); t = c * x + s * z; z = -s * x + c * z; x = t;
      c = Math.cos(r[2]); s = Math.sin(r[2]); return [c * x - s * y, s * x + c * y, z];
    }
    function perspective(fovy, aspect, near, far) { var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]); }
    function lookAt(eye, target) {
      var z = norm([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
      return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
    }
    function program(vs, fs) {
      function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
      var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p;
    }
    var prog, flat;
    try {
      // la misma luz que tacografo-3d.js
      prog = program(
        'attribute vec3 aPosition; attribute vec3 aNormal; uniform mat4 uViewProjection; uniform mat4 uModel; varying vec3 vNormal; varying vec3 vPosition;' +
        'void main(){vec4 p=uModel*vec4(aPosition,1.0);vPosition=p.xyz;vNormal=mat3(uModel)*aNormal;gl_Position=uViewProjection*p;}',
        'precision highp float; varying vec3 vNormal; varying vec3 vPosition; uniform vec3 uEye; uniform vec3 uColor; uniform float uMetal; uniform float uRough;' +
        'uniform float uRelleno; uniform float uBorde;' +
        'vec3 illuminate(vec3 n,vec3 v,vec3 l,vec3 base,float strength){float nd=max(dot(n,l),0.0); vec3 h=normalize(l+v); float exponent=8.0+150.0*pow(1.0-uRough,2.0);' +
        'float s=pow(max(dot(n,h),0.0),exponent); vec3 f=mix(vec3(.045),base*.65+vec3(.02),uMetal); return base*nd*strength+f*s*strength*2.3;}' +
        'void main(){vec3 n=normalize(vNormal),v=normalize(uEye-vPosition); if(!gl_FrontFacing)n=-n; vec3 base=pow(uColor,vec3(2.2));' +
        'vec3 color=base*(.74*uRelleno+.30*max(n.y,0.0)); color+=illuminate(n,v,normalize(vec3(-.7,1.1,1.2)),base,1.30);' +
        'color+=illuminate(n,v,normalize(vec3(1.0,.65,-.5)),base,.65); color+=illuminate(n,v,normalize(vec3(.0,1.0,-1.0)),base,.42);' +
        'vec3 reflected=reflect(-v,n); float softbox=pow(max(dot(reflected,normalize(vec3(-.6,1.0,1.2))),0.0),10.0); color+=vec3(.022)*softbox*(.2+uMetal);' +
        'color+=vec3(.004)*pow(1.0-max(dot(n,v),0.0),4.0); color+=vec3(.55,.66,1.0)*uBorde*pow(1.0-max(dot(n,v),0.0),3.0);' +
        'color=color/(color+vec3(.72)); gl_FragColor=vec4(pow(color,vec3(1.0/2.2)),1.0);}');
      flat = program('attribute vec3 aPosition;attribute float aAlpha;uniform mat4 uViewProjection;varying float vAlpha;void main(){gl_Position=uViewProjection*vec4(aPosition,1.0);vAlpha=aAlpha;}',
        'precision mediump float;uniform vec3 uInk;uniform float uInkAlpha;varying float vAlpha;void main(){gl_FragColor=vec4(uInk,vAlpha*uInkAlpha);}');
    } catch (e) { canvas.remove(); return; }
    var attrs = { p: gl.getAttribLocation(prog, 'aPosition'), n: gl.getAttribLocation(prog, 'aNormal') }, U = {};
    ['uViewProjection', 'uModel', 'uEye', 'uColor', 'uMetal', 'uRough', 'uRelleno', 'uBorde'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    var buckets = new Map();
    data.objects.forEach(function (o) {
      var key = o.group + '-' + o.mat, b = buckets.get(key), m = data.meshes[o.mesh];
      if (b && b.p.length / 3 + m.p.length > 60000) { key += '-' + buckets.size; b = null; }
      if (!b) { b = { p: [], n: [], i: [], group: o.group, mat: o.mat }; buckets.set(key, b); }
      var off = b.p.length / 3;
      m.p.forEach(function (p, j) {
        var pp = rotate([p[0] * o.scale[0], p[1] * o.scale[1], p[2] * o.scale[2]], o.rot);
        b.p.push(pp[0] + o.pos[0], pp[1] + o.pos[1], pp[2] + o.pos[2]);
        var nn = m.n[j], q = norm(rotate([nn[0] / o.scale[0], nn[1] / o.scale[1], nn[2] / o.scale[2]], o.rot)); b.n.push(q[0], q[1], q[2]);
      });
      m.i.forEach(function (i) { b.i.push(i + off); });
    });
    function buffer(target, values) { var b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, values, gl.STATIC_DRAW); return b; }
    var draws = Array.from(buckets.values()).map(function (b) {
      return { p: buffer(gl.ARRAY_BUFFER, new Float32Array(b.p)), n: buffer(gl.ARRAY_BUFFER, new Float32Array(b.n)), i: buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(b.i)), count: b.i.length, group: b.group, mat: data.materials[b.mat] };
    });
    buckets = null;
    var flatp = gl.getAttribLocation(flat, 'aPosition'), flata = gl.getAttribLocation(flat, 'aAlpha'), flatvp = gl.getUniformLocation(flat, 'uViewProjection'),
        flatink = gl.getUniformLocation(flat, 'uInk'), flatalpha = gl.getUniformLocation(flat, 'uInkAlpha');
    var sp = [], sa = [];
    for (var j = 0; j < 64; j++) {
      var a = j * Math.PI * 2 / 64, b2 = (j + 1) * Math.PI * 2 / 64;
      sp.push(0, -29.15, -67, Math.cos(a) * 132, -29.15, -67 + Math.sin(a) * 112, Math.cos(b2) * 132, -29.15, -67 + Math.sin(b2) * 112); sa.push(.17, 0, 0);
    }
    var ground = { p: buffer(gl.ARRAY_BUFFER, new Float32Array(sp)), a: buffer(gl.ARRAY_BUFFER, new Float32Array(sa)), count: sa.length };
    var TEMAS = { claro: { relleno: 1, borde: 0, sombra: [0, .063, .31], alfa: 1 }, oscuro: { relleno: 1.55, borde: .32, sombra: [0, 0, 0], alfa: 2.4 } };
    var PLACA = data.groups.findIndex(function (g) { return g.kind === 'board'; }), FRENTE = data.groups.findIndex(function (g) { return g.kind === 'front'; });

    function groupMatrix(i, st, memo) {
      if (memo[i]) return memo[i];
      var g = data.groups[i], p = g.pos.slice();
      if (g.kind === 'lid') p[1] += 62 * st.explode;
      if (g.kind === 'board') p[1] += 10 * st.explode;
      if (g.kind === 'battery') p[1] += 29 * st.explode;
      if (g.kind === 'front') p[2] += 13 * st.explode;
      var m = translate(p);
      if (g.rot && g.rot[1]) m = m4(m, rotY(g.rot[1]));
      if (g.rot && g.rot[0]) m = m4(m, rotX(g.rot[0]));
      if (g.kind === 'door') m = m4(m, rotY(-110 * Math.PI / 180 * (st.door || 0)));
      if (g.kind === 'printerDoor') m = m4(m, rotX(((g.motion && g.motion.degrees) || -45) * Math.PI / 180 * (st.printer || 0)));
      if (g.parent !== null) m = m4(groupMatrix(g.parent, st, memo), m);
      return (memo[i] = m);
    }
    var ancho = 0, alto = 0, visible = false, claveFit = '', dFit = 500;
    API.ocultar = function () { if (visible) { canvas.style.visibility = 'hidden'; visible = false; } };
    // estado: {explode 0–1, yaw, pitch, distancia (opcional)}; x, y, w, h en px de la escena
    API.dibujar = function (x, y, w, h, st, op) {
      if (op <= 0.01 || w < 10 || h < 10) { API.ocultar(); return null; }
      canvas.style.left = x.toFixed(1) + 'px'; canvas.style.top = y.toFixed(1) + 'px';
      canvas.style.width = w.toFixed(1) + 'px'; canvas.style.height = h.toFixed(1) + 'px';
      canvas.style.opacity = op.toFixed(3);
      if (!visible) { canvas.style.visibility = 'visible'; visible = true; }
      var ratio = Math.min(window.devicePixelRatio || 1, 2), cw = Math.round(w * ratio), ch = Math.round(h * ratio);
      if (cw !== ancho || ch !== alto) { canvas.width = ancho = cw; canvas.height = alto = ch; }
      var tema = document.documentElement.getAttribute('data-tema') === 'oscuro' ? TEMAS.oscuro : TEMAS.claro;
      gl.viewport(0, 0, ancho, alto); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      var target, d = st.distancia || 500, eye, vp, memo = {};
      function camara(e, dd) {
        target = [0, -1 + 22 * e.explode, -67];
        eye = [target[0] + Math.sin(e.yaw) * Math.cos(e.pitch) * dd, target[1] + Math.sin(e.pitch) * dd, target[2] + Math.cos(e.yaw) * Math.cos(e.pitch) * dd];
        vp = m4(perspective(33 * Math.PI / 180, w / h, 1, 2000), lookAt(eye, target));
      }
      // anchoFrente (px): la distancia se ajusta una sola vez, con el equipo cerrado y de frente, para que su frente mida
      // eso (Benjamin, 15-dic: que calce con el dibujo plano de la fase 2). Queda fija mientras gira, así no se acerca ni
      // se aleja con el vaivén
      if (st.anchoFrente) {
        var clave = Math.round(w) + '|' + Math.round(h) + '|' + Math.round(st.anchoFrente);
        if (clave !== claveFit) {
          var ref = { explode: 0, yaw: 0, pitch: 0.1 }, mref = {}, dd = 500;
          for (var it = 0; it < 4; it++) {
            camara(ref, dd);
            var mf = groupMatrix(FRENTE, ref, mref), pi = punto(vp, mf, [-91, -29, 9], w, h), pd = punto(vp, mf, [91, -29, 9], w, h);
            if (!pi || !pd || Math.abs(pd[0] - pi[0]) < 1) break;
            dd *= Math.abs(pd[0] - pi[0]) / st.anchoFrente;
          }
          claveFit = clave; dFit = dd;
        }
        d = dFit * (st.lejos || 1);
      }
      camara(st, d);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.useProgram(flat); gl.uniformMatrix4fv(flatvp, false, vp); gl.uniform3fv(flatink, tema.sombra); gl.uniform1f(flatalpha, tema.alfa);
      gl.bindBuffer(gl.ARRAY_BUFFER, ground.p); gl.enableVertexAttribArray(flatp); gl.vertexAttribPointer(flatp, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, ground.a); gl.enableVertexAttribArray(flata); gl.vertexAttribPointer(flata, 1, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, ground.count); gl.disableVertexAttribArray(flatp); gl.disableVertexAttribArray(flata);
      gl.disable(gl.BLEND); gl.depthMask(true); gl.useProgram(prog);
      gl.uniformMatrix4fv(U.uViewProjection, false, vp); gl.uniform3fv(U.uEye, eye);
      gl.uniform1f(U.uRelleno, tema.relleno); gl.uniform1f(U.uBorde, tema.borde);
      draws.forEach(function (dr) {
        gl.uniformMatrix4fv(U.uModel, false, groupMatrix(dr.group, st, memo)); gl.uniform3fv(U.uColor, dr.mat.color); gl.uniform1f(U.uMetal, dr.mat.metal); gl.uniform1f(U.uRough, dr.mat.rough);
        gl.bindBuffer(gl.ARRAY_BUFFER, dr.p); gl.enableVertexAttribArray(attrs.p); gl.vertexAttribPointer(attrs.p, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, dr.n); gl.enableVertexAttribArray(attrs.n); gl.vertexAttribPointer(attrs.n, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, dr.i); gl.drawElements(gl.TRIANGLES, dr.count, gl.UNSIGNED_SHORT, 0);
      });
      gl.disableVertexAttribArray(attrs.p); gl.disableVertexAttribArray(attrs.n);
      // la placa, en px de la escena (para el rótulo)
      if (PLACA < 0) return null;
      var pp = punto(vp, groupMatrix(PLACA, st, memo), st.placa || [0, 0, 0], w, h);
      var res = pp ? [x + pp[0], y + pp[1]] : null;
      // otros puntos del modelo (st.puntos: [grupo, [x, y, z]]), en px de la escena, con «vis» 0–1: cuánto mira la cara
      // de la pieza (q[2]: 'frente' o 'atras') hacia la cámara
      if (res && st.puntos) res.puntos = st.puntos.map(function (q) {
        var m = groupMatrix(q[0], st, memo), r = punto(vp, m, q[1], w, h), p3 = q[1];
        var wz = m[2] * p3[0] + m[6] * p3[1] + m[10] * p3[2] + m[14], wx = m[0] * p3[0] + m[4] * p3[1] + m[8] * p3[2] + m[12];
        var vx = eye[0] - wx, vz = eye[2] - wz, l = Math.hypot(vx, vz) || 1, vis = !q[2] ? 1 : Math.max(0, Math.min(1, ((q[2] === 'frente' ? vz : -vz) / l - 0.15) * 3));
        return r ? [x + r[0], y + r[1], vis] : null;
      });
      return res;
    };
    function punto(vp, m, q, w, h) {               // un punto de un grupo, en px del lienzo
      var wp = [m[0] * q[0] + m[4] * q[1] + m[8] * q[2] + m[12], m[1] * q[0] + m[5] * q[1] + m[9] * q[2] + m[13], m[2] * q[0] + m[6] * q[1] + m[10] * q[2] + m[14]];
      var cx = vp[0] * wp[0] + vp[4] * wp[1] + vp[8] * wp[2] + vp[12], cy = vp[1] * wp[0] + vp[5] * wp[1] + vp[9] * wp[2] + vp[13], cq = vp[3] * wp[0] + vp[7] * wp[1] + vp[11] * wp[2] + vp[15];
      return cq > 0 ? [(cx / cq * 0.5 + 0.5) * w, (1 - (cy / cq * 0.5 + 0.5)) * h] : null;
    }
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); API.listo = false; API.ocultar(); });
    API.listo = true;
    window.dispatchEvent(new Event('taco3d-listo'));
  }
})();
