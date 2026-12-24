/* 나옴 회사 사이트: 카드가 쏟아져 나와 페이지마다 다른 모양이 되는 화면. 바깥 라이브러리 없이 WebGL2만 씀 */
(function () {
'use strict';
var D = document, W = window, root = D.documentElement;
var PAGES = JSON.parse(D.getElementById('pages').textContent), IDS = PAGES.map(function (p) { return p.id; });
var $ = function (s) { return D.querySelector(s); }, ST = JSON.parse(D.getElementById('stats').textContent), WK = ST.weeks; ST = ST.list;
var calm = W.matchMedia('(prefers-reduced-motion: reduce)');
var cv = $('#world'), gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
if (!gl) root.classList.add('flat');

/* ---------- 작은 수학 ---------- */
var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, floor = Math.floor;
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function mix(a, b, t) { return a + (b - a) * t; }
function fr(x) { return x - floor(x); }
function ss(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
function eio(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
function eo(x) { return 1 - Math.pow(1 - x, 4); }
var seed = 7; function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function hex(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }

/* ---------- 색 ---------- */
var K = '#0b0b0b', Wt = '#ffffff', R = '#ff4a1c', B = '#1b2bff', Y = '#ffd21f', G = '#16c47f', P = '#ff7ab8', V = '#7a3cff';
var TH = {
  home: { bg: R, ui: K, set: [[Wt, K, 17], [K, Wt, 1.4], [Y, K, 1.4]] },
  story: { bg: K, ui: Wt, set: [[Wt, K, 12], [R, K, 3], [Y, K, 2], [P, K, 2]] },
  video: { bg: B, ui: Wt, set: [[Wt, '#0a1290', 1]] },
  channel: { bg: Y, ui: K, set: [[R, K, 1], [Wt, K, 1], [B, Wt, 1], [K, Y, 1], [P, K, 1], [G, K, 1], [V, Wt, 1], ['#ff9f1c', K, 1]] },
  program: { bg: G, ui: K, set: [[Wt, K, 8], [Y, K, 2], [P, K, 1]] },
  record: { bg: Wt, ui: K, set: [[K, Wt, 1], [R, K, 0]] },
  contact: { bg: P, ui: K, set: [[Wt, K, 8], [K, P, 4], [Y, K, 2], [B, Wt, 1]] }
};
IDS.forEach(function (k) { var t = TH[k]; t.bgc = hex(t.bg); t.sum = 0; t.c = t.set.map(function (s) { t.sum += s[2]; return { p: hex(s[0]), i: hex(s[1]), to: t.sum }; }); });

/* ---------- 카드 ---------- */
var small = min(screen.width, screen.height) < 700, N = small ? 780 : 1240;
var h1 = [], h2 = [], h3 = [], h4 = [], cell = new Float32Array(N), i;
for (i = 0; i < N; i++) { h1.push(rnd()); h2.push(rnd()); h3.push(rnd()); h4.push(rnd()); cell[i] = 3 + floor(rnd() * 45); }
cell[0] = 1;
var F3 = function (n) { return new Float32Array(N * n); };
var pos = F3(3), p0 = F3(3), pc = F3(3), quat = F3(4), q0 = F3(4), sc = F3(2), s0 = F3(2), col = F3(6), c0 = F3(6), c1 = F3(6), dl = F3(1), off = F3(1), wall = F3(1), curl = F3(1);
var STR = 18, buf = new Float32Array(N * STR);
var O = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, w: 1, h: 1.25 };
function setO(x, y, z, rx, ry, rz, w, h) { O.x = x; O.y = y; O.z = z; O.rx = rx; O.ry = ry; O.rz = rz; O.w = w; O.h = h; }

/* 화면 크기 (거리 20에서 보이는 세계의 너비 W, 높이 H) */
var FOV = 38 * PI / 180, CD = 20, S = { W: 24, H: 13.77, a: 1.78, tall: false, px: 1, py: 1 };

/* ---------- 모양 1: 나옴 글자 ---------- */
var L = [], hole = { x: 0, y: 0, w: 1, h: 1 };
function letters() {
  var na = [[0, 90, 112, 365], [0, 455, 340, 105], [410, 0, 115, 700], [525, 290, 115, 105]], om = [[932, 192, 96, 52], [720, 244, 520, 74], [720, 355, 520, 62], [720, 638, 520, 62], [720, 417, 62, 221], [1178, 417, 62, 221]];
  var tall = S.tall, bw = tall ? 640 : 1240, bh = tall ? 1500 : 700;
  var k = tall ? min(S.W * .8 / bw, S.H * .6 / bh) : min(S.W * .8 / bw, S.H * .565 / bh), oy = tall ? S.H * .045 : S.H * .105;
  function X(x, g) { return (tall ? (g ? x - 980 : x - 320) : x - 620) * k; }
  function Yy(y, g) { return (bh / 2 - y - (tall && g ? 800 : 0)) * k + oy; }
  var want = N * (small ? .84 : .74), c = 26, best = null;
  for (; c > 13; c -= .5) { var l = build(c); if (l.length <= want) best = l; else break; }
  function build(cw) {
    var l = [], ch = cw * 1.25;
    [[na, 0], [om, 1]].forEach(function (s) {
      s[0].forEach(function (r) {
        var nx = max(1, Math.round(r[2] / cw)), ny = max(1, Math.round(r[3] / ch)), w = r[2] / nx, h = r[3] / ny;
        for (var a = 0; a < nx; a++) for (var b = 0; b < ny; b++) l.push([X(r[0] + (a + .5) * w, s[1]), Yy(r[1] + (b + .5) * h, s[1]), w * k * .9, h * k * .92, 0]);
      });
    });
    var nr = max(2, Math.round(58 / ch)), rw = 58 / nr;
    for (var q = 0; q < nr; q++) { var rad = 44 + rw * (q + .5), m = Math.round(TAU * rad / cw); for (var j = 0; j < m; j++) { var an = j / m * TAU; l.push([X(980 + cos(an) * rad, 1), Yy(102 + sin(an) * rad, 1), TAU * rad / m * k * .92, rw * k * .92, -an - PI / 2]); } }
    return l;
  }
  L = best || build(26);
  hole = { x: X(980, 1), y: Yy(527.5, 1), w: 396 * k, h: 221 * k };
}
function drift(i, t, zf) { /* 떠다니는 나머지 카드 */
  var near = h4[i] > .93 && zf, z = near ? 4 + h3[i] * 5 : -4 - h3[i] * 24, k = (CD - z) / CD, y = fr(h2[i] + t * (.012 + h3[i] * .03));
  var x = (h1[i] - .5) * S.W * 1.25; if (near) x = (h1[i] < .5 ? -1 : 1) * S.W * (.46 + h3[i] * .12);
  else if (zf || !S.tall) { if (h4[i] > (S.tall ? .82 : .62)) x = (h1[i] < .5 ? -1 : 1) * S.W * ((S.tall ? .47 : zf ? .42 : .5) + fr(h1[i] * 7) * .2); else if (!zf) z = -60; else { z = -19 - h3[i] * 20; k = (CD - z) / CD; } }
  if (z === -60) k = (CD - z) / CD;
  setO(x * k, (y - .5) * S.H * 1.5 * k, z, sin(t * .5 + i) * .7, t * (.3 + h1[i] * .7) + i, sin(t * .3 + i * 2) * .5, .95, 1.19);
}
var FM = {
  home: function (i, t) {
    if (i === 0) { setO(hole.x, hole.y, .12, sin(t * .9) * .03, sin(t * .7) * .07, 0, hole.w * .97, hole.h * .97); return; }
    if (i <= L.length) {
      var l = L[i - 1], ph = fr((t * .16 - l[0] / S.W * .55 - l[1] / S.H * .16) + 1), f = ph < .16 ? eio(ph / .16) * TAU : 0;
      setO(l[0], l[1], sin(l[0] * .6 + t * 1.8 + l[1] * .35) * .16 + sin(f / 2) * .5, 0, f + sin(l[0] * .6 + t * 1.8) * .1, l[4], l[2], l[3]); return;
    }
    drift(i, t, true);
  },
  /* 카드 터널 + 앞에서 넘어가는 큰 카드 */
  story: function (i, t) {
    if (i < 10) {
      var k = t * .62, kf = floor(k), e = eio(clamp((k - kf) * 1.7 - .7, 0, 1)), d = ((i - kf) % 10 + 10) % 10 - e, w = S.tall ? S.W * .56 : S.H * .39, cx = S.tall ? 0 : S.W * .2, cy = S.tall ? S.H * .13 : S.H * .02;
      if (d < 0) { var g = -d; setO(cx - g * S.W * .75, cy + g * 3, 3 + g * 7, -.1, -.12 - g * 1.8, g * .7, w, w * 1.25); }
      else setO(cx + d * w * .07, cy + d * w * .035, 3 - d * .7, 0, -.12, -d * .035 * (i % 2 ? 1 : -1), w, w * 1.25);
      return;
    }
    var u = fr(i / N * 1 + t * .035), z = mix(-95, 19.5, u), a = i * 2.39996 + t * .06, r = (S.tall ? 4.4 : 6.6) + h2[i] * 5 + sin(z * .08) * 1.2, q = 1.35 + h3[i] * .9;
    setO(cos(a) * r * (S.tall ? .8 : 1.25), sin(a) * r, z, sin(a) * .75, -cos(a) * .75, sin(i) * .12, q, q * 1.25);
  },
  /* 카드 뒤집기 전광판 */
  video: function (i, t) {
    if (i >= wc * wr) { drift(i, t, false); return; }
    var c = i % wc, r = floor(i / wc), u = (c + .5) / wc - .5, arc = S.tall ? .5 : .95, rad = wW / arc, th = u * arc;
    setO(rad * sin(th), (.5 - (r + .5) / wr) * wH + (S.tall ? S.H * .12 : S.H * .07), rad * (1 - cos(th)) * .9, wall[i], -th, 0, wW / wc * .9, wH / wr * .92);
  },
  /* 서로 다른 여덟 채널 */
  channel: function (i, t) {
    var j = i % 8, m = floor(i / 8), M = floor(N / 8), x, y, z, nx, ny, nz, a, b, k, s = .36, u = (m + .5) / M;
    if (j === 0) { y = 1 - 2 * u; k = Math.sqrt(1 - y * y); a = m * 2.39996; x = nx = cos(a) * k; ny = y; z = nz = sin(a) * k; }
    else if (j === 1) { var f = m % 6, q = floor(m / 6), n = Math.ceil(Math.sqrt(M / 6)); a = ((q % n) + .5) / n * 1.7 - .85; b = (floor(q / n) + .5) / n * 1.7 - .85; var o = .87, sg = f % 2 ? 1 : -1; if (f < 2) { x = o * sg; y = a; z = b; nx = sg; ny = nz = 0; } else if (f < 4) { x = a; y = o * sg; z = b; ny = sg * .999; nx = nz = 0; } else { x = a; y = b; z = o * sg; nz = sg; nx = ny = 0; } }
    else if (j === 2) { a = floor(m / 5) / floor(M / 5) * TAU; b = m % 5 / 5 * TAU + t; k = .95 + .34 * cos(b); x = cos(a) * k; z = sin(a) * k; y = .34 * sin(b); nx = cos(a) * cos(b); nz = sin(a) * cos(b); ny = sin(b); }
    else if (j === 3) { a = m % 15 / 15 * TAU + floor(m / 15) * .2; y = (floor(m / 15) / floor(M / 15) - .45) * 2.4; x = cos(a) * .62; z = sin(a) * .62; nx = cos(a); nz = sin(a); ny = 0; }
    else if (j === 4) { a = m * 2.39996; k = Math.sqrt(u); y = 1 - 2 * k; x = cos(a) * k * 1.05; z = sin(a) * k * 1.05; nx = cos(a) * .85; nz = sin(a) * .85; ny = .5; }
    else if (j === 5) { a = u * 11 + (m % 2) * PI; y = (u - .5) * 2.6; x = cos(a) * .75; z = sin(a) * .75; nx = cos(a); nz = sin(a); ny = 0; }
    else if (j === 6) { if (m < M * .55) { u = (m + .5) / (M * .55); y = (1 - 2 * u) * .7; k = Math.sqrt(max(0, .49 - y * y)); a = m * 2.39996; x = cos(a) * k; z = sin(a) * k; nx = x / .7; ny = y / .7; nz = z / .7; } else { a = m * 1.234 + t * .6; k = 1.15 + (m % 3) * .17; x = cos(a) * k; z = sin(a) * k; y = x * .25; nx = 0; ny = .98; nz = .1; } }
    else { a = Math.sqrt(u) * 13; k = Math.sqrt(u) * 1.3; x = cos(a) * k; y = sin(a) * k; z = sin(k * 5 - t * 3) * .16; nx = 0; ny = 0; nz = m % 2 ? 1 : -1; }
    var spin = t * (.45 + j * .09) * (j % 2 ? -1 : 1), cs = cos(spin), sn = sin(spin), X = x * cs + z * sn, Z = -x * sn + z * cs; if (j === 7) { X = x * cos(sin(t) * .6); Z = z + x * sin(sin(t) * .6); }
    var big, cx, cy, cz, fd = 1;
    if (S.tall) { u = fr(j / 8 + t * .035); a = u * TAU * 1.5; big = S.W * .185; cx = sin(a) * S.W * .26; cy = (u - .4) * S.H * .98; cz = cos(a) * 2; fd = ss(0, .1, u) * ss(1, .9, u); }
    else { a = j / 8 * TAU + t * .22; big = S.H * .125; cx = sin(a) * S.W * .3 + S.W * .1; cz = cos(a) * 6 - 1; cy = -cos(a) * S.H * .1 + S.H * .1 + sin(t * 1.3 + j) * .2; }
    big *= fd; s *= big;
    setO(cx + X * big, cy + y * big, cz + Z * big, -Math.asin(clamp(ny, -1, 1)), Math.atan2(nx, nz) + (j === 7 ? sin(t) * .6 : spin), 0, s * .82, s);
  },
  /* 빈 카드가 문을 지나면 글이 찍혀 나오는 공장 */
  program: function (i, t) {
    var tl = S.tall, ln = tl ? 3 : 8, per = tl ? 15 : 36, nl = ln * per, gx = 0, X = tl ? 14 : S.W * .85, gap = tl ? 1.75 : 2;
    if (i < nl) {
      var l = i % ln, m = floor(i / ln), u = fr(m / per + t * (.03 + .006 * (l % 3)) + l * .037), x = mix(-X, X, u) + gx, g = ss(-1.3, 1.3, x - gx), up = Math.exp(-(x - gx) * (x - gx) * .55);
      setO(x, up * 2.3 - 1.2, (l - (ln - 1) / 2) * gap, -1.2 + PI * (1 - g) + up * .2, tl ? -PI / 2 : 0, 0, tl ? 1.34 : 1.02, 1.62); return;
    }
    var ng = small ? 110 : 170;
    if (i < nl + ng) { /* 문 */
      var v = (i - nl + .5) / ng, zz = (ln * gap + 1) / 2, hh = 5.2, per2 = hh * 2 + zz * 2, d = v * per2;
      if (d < hh) setO(gx, d - 2, zz, 0, PI / 2, 0, .8, .5); else if (d < hh + zz * 2) setO(gx, hh - 2, zz - (d - hh), 0, PI / 2, PI / 2, .8, .5); else setO(gx, hh - 2 - (d - hh - zz * 2), -zz, 0, PI / 2, 0, .8, .5); return;
    }
    var w = fr(h1[i] + t * (.16 + h2[i] * .1)), sx = .55 + h3[i] * .5; /* 문 위로 솟는 카드 */
    setO(gx + w * (5 + h4[i] * 17), 1 + w * (12 + h3[i] * 8) - w * w * 22, (h2[i] - .5) * (tl ? 9 : 20) * (0.5 + w * .9), w * 9 + i, w * 7 * (h3[i] - .3) + i, i, sx, sx * 1.25);
  },
  /* 숫자 */
  record: function (i, t) {
    var a = NUM[numStep];
    if (i < a.length && ST[numStep].boom) { /* 부풀다 터지고 다시 모임 */
      var q = a[i], T = fr(t / 4) * 4, e = T < 2.7 ? 0 : T < 3.1 ? eo((T - 2.7) / .4) : 1 - eio(clamp((T - 3.1) / .85, 0, 1)), sw = T > 2.1 && T < 2.7 ? 1 - .1 * ss(2.1, 2.7, T) : 1, r = .5 + h1[i] * 1.1;
      setO(q[6] + (q[0] - q[6]) * (sw + e * r) + (h2[i] - .5) * 3 * e, q[7] + (q[1] - q[7]) * (sw + e * r) + (h3[i] - .5) * 3 * e, e * h4[i] * 9, e * h1[i] * 7, e * (h2[i] - .5) * 9, e * (h3[i] - .5) * 5, q[2] * (1 + e * .7), q[3] * (1 + e * .7)); return;
    }
    if (i < a.length) {
      var l = a[i], ph = fr(t * .2 - l[0] / S.W * .6 + 1), f = ph < .16 ? eio(ph / .16) * TAU : 0;
      if (l[5]) setO(l[0], l[1], sin(l[0] * .5 + t * 2) * .12, 0, f + (h1[i] - .5) * .5, (h2[i] - .5) * .05, l[2], l[3]); else setO(l[0], l[1], sin(l[0] * .5 + t * 2) * .14, f, sin(l[0] * .4 + t * 1.6) * .12, 0, l[2], l[3]); return;
    }
    var z = -15 - h3[i] * 30, k = (CD - z) / CD, y = fr(h2[i] + t * (.05 + h4[i] * .09)); /* 위로 끝없이 오르는 카드 */
    setO((h1[i] - .5) * S.W * 1.3 * k, (y - .5) * S.H * 1.35 * k, z, .2, sin(i + t) * .5, 0, .9, 1.13);
  },
  /* 한가운데로 빨려 드는 소용돌이 */
  contact: function (i, t) {
    var u = fr(i / N + t * (.045 + boost * .3)), r = mix(S.tall ? 11 : 17, .15, Math.pow(u, .62)), a = i * 2.39996 + u * 7 + t * .15, q = mix(1.5, .25, u);
    setO(cos(a) * r, sin(a) * r * .86 + S.H * (S.tall ? .1 : .06), mix(7, -26, u * u), sin(a) * .5 + .1, -cos(a) * .5, a + PI / 2, q, q * 1.25);
  },
  suck: function (i) { setO(hole.x + (h1[i] - .5) * .5, hole.y + (h2[i] - .5) * .3, -.6 - h3[i] * 2, h1[i] * 6, h2[i] * 6, h3[i] * 6, .12, .15); }
};
var boost = 0;

/* 실적: 카드로 만드는 큰 글자와 막대 */
var NUM = [], numStep = 0, wc = 44, wr = 20, wW = 16, wH = 9, PER = small ? 3e5 : 2e5;
function numbers() { NUM = ST.map(function (st) { return st.w ? word(st.w) : bars(); }); }
function word(str) {
  var up = S.tall && str.length > 1, one = str.length === 1, F = 200, c = D.createElement('canvas'), w = c.width = up ? 240 : 220 * str.length, h = c.height = (up ? 172 * str.length : 210) + 60, x = c.getContext('2d', { willReadFrequently: true });
  x.font = F + 'px "Black Han Sans",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (up) str.split('').forEach(function (ch, i) { x.fillText(ch, w / 2, 115 + i * 172); }); else x.fillText(str, w / 2, h / 2);
  var d = x.getImageData(0, 0, w, h).data, W1 = w + 1, I = new Float64Array(W1 * (h + 1)), x0 = w, x1 = 0, y0 = h, y1 = 0, i, j;
  for (j = 0; j < h; j++) for (i = 0; i < w; i++) { var v = d[(j * w + i) * 4 + 3] / 255; if (v > .5) { x0 = min(x0, i); x1 = max(x1, i + 1); y0 = min(y0, j); y1 = max(y1, j + 1); } I[(j + 1) * W1 + i + 1] = v + I[j * W1 + i + 1] + I[(j + 1) * W1 + i] - I[j * W1 + i]; }
  var bw = x1 - x0, bh = y1 - y0, f = min(S.W * .9 / bw, S.H * (S.tall ? .5 : one ? .72 : .47) / bh), ox = S.tall || !one ? 0 : S.W * .2, oy = S.H * (S.tall ? .165 : one ? .015 : .16), out = [];
  for (var n = 110; n > 8; n--) { /* 카드 수에 맞는 가장 촘촘한 칸 찾기 */
    var cw = bw / n, rows = max(1, Math.round(bh / (cw * 1.2))), ch = bh / rows; out = [];
    for (j = 0; j < rows; j++) for (i = 0; i < n; i++) {
      var a = Math.round(x0 + i * cw), b = Math.round(x0 + (i + 1) * cw), e = Math.round(y0 + j * ch), g = Math.round(y0 + (j + 1) * ch), cov = (I[g * W1 + b] - I[e * W1 + b] - I[g * W1 + a] + I[e * W1 + a]) / ((b - a) * (g - e));
      if (cov > .42) { var k = cov > .8 ? 1 : .55 + cov * .5; out.push([((i + .5) * cw - bw / 2) * f + ox, (bh / 2 - (j + .5) * ch) * f + oy, cw * f * .9 * k, ch * f * .92 * k, 0, 0, ox, oy]); }
    }
    if (out.length <= N * .92) break;
  }
  return out;
}
function bars() { /* 카드 한 장 = 조회수 PER, 한 줄 = 한 주 */
  var out = [], w = S.W * .9 / WK.length, top = max.apply(null, WK) / PER, h = S.H * (S.tall ? .5 : .47) / top, y0 = S.H * (S.tall ? -.09 : -.05), sorted = WK.slice().sort(function (a, b) { return b - a; });
  WK.forEach(function (v, k) { for (var j = 0, n = Math.round(v / PER); j < n; j++) out.push([(k - (WK.length - 1) / 2) * w, y0 + (j + .5) * h, w * .84, h * .8, v >= sorted[4] ? 1 : 0, 1]); });
  return out.slice(0, N);
}

/* 전광판 그림 */
var wcv = D.createElement('canvas'), wx = wcv.getContext('2d', { willReadFrequently: true }), wallT = -1, wallBits = null;
var LOGO = [new Path2D('M0 90H112V455H340V560H0Z M410 0H525V290H640V395H525V700H410Z M932 190H1028V244H1240V318H720V244H932Z'), new Path2D('M980 0a102 102 0 1 1 0 204a102 102 0 1 1 0-204Z M980 58a44 44 0 1 0 0 88a44 44 0 1 0 0-88Z M720 355H1240V700H720Z M782 417V638H1178V417Z')];
function logo(c, x, y, w) { c.save(); c.translate(x, y); c.scale(w / 1240, w / 1240); c.fill(LOGO[0]); c.fill(LOGO[1], 'evenodd'); c.restore(); }
function wallSize() {
  if (S.tall) { wc = 25; wr = 30; wW = S.W * .92; wH = wW * wr / wc * 1.22; if (wH > S.H * .58) { wH = S.H * .58; } }
  else { wc = small ? 38 : 48; wr = small ? 20 : 25; wH = S.H * .62; wW = min(S.W * .8, wH * 2.05); }
  wcv.width = wc; wcv.height = wr; wallT = -1;
}
function wallDraw(t) {
  var c = wx, w = wc, h = wr, T = t % 12.4, m = min(w * .62, h * 1.05), px = w * .8 / (h * .8); /* 카드 한 칸이 세로로 길어 가로를 늘려 그림 */
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = '#fff';
  var ax = 1.25; c.translate(w / 2, h / 2); c.scale(ax, 1); var hw = w / 2 / ax, hh = h / 2;
  if (T < 3) {
    var n = 3 - floor(T), a = fr(T) * TAU - PI / 2, rr = Math.hypot(hw, hh);
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, rr, -PI / 2, a); c.closePath(); c.fill();
    c.globalCompositeOperation = 'difference'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 ' + min(hh * 1.75, hw * 1.7) + 'px "Black Han Sans",sans-serif'; c.fillText(n, 0, hh * .06);
  } else if (T < 4.8) {
    var z = eo(clamp((T - 3) / .7, 0, 1)) * min(hh * .8, hw * .7), pl = 1 + max(0, T - 4.3) * 9; z *= pl; c.beginPath(); c.moveTo(-z * .62, -z); c.lineTo(z * .95, 0); c.lineTo(-z * .62, z); c.closePath(); c.fill();
  } else if (T < 8.2) {
    var o = T < 5.4 ? 1 - eo((T - 4.8) / .6) : 0; c.fillRect(-hw, -hh, hw * 2, hh * 2 * o); c.globalCompositeOperation = 'difference';
    if (S.tall) { var l1 = min(hw * 1.7, hh * .9 * 640 / 700), l2 = min(hw * 1.7, hh * .9 * 520 / 700); c.save(); c.beginPath(); c.rect(-hw, -hh, hw + l1 / 2 + .5, hh * .98); c.clip(); logo(c, -l1 / 2, -hh * .95, l1 * 1240 / 640); c.restore(); c.save(); c.beginPath(); c.rect(-l2 / 2 - .5, 0, l2 + 1, hh); c.clip(); logo(c, -l2 / 2 - 720 * l2 / 520, hh * .05, l2 * 1240 / 520); c.restore(); }
    else { var lw = min(hw * 1.8, hh * 1.8 * 1240 / 700); logo(c, -lw / 2, -lw * 700 / 1240 / 2, lw); }
  } else {
    var q = T - 8.2, bl = abs(((q * .9) % 1.6) - .8) < .12 ? .08 : 1, ew = min(hw * .92, hh * 1.7), eh = ew * .56 * bl; /* 눈 */
    c.beginPath(); c.moveTo(-ew, 0); c.quadraticCurveTo(0, -eh * 2, ew, 0); c.quadraticCurveTo(0, eh * 2, -ew, 0); c.fill();
    c.globalCompositeOperation = 'difference'; c.beginPath(); c.arc(sin(q * 2.1) * ew * .32, 0, eh * .74, 0, TAU); c.fill(); c.beginPath(); c.arc(sin(q * 2.1) * ew * .32, 0, eh * .34, 0, TAU); c.fill();
  }
  wallBits = c.getImageData(0, 0, w, h).data;
}

/* ---------- 카드에 찍는 그림 (한 장에 48종) ---------- */
var AC = 8, AR = 6, CW = small ? 256 : 384, CH = CW * 1.25, at = D.createElement('canvas'), ac = at.getContext('2d'), LT = 14;
at.width = AC * CW; at.height = AR * CH;
var FF = '"Black Han Sans",sans-serif';
var LINES = ['그날 이후|연락이|끊겼다', '사실은|알고 있었다', '엄마는|모른다', '3년 만의|전화', '왜 하필|오늘', '답장은|오지|않았다', '반전은|지금부터', '그때|문이|열렸다', '아무 말도|못 했다', '거짓말|이었다', '끝까지|보세요', '새벽|두 시', '마지막|장면', '이건|비밀인데', '설마|했는데', '억|단위', '하루|백만', '그래서|어떻게|됐는데', '전부|찍혀|있었다', '또|터졌다'];
var HERO = ['그날 이후 연락이 끊겼다', '왜 하필 오늘 전화가 왔을까', '반전은 지금부터', '아무도 끝을 몰랐다'];
function wrap(txt, k) { /* k줄로 고르게 나누기 */
  var w = txt.split(/\s+/); if (w.length < k) { if (k === 1 || txt.length < k * 2) return null; var n = Math.ceil(txt.length / k), o = []; for (var i = 0; i < txt.length; i += n) o.push(txt.substr(i, n).trim()); return o; }
  var best = null, bv = 1e12; (function go(i, cur) { if (cur.length === k - 1) { var l = cur.concat(w.slice(i).join(' ')), v = max.apply(null, l.map(function (s) { return s.length; })) * 1e3 + l.reduce(function (a, s) { return a + s.length * s.length; }, 0); if (v < bv) { bv = v; best = l; } return; } for (var j = i + 1; j <= w.length - (k - 1 - cur.length); j++) { if (cur.length > 3) return; go(j, cur.concat(w.slice(i, j).join(' '))); } })(0, []); return best;
}
function fit(c, ls, mw, mh, lh) { c.font = '100px ' + FF; var w = max.apply(null, ls.map(function (s) { return c.measureText(s).width; })); return min(mw / w * 100, mh / (ls.length * lh)); }
function best(c, txt, mw, mh, lh) { var b = null, z = 0; for (var k = 1; k < 5; k++) { var l = wrap(txt, k); if (!l) continue; var f = fit(c, l, mw, mh, lh); if (f > z) { z = f; b = l; } } return [b || [txt], z || 40]; }
function lines(c, ls, x, y, f, lh, al) { c.font = f + 'px ' + FF; c.textAlign = al || 'left'; c.textBaseline = 'middle'; ls.forEach(function (s, i) { c.fillText(s, x, y + (i + .5) * f * lh); }); }
function atlas(txt) {
  var c = ac, w = CW, h = CH, m = w * .09, n; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, at.width, at.height);
  var words = txt ? txt.split(/\s+/).filter(Boolean) : [];
  for (n = 0; n < AC * AR; n++) {
    c.save(); c.translate(n % AC * w, floor(n / AC) * h); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.fillStyle = c.strokeStyle = '#fff';
    var b, f, ls;
    if (n === 0) logo(c, w * .2, h / 2 - w * .17, w * .6);
    else if (n === 1) { c.scale(.8 * 221 / 396, 1); var hw = w / (.8 * 221 / 396); b = best(c, txt || HERO[heroN % HERO.length], hw * .84, h * .7, 1.2); lines(c, b[0], hw / 2, h / 2 - b[0].length * b[1] * 1.2 / 2, b[1], 1.2, 'center'); }
    else if (n > 2) {
      var k = (n - 3) % 9, s = LINES[(n * 7) % LINES.length].split('|');
      if (txt && k < 6) s = k === 1 || k === 4 ? [words[n % words.length]] : null;
      if (k < 6) {
        if (s) { f = min(fit(c, s, w - m * 2, h * .72, 1.16), w * .6); ls = s; } else { b = best(c, txt, w - m * 2, h * .74, 1.16); f = b[1]; ls = b[0]; }
        var th = ls.length * f * 1.16;
        if (k === 0) lines(c, ls, m, m * .8, f, 1.16); else if (k === 1) { lines(c, ls, m, h - th - m * .8, f, 1.16); c.fillRect(m, m, w - m * 2, LT); c.fillRect(m, m + LT * 2.6, (w - m * 2) * .6, LT); }
        else if (k === 2) lines(c, ls, w / 2, (h - th) / 2, f, 1.16, 'center'); else if (k === 3) { c.fillRect(0, h * .84, w, h * .16); lines(c, ls, m, m * .8, min(f, h * .7 / ls.length / 1.16), 1.16); }
        else if (k === 4) lines(c, ls, m, (h - th) / 2, f, 1.16); else { lines(c, ls, m, h - th - m * .8, f, 1.16); c.beginPath(); c.arc(m + w * .07, m + w * .07, w * .07, 0, TAU); c.fill(); }
      } else if (k === 6) { var gch = ['나', '!', '옴', '?', '…'][floor(n / 9) % 5]; c.font = w * 1.05 + 'px ' + FF; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(gch, w / 2, h * .54); }
      else if (k === 7) { if (n % 2) { c.beginPath(); c.arc(w / 2, h / 2, w * .34, 0, TAU); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.moveTo(w * .42, h * .39); c.lineTo(w * .66, h / 2); c.lineTo(w * .42, h * .61); c.fill(); } else for (var q = 0; q < 9; q++) { var bh = h * (.1 + .6 * abs(sin(q * 1.7 + n))); c.fillRect(m + q * (w - m * 2) / 9, (h - bh) / 2, (w - m * 2) / 9 * .6, bh); } }
      else { for (q = 0; q < 4; q++) { var bw = w * (.42 + .1 * (q * 3 % 4)), x = q % 2 ? w - m - bw : m, y = m + q * h * .22; c.beginPath(); c.roundRect(x, y, bw, h * .15, h * .075); if (q % 2) c.fill(); else { c.lineWidth = LT * .7; c.stroke(); } } }
    }
    c.restore();
  }
  if (!gl) return;
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, at); gl.generateMipmap(gl.TEXTURE_2D);
}
var heroN = 0, myText = '';

