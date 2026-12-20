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

  // the logo, in its 1024 grid: [x, y, w, h, colour index]
  var LOGO = [[427,119,170,153,0],[324,324,376,153,1],[222,529,580,153,2],[120,734,290,170,3],[615,734,290,170,3]];
  var LOGO_RGB = [[196,181,253],[167,139,250],[139,92,246],[124,58,237]];
  var LOGO_CUM = (function () {
    var tot = 0, out = [];
    LOGO.forEach(function (r) { tot += r[2] * r[3]; out.push(tot); });
    return out.map(function (v) { return v / tot; });
  })();
  function logo(o, a, b, c, tm) {
    var k = 0; while (a > LOGO_CUM[k]) k++;
    var r = LOGO[k], rad = 36, u, v;
    if (c < 0.3) { // outline: walk the perimeter so edges read crisp
      var per = 2 * (r[2] + r[3]), d = b * per;
      if (d < r[2]) { u = d; v = 0; }
      else if (d < r[2] + r[3]) { u = r[2]; v = d - r[2]; }
      else if (d < 2 * r[2] + r[3]) { u = 2 * r[2] + r[3] - d; v = r[3]; }
      else { u = 0; v = per - d; }
    } else { // fill
      var s1 = (a * 7919) % 1, s2 = (b * 104729) % 1;
      u = s1 * r[2]; v = s2 * r[3];
    }
    // round the corners
    var qx = Math.min(Math.max(u, rad), r[2] - rad), qy = Math.min(Math.max(v, rad), r[3] - rad);
    var dx = u - qx, dy = v - qy, dl = Math.sqrt(dx * dx + dy * dy);
    if (dl > rad) { u = qx + dx / dl * rad; v = qy + dy / dl * rad; }
    o[0] = (r[0] + u - 512) / 430;
    o[1] = -(r[1] + v - 512) / 430 + Math.sin(tm * 1.4 + k) * 0.012;
    o[2] = c < 0.3 ? (b > 0.5 ? 0.06 : -0.06) : (c - 0.65) * 0.16;
    o[3] = r[4];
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
    // 05 — live: the Avio logo, five stacked blocks, each in its own violet
    function (o, f, a, b, c, tm) { logo(o, a, b, c, tm); }
  ];

  var target = +(cv.getAttribute('data-shape') || 0), t = target;
  var mx = 0, my = 0, px = 0, py = 0;
  window.addEventListener('pointermove', function (e) {
    mx = e.clientX / W - 0.5; my = e.clientY / H - 0.5;
  }, { passive: true });

  var A = [0, 0, 0, -1], B = [0, 0, 0, -1];
  function smooth(v) { return v * v * (3 - 2 * v); }
  var LAST = SHAPES.length - 1;
  var rot = 0, prev = 0;

  function frame(now) {
    var tm = reduce ? 0 : now / 1000, dt = Math.min(0.05, tm - prev); prev = tm;
    t += (target - t) * 0.09;
    px += (mx - px) * 0.05; py += (my - py) * 0.05;
    var i0 = Math.floor(t), i1 = Math.min(i0 + 1, LAST), k = smooth(t - i0);
    var swing = Math.sin(k * Math.PI) * 0.35;
    // how much of the logo is showing: the logo faces the viewer instead of spinning
    var wL = smooth(Math.max(0, Math.min(1, t - (LAST - 1))));
    rot += dt * 0.14 * (1 - wL);
    if (wL > 0) { var face = Math.round(rot / TAU) * TAU; rot += (face - rot) * 0.06 * wL; }

    var wide = W > 900;
    var cx = wide ? W * 0.64 : W * 0.5, cy = wide ? H * 0.5 : H * 0.26;
    var scale = Math.min(W * (wide ? 0.24 : 0.36), H * (wide ? 0.34 : 0.22));
    var ry = rot + px * (0.8 - wL * 0.4) + wL * Math.sin(tm * 0.5) * 0.25;
    var tilt = 0.32 * (1 - wL) + py * 0.4 * (1 - wL * 0.5);
    var cr = Math.cos(ry), sr = Math.sin(ry), ct = Math.cos(tilt), st = Math.sin(tilt);

    ctx.clearRect(0, 0, W, H);
    // soft core glow
    var gl = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 1.3);
    gl.addColorStop(0, 'rgba(139,92,246,' + (0.12 + wL * 0.08) + ')');
    gl.addColorStop(0.5, 'rgba(196,181,253,.03)');
    gl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);

    // solid block faces fade in under the particles as the logo forms
    if (wL > 0.01) {
      LOGO.forEach(function (r) {
        var rad = 36, pts = [], cs = [[r[2] - rad, rad, -0.5], [r[2] - rad, r[3] - rad, 0], [rad, r[3] - rad, 0.5], [rad, rad, 1]];
        cs.forEach(function (q) {
          for (var j = 0; j <= 6; j++) {
            var an = (q[2] + j / 12) * Math.PI;
            var u = q[0] + Math.cos(an) * rad, v = q[1] + Math.sin(an) * rad;
            var X = (r[0] + u - 512) / 430, Y = -(r[1] + v - 512) / 430;
            var x1 = X * cr, z1 = X * sr, y2 = Y * ct - z1 * st, z2 = Y * st + z1 * ct, pp = 3.2 / (3.2 + z2);
            pts.push(cx + x1 * scale * pp, cy - y2 * scale * pp);
          }
        });
        var L = LOGO_RGB[r[4]];
        ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
        for (var j = 2; j < pts.length; j += 2) ctx.lineTo(pts[j], pts[j + 1]);
        ctx.closePath();
        ctx.fillStyle = 'rgba(' + L.join(',') + ',' + (wL * 0.16).toFixed(3) + ')';
        ctx.fill();
        ctx.strokeStyle = 'rgba(' + L.join(',') + ',' + (wL * 0.35).toFixed(3) + ')';
        ctx.lineWidth = 1; ctx.stroke();
      });
    }

    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < N; i++) {
      var a = R[i * 3], b = R[i * 3 + 1], c = R[i * 3 + 2], f = i / N;
      A[3] = B[3] = -1;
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
      // base colour: violet, some lavender, a few near-white sparks
      var cr0 = c > 0.82 ? 196 : c < 0.08 ? 242 : 139,
          cg0 = c > 0.82 ? 181 : c < 0.08 ? 239 : 92,
          cb0 = c > 0.82 ? 253 : c < 0.08 ? 250 : 246;
      // blend toward the block colour while the logo forms
      var w = (A[3] >= 0 ? 1 - k : 0) + (B[3] >= 0 ? k : 0), L = LOGO_RGB[A[3] >= 0 ? A[3] : B[3] >= 0 ? B[3] : 0];
      var rr = cr0 + (L[0] - cr0) * w, gg = cg0 + (L[1] - cg0) * w, bb = cb0 + (L[2] - cb0) * w;
      var al = depth * (0.8 + w * 0.2);
      ctx.fillStyle = 'rgba(' + (rr | 0) + ',' + (gg | 0) + ',' + (bb | 0) + ',' + al.toFixed(3) + ')';
      ctx.fillRect(sx, sy, sz + w * 0.6, sz + w * 0.6);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(function (n) { cv.classList.add('on'); frame(n); });

  window.AvioScene = {
    set: function (v) { target = v; if (reduce) requestAnimationFrame(frame); }
  };
})();
