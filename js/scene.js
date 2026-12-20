/* Avio Protocol — particle scene that morphs between six formations (no dependencies).
   window.AvioScene.set(t) moves the scene to chapter position t (0..5, fractional = in between). */
(function () {
  'use strict';
  var cv = document.getElementById('scene');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 0, H = 0, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // seeded random: same layout on every load
  var seed = 11;
  function rnd() { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }

  var N = W < 720 ? 1000 : 1800;
  var R = new Float32Array(N * 3);
  for (var i = 0; i < N * 3; i++) R[i] = rnd();
  var TAU = Math.PI * 2;

  function ball(o, a, b, r, x, y, z) {
    var th = a * TAU, ph = Math.acos(2 * b - 1);
    o[0] = x + r * Math.sin(ph) * Math.cos(th);
    o[1] = y + r * Math.cos(ph);
    o[2] = z + r * Math.sin(ph) * Math.sin(th);
  }
  // 12 edges of a unit cube as corner index pairs
  var C = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
  var E = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
  function cubeEdge(o, e, u, s, x, y, z) {
    var p = C[E[e][0]], q = C[E[e][1]];
    o[0] = x + s * (p[0] + (q[0] - p[0]) * u);
    o[1] = y + s * (p[1] + (q[1] - p[1]) * u);
    o[2] = z + s * (p[2] + (q[2] - p[2]) * u);
  }

  // each formation maps particle (fraction f, randoms a b c, time tm) -> o = [x, y, z]
  var SHAPES = [
    // 00 — flight: two swept wings around a bright core
    function (o, f, a, b, c, tm) {
      if (f < 0.18) return ball(o, a, b, 0.16 + c * 0.05, 0, 0.05, 0);
      var s = a * 2 - 1, k = Math.abs(s);
      o[0] = s * 1.35;
      o[1] = 0.12 - k * 0.62 + Math.sin(tm * 1.3 + k * 4) * 0.06 * k + (c - 0.5) * 0.06;
      o[2] = (b - 0.5) * 0.7 * (1 - k * 0.8) - k * 0.35;
    },
    // 01 — read: a chain of blocks with data flowing along it
    function (o, f, a, b, c, tm) {
      var n = 5;
      if (f < 0.25) {
        var u = (a + tm * 0.08) % 1;
        o[0] = -1.2 + u * 2.4; o[1] = 0.5 - u * 1.0 + (b - 0.5) * 0.04; o[2] = (c - 0.5) * 0.04;
        return;
      }
      var k = Math.floor(a * n), x = -1.2 + k * 0.6, y = 0.5 - k * 0.25;
      cubeEdge(o, Math.floor(b * 12), c, 0.17, x, y, 0);
    },
    // 02 — connect: a hub wired to six client nodes on a ring
    function (o, f, a, b, c, tm) {
      if (f < 0.15) return ball(o, a, b, 0.2, 0, 0, 0);
      var k = Math.floor(a * 6), ang = k / 6 * TAU + tm * 0.12;
      var nx = Math.cos(ang) * 1.05, nz = Math.sin(ang) * 1.05, ny = Math.sin(ang * 2) * 0.12;
      if (f < 0.6) return ball(o, b, c, 0.1, nx, ny, nz);
      var u = (b + tm * 0.25) % 1;
      o[0] = nx * u; o[1] = ny * u; o[2] = nz * u;
    },
    // 03 — control: a dome shield over the core, with a guard ring
    function (o, f, a, b, c, tm) {
      if (f < 0.15) return ball(o, a, b, 0.18, 0, 0.1, 0);
      if (f < 0.35) {
        var g = a * TAU + tm * 0.3;
        o[0] = Math.cos(g) * 1.05; o[1] = -0.15 + (b - 0.5) * 0.03; o[2] = Math.sin(g) * 1.05;
        return;
      }
      var th = a * TAU, lat = Math.floor(b * 8) / 8 * Math.PI / 2;
      if (c < 0.5) lat = b * Math.PI / 2;
      var r = 0.9;
      o[0] = r * Math.cos(lat) * Math.cos(th); o[1] = -0.15 + r * Math.sin(lat); o[2] = r * Math.cos(lat) * Math.sin(th);
    },
    // 04 — build: a double helix rising into a tower
    function (o, f, a, b, c, tm) {
      var y = a * 2 - 1, ang = y * 5 + tm * 0.6 + (f < 0.5 ? 0 : Math.PI);
      if (c < 0.12) {
        var u = b;
        o[0] = Math.cos(ang) * 0.45 * (2 * u - 1); o[1] = y * 0.95; o[2] = Math.sin(ang) * 0.45 * (2 * u - 1);
        return;
      }
      o[0] = Math.cos(ang) * 0.45 + (b - 0.5) * 0.03; o[1] = y * 0.95; o[2] = Math.sin(ang) * 0.45;
    },
    // 05 — live: a globe of networks with an orbit ring and satellites
    function (o, f, a, b, c, tm) {
      if (f < 0.55) return ball(o, a, b, 0.72, 0, 0, 0);
      if (f < 0.8) {
        var g = a * TAU + tm * 0.2;
        o[0] = Math.cos(g) * 1.25; o[1] = Math.sin(g) * 0.28; o[2] = Math.sin(g) * 1.2;
        return;
      }
      var k = Math.floor(a * 13), ang = k / 13 * TAU + tm * 0.2;
      ball(o, b, c, 0.045, Math.cos(ang) * 1.25, Math.sin(ang) * 0.28, Math.sin(ang) * 1.2);
    }
  ];

  var target = +(cv.getAttribute('data-shape') || 0), t = target;
  var mx = 0, my = 0, px = 0, py = 0;
  window.addEventListener('pointermove', function (e) {
    mx = e.clientX / W - 0.5; my = e.clientY / H - 0.5;
  }, { passive: true });

  var A = [0, 0, 0], B = [0, 0, 0];
  function smooth(v) { return v * v * (3 - 2 * v); }

  function frame(now) {
    var tm = reduce ? 0 : now / 1000;
    t += (target - t) * 0.09;
    px += (mx - px) * 0.05; py += (my - py) * 0.05;
    var i0 = Math.floor(t), i1 = Math.min(i0 + 1, SHAPES.length - 1), k = smooth(t - i0);
    var swing = Math.sin(k * Math.PI) * 0.35;

    var wide = W > 900;
    var cx = wide ? W * 0.64 : W * 0.5, cy = wide ? H * 0.5 : H * 0.26;
    var scale = Math.min(W * (wide ? 0.24 : 0.36), H * (wide ? 0.34 : 0.22));
    var rot = tm * 0.14 + px * 0.8, tilt = 0.32 + py * 0.4;
    var cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);

    ctx.clearRect(0, 0, W, H);
    // soft core glow
    var gl = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 1.3);
    gl.addColorStop(0, 'rgba(94,242,194,.10)');
    gl.addColorStop(0.5, 'rgba(255,181,71,.03)');
    gl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);

    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < N; i++) {
      var a = R[i * 3], b = R[i * 3 + 1], c = R[i * 3 + 2], f = i / N;
      SHAPES[i0](A, f, a, b, c, tm);
      SHAPES[i1](B, f, a, b, c, tm);
      var x = A[0] + (B[0] - A[0]) * k, y = A[1] + (B[1] - A[1]) * k, z = A[2] + (B[2] - A[2]) * k;
      var m = 1 + swing * (0.5 + c);
      x *= m; y *= m; z *= m;
      // rotate around y, then tilt around x
      var x1 = x * cr - z * sr, z1 = x * sr + z * cr;
      var y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;
      var p = 3.2 / (3.2 + z2);
      var sx = cx + x1 * scale * p, sy = cy - y2 * scale * p;
      var depth = Math.max(0.15, Math.min(1, 0.65 - z2 * 0.45));
      var sz = (0.7 + c * 1.1) * p;
      var warm = c > 0.82;
      ctx.fillStyle = warm ? 'rgba(255,181,71,' + depth * 0.9 + ')'
                           : (c < 0.08 ? 'rgba(238,244,241,' + depth + ')' : 'rgba(94,242,194,' + depth * 0.75 + ')');
      ctx.fillRect(sx, sy, sz, sz);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(function (n) { cv.classList.add('on'); frame(n); });

  window.AvioScene = {
    set: function (v) { target = v; if (reduce) requestAnimationFrame(frame); }
  };
})();