/* ---------- WebGL ---------- */
var pr, bgp, tex, U = {}, UB = {}, ib, vb, SEG = 5, idxN;
function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; }
function prog(v, f) { var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; }
var BG = 'uniform vec3 bA,bB;uniform vec3 fl;vec3 bg(){float d=distance(gl_FragCoord.xy,fl.xy);return mix(bB,bA,smoothstep(fl.z-1.5,fl.z+1.5,d));}';
function setup() {
  pr = prog('#version 300 es\nlayout(location=0) in vec2 a;layout(location=1) in vec3 ip;layout(location=2) in vec4 iq;layout(location=3) in vec4 is;layout(location=4) in vec3 cp;layout(location=5) in vec3 ci;uniform mat4 vp;uniform vec2 sh;out vec2 uv;out vec3 n,wp,pa,ik;flat out float ce;out vec2 sz;vec3 rt(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}void main(){float c=is.w;vec3 l=vec3(a*is.xy,c*(a.y*a.y-.12)*is.y);vec3 p=rt(iq,l)+ip;n=rt(iq,normalize(vec3(0.,-2.*c*a.y,1.)));uv=vec2(a.x+.5,.5-a.y);wp=p;pa=cp;ik=ci;ce=is.z;sz=is.xy;gl_Position=vp*vec4(p,1.);gl_Position.xy+=sh*gl_Position.w;}',
    '#version 300 es\nprecision highp float;in vec2 uv;in vec3 n,wp,pa,ik;flat in float ce;in vec2 sz;uniform sampler2D at;uniform vec3 eye;uniform vec4 k,bk;' + BG + 'out vec4 o;void main(){bool f=gl_FrontFacing;vec2 u=uv;if(!f)u.x=1.-u.x;float c=f?ce:0.;vec2 g=vec2(' + AC + '.,' + AR + '.);float i=texture(at,(vec2(mod(c,g.x),floor(c/g.x))+clamp(u,.004,.996))/g).r;i=smoothstep(.25,.75,i);i*=mix(.42,1.,smoothstep(.45,1.05,sz.x));i*=f?k.x:k.y;vec3 col=f?mix(pa,ik,i):mix(mix(ik,bk.rgb,bk.a),pa,i*(1.-bk.a));vec3 N=normalize(n)*(f?1.:-1.);float d=max(0.,dot(N,normalize(vec3(-.25,.5,.85))));col*=mix(.6,1.03,d);float s=pow(max(0.,dot(reflect(normalize(wp-eye),N),normalize(vec3(-.3,.6,.7)))),24.);col+=s*.1;float ds=distance(wp,eye);col=mix(col,bg(),smoothstep(k.z,k.w,ds)*.96);vec2 q=abs((uv-.5)*sz)-sz*.5;float r=min(sz.x,sz.y)*.07;float e=length(max(q+r,0.))-r;float w=fwidth(e);float al=1.-smoothstep(-w,w*.2,e);if(al<.04)discard;o=vec4(col,al);}');
  bgp = prog('#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,.9999,1.);}', '#version 300 es\nprecision highp float;' + BG + 'out vec4 o;void main(){o=vec4(bg(),1.);}');
  ['vp', 'sh', 'at', 'eye', 'k', 'bk', 'bA', 'bB', 'fl'].forEach(function (u) { U[u] = gl.getUniformLocation(pr, u); UB[u] = gl.getUniformLocation(bgp, u); });
  vb = gl.createVertexArray(); gl.bindVertexArray(vb);
  var v = [], x = []; for (var j = 0; j <= SEG; j++) v.push(-.5, j / SEG - .5, .5, j / SEG - .5); for (j = 0; j < SEG; j++) x.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2); idxN = x.length;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(x), gl.STATIC_DRAW);
  ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  [[1, 3, 0], [2, 4, 3], [3, 4, 7], [4, 3, 11], [5, 3, 14]].forEach(function (d) { gl.enableVertexAttribArray(d[0]); gl.vertexAttribPointer(d[0], d[1], gl.FLOAT, false, STR * 4, d[2] * 4); gl.vertexAttribDivisor(d[0], 1); });
  tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  var ex = gl.getExtension('EXT_texture_filter_anisotropic'); if (ex) gl.texParameterf(gl.TEXTURE_2D, ex.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
}

/* ---------- 카메라 ---------- */
function camOf(p) {
  var t = S.tall;
  return { home: [0, 0, 20, 0, 0, 0, 0, 0], story: [0, 0, 20, 0, 0, 0, 0, 0], video: t ? [0, 0, 20, 0, 0, 0, 0, 0] : [-5.5, 1.5, 20, 0, 0, 0, .11, .035], channel: t ? [0, 1, 20, 0, 0, 0, 0, .04] : [0, 6.5, 20, 0, 0, 0, .04, .02], program: t ? [-21.5, 9.5, 0, 0, .6, 0, 0, .15] : [-9.5, 9.5, 17, 0, 0, 0, .09, .07], record: [0, 0, 20, 0, 0, 0, 0, 0], contact: [0, 0, 20, 0, 0, 0, t ? 0 : 0, 0] }[p];
}
var KK = { home: [1, 1, 24, 52], story: [1, 1, 26, 92], video: [.0, 0, 28, 60], channel: [.9, .6, 27, 46], program: [1, 0, 24, 44], record: small ? [.9, .8, 20, 47] : [.9, .8, 22, 54], contact: [1, 1, 24, 46] };
var BK = { program: [.035, .42, .28], record: [1, .29, .11] }, bkA = 0, bkC = BK.program, cam0 = [0, 0, 20, 0, 0, 0, 0, 0], cam = cam0.slice(), kk0 = KK.home.slice(), kk = KK.home.slice(), yaw = 0, yv = 0, mx = 0, my = 0, smx = 0, smy = 0, hot = false;
var VP = new Float32Array(16);
function viewProj(e, a) {
  var zx = e[0] - a[0], zy = e[1] - a[1], zz = e[2] - a[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
  var xx = zz, xz = -zx, xl = Math.hypot(xx, xz); xx /= xl; xz /= xl; var yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
  var f = 1 / Math.tan(FOV / 2), n = .3, fa = 140, A = f / S.a, C = (fa + n) / (n - fa), Dd = 2 * fa * n / (n - fa);
  var tx = -(xx * e[0] + xz * e[2]), ty = -(yx * e[0] + yy * e[1] + yz * e[2]), tz = -(zx * e[0] + zy * e[1] + zz * e[2]);
  VP.set([xx * A, yx * f, zx * C, -zx, 0, yy * f, zy * C, -zy, xz * A, yz * f, zz * C, -zz, tx * A, ty * f, tz * C + Dd, -tz]);
}

/* ---------- 장면 바꾸기 ---------- */
var page = $('main').dataset.page, form = page, now = 0, T0 = -9, dur = 1.3, entered = 0, flood = { x: 0, y: 0, a: TH[page].bgc, b: TH[page].bgc, t: -9 };
function ramp(pg, i) { var t = TH[pg]; if (pg === 'channel') return t.c[i % 8]; if (pg === 'record') { var q = NUM[numStep] && NUM[numStep][i]; return t.c[q && q[4] === 1 && q[5] ? 1 : 0]; } var v = h4[(i * 7 + 3) % N] * t.sum; for (var k = 0; k < t.c.length; k++) if (v <= t.c[k].to) return t.c[k]; return t.c[0]; }
function morph(f, o) {
  o = o || {}; form = f; T0 = now; dur = o.dur || 1.35; p0.set(pos); q0.set(quat); s0.set(sc); c0.set(col);
  var cp = o.pal || page, z = o.wild === undefined ? 1 : o.wild;
  for (var i = 0; i < N; i++) {
    var c = ramp(cp, i), a = h1[i] * TAU, r = (3 + h2[i] * 11) * z, k = i * 6, j = i * 3;
    if (i === 0 && cp !== 'channel') c = cp === 'home' || cp === 'record' ? { p: hex(K), i: hex(Wt) } : c;
    c1[k] = c.p[0]; c1[k + 1] = c.p[1]; c1[k + 2] = c.p[2]; c1[k + 3] = c.i[0]; c1[k + 4] = c.i[1]; c1[k + 5] = c.i[2];
    if (o.burst) { pc[j] = hole.x * .4 + cos(a) * (4 + h2[i] * 13); pc[j + 1] = hole.y * .4 + sin(a) * (3 + h2[i] * 9); pc[j + 2] = 6 + h3[i] * 17; }
    else { pc[j] = p0[j] * .4 + cos(a) * r; pc[j + 1] = p0[j + 1] * .4 + sin(a) * r * .8; pc[j + 2] = (h3[i] - .35) * 14 * z; }
    dl[i] = (o.spread === undefined ? .55 : o.spread) * (o.burst ? h4[i] : fr(h4[i] * .5 + .25 + p0[j] / 60));
  }
  if (calm.matches) { dur = .01; dl.fill(0); }
}
function qset(rx, ry, rz) { var a = sin(rx / 2), b = cos(rx / 2), c = sin(ry / 2), d = cos(ry / 2), e = sin(rz / 2), f = cos(rz / 2); Q[0] = d * a * f + c * b * e; Q[1] = c * b * f - d * a * e; Q[2] = d * b * e - c * a * f; Q[3] = d * b * f + c * a * e; }
var Q = [0, 0, 0, 1], pend = [], lastHero = 0;
function later(s, f) { pend.push([now + s, f]); }

function step(dt) {
  now += dt; var t = now, i, j, k, q;
  for (i = 0; i < pend.length; i++) if (now >= pend[i][0]) { var fn = pend.splice(i, 1)[0][1]; i--; fn(); }
  boost *= Math.exp(-dt * 1.2); yaw += yv * dt; yv *= Math.exp(-dt * 2.6); yaw *= Math.exp(-dt * (hold ? 0 : .7)); smx += (mx - smx) * min(1, dt * 5); smy += (my - smy) * min(1, dt * 5);
  var ce = eio(clamp((now - flood.t) / 1.25, 0, 1)), ct = camOf(page), kt = KK[page];
  for (i = 0; i < 8; i++) cam[i] = mix(cam0[i], ct[i], ce); for (i = 0; i < 4; i++) kk[i] = mix(kk0[i], kt[i], ce);
  if (page === 'video') { if (floor(t * 16) !== wallT) { wallT = floor(t * 16); wallDraw(max(0, t - entered - .9)); } }
  if (BK[page]) bkC = BK[page]; bkA += ((BK[page] ? 1 : 0) - bkA) * min(1, dt * 3.5); var arr = now - T0 < dur + 1, still = calm.matches ? 0 : 1, tt = still ? t : 40, FN = FM[form];
  var px = smx * S.W / 2, py = smy * S.H / 2, touchy = hot && (form === 'home' || form === 'record' || form === 'video');
  for (i = 0; i < N; i++) {
    j = i * 3; k = i * 4; q = i * 6;
    if (form === 'video' && i < wc * wr && wallBits) { var on = wallBits[i * 4] > 110; wall[i] += ((on ? 0 : PI) - wall[i]) * min(1, dt * (7 + h1[i] * 7)); }
    FN(i, tt); qset(O.rx, O.ry, O.rz);
    var e = 1, x = O.x, y = O.y, z = O.z, w = O.w, h = O.h, cu = .0;
    if (arr) {
      e = clamp((now - T0 - dl[i]) / dur, 0, 1); e = form === 'suck' ? e * e : eio(e);
      if (e < 1) {
        var g = 1 - e, a = g * g, b = 2 * g * e, d = e * e; x = a * p0[j] + b * pc[j] + d * x; y = a * p0[j + 1] + b * pc[j + 1] + d * y; z = a * p0[j + 2] + b * pc[j + 2] + d * z;
        w = mix(s0[i * 2], w, e); h = mix(s0[i * 2 + 1], h, e); cu = sin(e * PI) * .5 * (h1[i] - .3);
        var s = q0[k] * Q[0] + q0[k + 1] * Q[1] + q0[k + 2] * Q[2] + q0[k + 3] * Q[3] < 0 ? -1 : 1, r0 = g, r1 = e * s, l;
        var sp = sin(e * PI) * (h2[i] - .5) * 2.2, qx = q0[k] * r0 + Q[0] * r1 + sp * .6, qy = q0[k + 1] * r0 + Q[1] * r1 + sp, qz = q0[k + 2] * r0 + Q[2] * r1 + sp * .4, qw = q0[k + 3] * r0 + Q[3] * r1; l = Math.hypot(qx, qy, qz, qw) || 1;
        Q[0] = qx / l; Q[1] = qy / l; Q[2] = qz / l; Q[3] = qw / l;
      }
      for (l = 0; l < 6; l++) col[q + l] = mix(c0[q + l], c1[q + l], e);
    }
    /* 마우스가 지나가면 카드가 튀어 오름 */
    var o = 0; if (touchy && e > .98 && z > -3 && z < 6) { var dx = x - px, dy = y - py, dd = dx * dx + dy * dy; if (dd < 14) o = Math.exp(-dd / 3.2); }
    off[i] += (o - off[i]) * min(1, dt * (o > off[i] ? 14 : 3.2));
    if (off[i] > .004) { var fo = off[i]; z += fo * 2.6; var ln = Math.hypot(x - px, y - py) || 1; x += (x - px) / ln * fo * .7; y += (y - py) / ln * fo * .7; if (form !== 'video') { var ha = fo * PI * .5, si = sin(ha), co = cos(ha), a0 = Q[0], a1 = Q[1], a2 = Q[2], a3 = Q[3]; Q[0] = a0 * co - a2 * si; Q[1] = a1 * co + a3 * si; Q[2] = a2 * co + a0 * si; Q[3] = a3 * co - a1 * si; } }
    pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; quat[k] = Q[0]; quat[k + 1] = Q[1]; quat[k + 2] = Q[2]; quat[k + 3] = Q[3]; sc[i * 2] = w; sc[i * 2 + 1] = h;
    var m = i * STR; buf[m] = x; buf[m + 1] = y; buf[m + 2] = z; buf[m + 3] = Q[0]; buf[m + 4] = Q[1]; buf[m + 5] = Q[2]; buf[m + 6] = Q[3]; buf[m + 7] = w; buf[m + 8] = h; buf[m + 9] = form === 'story' && i < 10 ? 3 + (i * 4 + storyN) % 45 : i === 0 && form !== 'home' && form !== 'suck' ? 5 : cell[i]; buf[m + 10] = cu; for (l = 0; l < 6; l++) buf[m + 11 + l] = col[q + l];
  }
}
var storyN = 1;
function draw() {
  var ca = yaw + (calm.matches ? 0 : smx * .09), ex = cam[0] - cam[3], ey = cam[1] - cam[4], ez = cam[2] - cam[5], c = cos(ca), s = sin(ca), e = [ex * c + ez * s + cam[3], ey + smy * 1.1 + cam[4], -ex * s + ez * c + cam[5]], a = [cam[3], cam[4], cam[5]];
  viewProj(e, a); gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.DEPTH_BUFFER_BIT);
  var fe = clamp((now - flood.t) / .95, 0, 1), rad = eio(fe) * Math.hypot(cv.width, cv.height) * 1.05; if (fe >= 1) rad = 1e6;
  [[bgp, UB], [pr, U]].forEach(function (x) { gl.useProgram(x[0]); gl.uniform3fv(x[1].bA, flood.a); gl.uniform3fv(x[1].bB, flood.b); gl.uniform3f(x[1].fl, flood.x, flood.y, rad); });
  gl.useProgram(bgp); gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
  gl.useProgram(pr); gl.uniformMatrix4fv(U.vp, false, VP); gl.uniform2f(U.sh, cam[6] * 2, cam[7] * 2); gl.uniform3fv(U.eye, e); gl.uniform4fv(U.k, kk); gl.uniform4f(U.bk, bkC[0], bkC[1], bkC[2], bkA);
  gl.bindVertexArray(vb); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf); gl.drawElementsInstanced(gl.TRIANGLES, idxN, gl.UNSIGNED_SHORT, 0, N);
}
var last = 0, run = 0, slow = 0, dprMax = small ? 1.75 : 2;
function loop(ms) { run = requestAnimationFrame(loop); var dt = min(.05, (ms - last) / 1000 || .016); if (ms - last > 30) slow++; else slow = max(0, slow - .5); if (slow > 45 && dprMax > 1) { dprMax = max(1, dprMax - .4); slow = 0; size(); } last = ms; step(dt); draw(); }
function play() { if (!run && gl && !D.hidden) { last = performance.now(); run = requestAnimationFrame(loop); } }
function stop() { cancelAnimationFrame(run); run = 0; }

function size() {
  var w = innerWidth, h = innerHeight, d = min(W.devicePixelRatio || 1, dprMax); if (!gl) return;
  cv.width = Math.round(w * d); cv.height = Math.round(h * d); S.a = w / h; S.tall = S.a < .85; S.H = 2 * CD * Math.tan(FOV / 2); S.W = S.H * S.a; S.px = d;
  letters(); numbers(); wallSize();
}

/* ---------- 넣으면, 나옴 ---------- */
function insert(txt) {
  myText = txt; var go = function () { morph('suck', { dur: .55, spread: .3, wild: .25 }); later(.86, function () { atlas(txt); morph('home', { burst: true, dur: 1.55, spread: .7 }); }); };
  if (D.fonts && D.fonts.load) { var done = false, f = function () { if (!done) { done = true; go(); } }; D.fonts.load('40px "Black Han Sans"', txt).then(f, f); setTimeout(f, 1200); } else go();
}

/* ---------- 페이지 이동 ---------- */
var busy = 0, main = $('main'), statT = 0;
/* 실적: 숫자를 차례로 보여 주고, 누르면 그 숫자로 */
function stat(k, byHand) {
  clearTimeout(statT); if (page !== 'record' || !$('#sl')) return; var st = ST[k], moved = k !== numStep; numStep = k;
  if (gl && moved) morph('record', { dur: .95, spread: .4, wild: .45 });
  $('#sl').textContent = st.l; $('#ss').textContent = st.s;
  if (moved) [$('#sl'), $('#ss')].forEach(function (e) { e.style.animation = 'none'; e.offsetWidth; e.style.animation = ''; });
  D.querySelectorAll('.pick button').forEach(function (b, j) { b.setAttribute('aria-pressed', j === k); });
  if (!byHand && !calm.matches) statT = setTimeout(function () { stat((k + 1) % ST.length); }, 5600);
}
function info(id) { return PAGES[IDS.indexOf(id)]; }
function show(id, how) {
  if (id === page && how !== 'first') return; var p = info(id), old = page, m = main; page = id;
  cam0 = cam.slice(); kk0 = kk.slice(); var u = how && how.x !== undefined ? how : { x: innerWidth / 2, y: innerHeight };
  flood = { x: u.x * S.px, y: (innerHeight - u.y) * S.px, a: TH[old].bgc, b: TH[id].bgc, t: now }; entered = now; storyN = 1 + floor(rnd() * 40);
  numStep = 0; clearTimeout(statT); morph(id, {});
  if (id === 'home' && old !== 'home') heroN++;
  D.title = p.title; m.classList.add('out'); root.style.setProperty('--bg', TH[id].bg); root.style.setProperty('--ui', TH[id].ui); var tc = $('meta[name=theme-color]'); if (tc) tc.content = TH[id].bg;
  D.querySelectorAll('[data-go]').forEach(function (a) { if (a.dataset.go === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  setTimeout(function () { m.innerHTML = p.html; m.dataset.page = id; m.classList.remove('out'); next(); wire(); var h = m.querySelector('h1'); if (h && how !== 'pop' && how !== 'wheel') { h.tabIndex = -1; h.focus({ preventScroll: true }); } }, 260);
  busy = performance.now() + 1050;
}
function next() { var k = (IDS.indexOf(page) + 1) % IDS.length, a = $('#next'); a.href = PAGES[k].path; a.dataset.to = IDS[k]; a.querySelector('b').textContent = PAGES[k].name; }
function go(id, how) { if (id === page) return; history.pushState({ id: id }, '', info(id).path); show(id, how); if (W.dataLayer) W.dataLayer.push({ event: 'naom_page', page_path: info(id).path, page_title: info(id).title }); }
function rel(d, how) { if (performance.now() < busy) return; go(IDS[(IDS.indexOf(page) + d + IDS.length) % IDS.length], how); }
function wire() {
  if (page === 'record') { D.querySelectorAll('.pick button').forEach(function (b, j) { b.addEventListener('click', function () { stat(j, true); }); }); stat(numStep); }
  var f = $('#put'); if (f) f.addEventListener('submit', function (e) {
    e.preventDefault(); var v = $('#line').value.trim().replace(/\s+/g, ' '); if (!v) { $('#line').focus(); return; } $('#line').blur(); insert(v);
    setTimeout(function () { var s = $('#came'); if (!s) return; s.hidden = false; var y = $('.say'); if (y) y.hidden = true; s.querySelector('span').textContent = '방금 그 한 줄로 카드 ' + N.toLocaleString('ko-KR') + '장이 나왔습니다.'; }, gl ? 2300 : 0);
  });
  var c = $('#ask'); if (c) { var i = $('#idea'); if (myText) i.value = myText; c.addEventListener('submit', function (e) { e.preventDefault(); boost = 1; var v = i.value.trim(); setTimeout(function () { location.href = 'mailto:' + c.dataset.mail + '?subject=' + encodeURIComponent('제작 문의') + (v ? '&body=' + encodeURIComponent(v) : ''); }, gl && !calm.matches ? 650 : 0); }); }
}
D.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a[data-go],a[data-to]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); menu(false); go(a.dataset.go || a.dataset.to, { x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight });
});
W.addEventListener('popstate', function () { var p = PAGES.filter(function (x) { return x.path === location.pathname.replace(/\.html$/, ''); })[0]; if (p) show(p.id, 'pop'); });
var wsum = 0, wt = 0, wl = 0; W.addEventListener('wheel', function (e) { if (e.ctrlKey || menuOn) return; var n = performance.now(); var gp = n - wt; wt = n; if (gp > 220) { wsum = 0; wl = 0; } if (n < busy || n < wl) { wsum = 0; return; } wsum += e.deltaY; if (abs(wsum) > 60) { rel(wsum > 0 ? 1 : -1, 'wheel'); wsum = 0; wl = n + 2100; } }, { passive: true });
W.addEventListener('keydown', function (e) { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'Escape') menu(false); if (menuOn || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'ArrowRight') { e.preventDefault(); rel(1); } if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'ArrowLeft') { e.preventDefault(); rel(-1); } });
var hold = null; cv.addEventListener('pointerdown', function (e) { hold = { x: e.clientX, y: e.clientY, lx: e.clientX, t: e.pointerType }; try { cv.setPointerCapture(e.pointerId); } catch (_) { } });
W.addEventListener('pointermove', function (e) { mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2; hot = true; if (hold) { var d = e.clientX - hold.lx; hold.lx = e.clientX; yaw -= d * .005; yv = -d * .16; } });
function up(e) { if (!hold) return; var dx = e.clientX - hold.x, dy = e.clientY - hold.y, tch = hold.t !== 'mouse'; hold = null; if (tch) { hot = false; if (abs(dy) > 55 && abs(dy) > abs(dx) * 1.2) rel(dy < 0 ? 1 : -1, 'wheel'); } }
W.addEventListener('pointerup', up); W.addEventListener('pointercancel', function () { hold = null; hot = false; });
D.addEventListener('mouseleave', function () { hot = false; });
var menuOn = false, mb = $('#mbtn'), mn = $('#menu'); function menu(o) { if (o === menuOn) return; menuOn = o; root.classList.toggle('open', o); mb.setAttribute('aria-expanded', o); mb.textContent = o ? '닫기' : '메뉴'; } mb.addEventListener('click', function () { menu(!menuOn); });

/* ---------- 시작 ---------- */
next(); wire();
if (gl) {
  try { setup(); } catch (err) { root.classList.add('flat'); gl = null; }
}
if (gl) {
  size(); for (i = 0; i < N; i++) { pos[i * 3] = hole.x; pos[i * 3 + 1] = hole.y; pos[i * 3 + 2] = -1; quat[i * 4 + 3] = 1; }
  var th = TH[page]; flood.a = flood.b = th.bgc; cam = camOf(page).slice(); kk = KK[page].slice(); kk0 = kk.slice(); cam0 = cam.slice();
  var began = false, begin = function () { numbers(); if (began) { atlas(myText); if (page === 'record') morph('record', { dur: .8, wild: .3 }); return; } began = true; atlas(''); entered = now; morph(page, { burst: true, dur: 1.5, spread: .75 }); c0.set(c1); col.set(c1); root.classList.add('on'); play(); };
  var all = LINES.join('').replace(/\|/g, '') + HERO.join('') + '나옴!?…0123456789' + ST.map(function (x) { return x.w || ''; }).join('');
  if (D.fonts && D.fonts.load) { D.fonts.load('40px "Black Han Sans"', all).then(begin, begin); setTimeout(function () { if (!began) begin(); }, 1800); } else begin();
  var rz; W.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { size(); morph(form === 'suck' ? 'home' : form, { dur: .6, wild: .2, spread: .1 }); if (!run) { step(.016); draw(); } }, 120); });
  D.addEventListener('visibilitychange', function () { if (D.hidden) stop(); else play(); });
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); stop(); root.classList.add('flat'); });
} else root.classList.add('on');
if (navigator.webdriver) W.__naom = { stop: stop, play: play, run: function (s) { for (var a = 0; a < s; a += 1 / 60) step(1 / 60); draw(); gl.finish(); }, go: function (id) { go(id, {}); }, stat: function (k) { stat(k, true); }, insert: insert, calm: calm, mouse: function (x, y) { mx = x; my = y; hot = true; }, ready: function () { return began; }, bench: function () { var a = performance.now(); for (var i = 0; i < 120; i++) step(1 / 60); return (performance.now() - a) / 120; } };
})();
