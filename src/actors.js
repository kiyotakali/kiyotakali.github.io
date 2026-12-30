// Pixel actors for the summer road. No dependencies, no anti-aliasing, transparent background.
//   actorFrame('hero' | 'cabbage', 'run' | 'idle', 0..7) -> HTMLCanvasElement, facing left.
//   hero     80 x 72, sole line at y = 68, x = 40
//   cabbage  48 x 40, sole line at y = 38, x = 24
// (the last opaque row of a planted foot is y - 1, so its lower edge sits exactly on the anchor)

/* ------------------------------------------------------------------ raster */
const rgb = h => (parseInt(h.slice(1, 3), 16) | (parseInt(h.slice(3, 5), 16) << 8) | (parseInt(h.slice(5, 7), 16) << 16) | (255 << 24)) >>> 0;
const memo = {}; const C = h => (memo[h] ??= rgb(h));

class Sheet {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  part() { return new Part(this.w, this.h); }
  // lay a part down with its own one-pixel contour
  lay(p, line, skip) {
    const { w, h, d } = this, L = line && C(line);
    if (L) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (p.d[i]) continue;
      if ((x > 0 && p.d[i - 1]) || (x < w - 1 && p.d[i + 1]) || (y > 0 && p.d[i - w]) || (y < h - 1 && p.d[i + w])) if (!skip || !skip(x, y)) d[i] = L;
    }
    for (let i = 0; i < d.length; i++) if (p.d[i]) d[i] = p.d[i];
    return this;
  }
}
class Part {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  each(fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) fn(x, y, y * this.w + x); return this; }
  poly(pts, c, inside = false) {
    c = C(c);
    for (let y = 0; y < this.h; y++) {
      const Y = y + 0.5, xs = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[j];
        if ((ay > Y) !== (by > Y)) xs.push(ax + ((Y - ay) * (bx - ax)) / (by - ay));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x < this.w && x + 0.5 < xs[k + 1]; x++) {
        const i = y * this.w + x; if (!inside || this.d[i]) this.d[i] = c;
      }
    }
    return this;
  }
  tint(pts, c) { return this.poly(pts, c, true); }
  px(x, y, c, inside = false) { x = Math.round(x); y = Math.round(y); const i = y * this.w + x; if (x >= 0 && y >= 0 && x < this.w && y < this.h && (!inside || this.d[i])) this.d[i] = C(c); return this; }
  line(pts, c, inside = true) {
    for (let k = 0; k + 1 < pts.length; k++) { const [ax, ay] = pts[k], [bx, by] = pts[k + 1], n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)))); for (let i = 0; i <= n; i++) this.px(Math.floor(ax + ((bx - ax) * i) / n), Math.floor(ay + ((by - ay) * i) / n), c, inside); }
    return this;
  }
  // tapered limb, three flat tones chosen by which way the surface faces the light (upper left)
  limb(a, b, ra, rb, [lo, mid, hi], cutA = -9, cutB = 9, bias = 0) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, L = Math.sqrt(l2);
    return this.each((x, y, i) => {
      const px = x + 0.5 - a[0], py = y + 0.5 - a[1], raw = (px * dx + py * dy) / l2; if (raw * L < cutA || (raw - 1) * L > cutB) return;
      const t = Math.min(1, Math.max(0, raw)), qx = px - dx * t, qy = py - dy * t, r = ra + (rb - ra) * t, e = Math.hypot(qx, qy); if (e > r) return;
      const s = (qx * -0.62 + qy * -0.78) / r + bias; this.d[i] = C(s > 0.42 ? hi : s > -0.34 ? mid : lo);
    });
  }
  // knock off one-pixel burrs on the silhouette, then lone specks of tone inside it
  clean(edge = true) {
    const { w, h } = this, src = this.d.slice(), nb = i => [src[i - 1], src[i + 1], src[i - w], src[i + w]];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!src[i]) continue; const n = nb(i); if (edge && n.filter(Boolean).length <= 1) { this.d[i] = 0; continue; } for (const c of n) if (c && c !== src[i] && n.filter(v => v === c).length >= 3) this.d[i] = c; }
    return this;
  }
  map(rows, x0, y0, pal) { rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) this.px(x0 + i, y0 + j, pal[ch]); })); return this; }
}
const move = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);
const turn = (pts, a, [ox, oy]) => { const s = Math.sin(a), c = Math.cos(a); return pts.map(([x, y]) => [ox + x * c - y * s, oy + x * s + y * c]); };
const deg = Math.PI / 180, TAU = Math.PI * 2;

/* -------------------------------------------------------------------- hero */
const INK = '#1b1619';
const HAIR = ['#2c2930', '#48434b', '#6d6268'], SKIN = ['#eba377', '#ffd2a2', '#ffe3bd'], SHIRT = ['#bdb2c4', '#f6efe9', '#ffffff'];
const RED = ['#93192a', '#d92a2c', '#f0503c'], PANTS = ['#443a3d', '#62544f', '#7b6861'], PANTS_FAR = ['#2c2629', '#3d3436', '#4b4141'];
const BOOT = ['#5f3428', '#8b5033', '#b57443'], BOOT_FAR = ['#48281f', '#67402f', '#7d5039'], BAG = ['#74411f', '#a4622d', '#c98744'];
const LINE = { hair: '#17141a', skin: '#4a2a24', shirt: '#33293a', red: '#430c18', pants: '#1a171b', boot: '#28150f', bag: '#30170c' };

// The head is drawn over the key art's own proportions (1 unit = 0.055 px).
const K = (X, Y) => [(X - 580) * 0.055 + 40, (Y - 1110) * 0.055 + 68];
// x, y, how much the tip follows the wind
const HAIR_SHAPE = [
  [236, 392, .5], [214, 388, .6], [204, 352, .3], [188, 362, .5], [173, 326, .4], [184, 292, .1], [146, 288, .9], [136, 254, 1], [168, 246, .3], [186, 214, 0], [216, 180, 0],
  [204, 164, .3], [194, 128, .9], [212, 112, 1], [226, 146, .3], [268, 130, 0], [302, 124, 0], [297, 92, .5], [316, 58, 1], [348, 42, 1.4], [404, 30, 2], [398, 52, 1.8], [368, 64, 1.2], [356, 88, .5], [366, 104, 0],
  [392, 95, 0], [470, 93, 0], [500, 106, 0], [548, 122, 0], [584, 104, 1], [596, 122, 1], [586, 156, .4], [604, 190, .2], [650, 206, 1.2], [652, 250, 1.3], [602, 276, .4], [618, 300, .8], [626, 338, 1.1], [590, 342, .4], [576, 372, .4], [584, 392, .6], [540, 404, .1], [430, 404, 0], [300, 330, 0], [246, 330, 0],
];
const FACE = [[243, 250], [243, 410], [262, 446], [304, 476], [398, 476], [444, 456], [484, 404], [520, 384], [534, 356], [522, 330], [488, 326], [470, 250]];
const FRINGE = [[180, 240], [244, 392], [238, 304], [262, 296], [272, 246], [284, 262], [294, 304], [326, 330], [348, 292], [356, 240], [378, 290], [424, 312], [440, 374], [474, 378], [476, 342], [494, 322], [560, 330], [560, 150], [240, 150]];

// Hand-placed details of the face, one character per pixel, drawn facing left like the rest of the sheet.
// EYE: k lash and pupil, w catchlight, b and n the warm lower iris.   SMILE: starts two pixels in front of the leading eye.
const EYE = ['kk', 'wk', 'kk', 'bn'];
const SMILE = ['d..d', '.dd.'];
// SHINE: the band of light across the crown. Its top-left pixel sits 2 left of and 9 above the leading eye,
// and it only ever lightens the middle hair tone, so it can never spill over an outline or the face.
const SHINE = [
  '....dddddd..dddd..',
  '...dd.....dd......',
];
function shine(s, ex, ey) {
  const mid = C(HAIR[1]), hi = C(HAIR[2]);
  SHINE.forEach((r, j) => [...r].forEach((ch, i) => { const x = ex - 2 + i, y = ey - 9 + j, k = y * s.w + x; if (ch === 'd' && s.d[k] === mid) s.d[k] = hi; }));
}

function head(s, ox, oy, { wind = [0, 0], blink = false, mouth = 'open' }) {
  const at = (pts, w = 0) => pts.map(([X, Y, k = 0]) => { const [x, y] = K(X, Y); return [x + ox + wind[0] * k * w, y + oy + wind[1] * k * w]; });
  const outer = at(HAIR_SHAPE, 1);
  s.lay(s.part().poly(outer, HAIR[1]), LINE.hair);
  // face
  const f = s.part().poly(at(FACE), SKIN[1]);
  f.tint(at([[404, 470], [420, 420], [462, 380], [540, 380], [520, 470]]), SKIN[0]).tint(at([[492, 344], [512, 342], [510, 368], [494, 372]]), SKIN[0]);
  s.lay(f, LINE.skin);
  // hair that falls in front, kept inside the silhouette
  const all = s.part().poly(outer, HAIR[1]), front = s.part().poly(at(FRINGE), HAIR[1]).poly(at([[150, 240], [140, 262], [178, 300], [176, 330], [190, 360], [206, 350], [216, 388], [240, 392], [246, 300], [240, 200]]), HAIR[1]);
  const back = s.part().poly(at([[540, 150], [660, 150], [660, 420], [536, 420], [534, 350], [524, 330], [500, 322]]), HAIR[1]);
  front.each((x, y, i) => { if (back.d[i]) front.d[i] = back.d[i]; if (!all.d[i]) front.d[i] = 0; });
  // large quiet shadow under the crown, then a broken band of light
  front.tint(at([[566, 262], [660, 232], [660, 420], [520, 420], [520, 330], [486, 316], [470, 286], [520, 300]]), HAIR[0]);
  front.tint(at([[176, 296], [214, 262], [224, 310], [246, 392], [200, 392]]), HAIR[0]).tint(at([[262, 280], [274, 236], [296, 300], [330, 336], [352, 286], [330, 296], [306, 262]]), HAIR[0]).tint(at([[404, 288], [430, 296], [452, 336], [474, 344], [476, 380], [436, 376]]), HAIR[0]);
  // (the light on the hair is placed by hand below, see SHINE)
  s.lay(front, null);
  // the few strand lines that matter
  const g = s.part().poly(outer, HAIR[1]), ln = s.part(); ln.d.set(g.d);
  const strand = (pts, c) => { const q = s.part(); q.d.set(front.d); const b = q.d.slice(); q.line(at(pts), c); for (let i = 0; i < b.length; i++) if (q.d[i] !== b[i]) s.d[i] = q.d[i]; };
  strand([[290, 186], [270, 244]], HAIR[0]); strand([[458, 196], [500, 250], [566, 262]], LINE.hair); strand([[366, 104], [348, 150]], HAIR[0]); strand([[560, 150], [586, 188], [628, 214]], HAIR[0]);
  shine(s, Math.round(K(278, 0)[0] + ox - 1), Math.round(K(0, 316)[1] + oy));
  // contour between fringe and skin
  s.lay(s.part(), null);
  for (let y = 1; y < s.h; y++) for (let x = 0; x < s.w; x++) { const i = y * s.w + x; if (f.d[i] && !front.d[i] && front.d[i - s.w]) s.d[i] = C(SKIN[0]); }
  // features, placed pixel by pixel
  const [ex, ey] = [Math.round(K(278, 0)[0] + ox - 1), Math.round(K(0, 316)[1] + oy)], q = s.part();
  if (blink) for (const x of [ex, ex + 6]) q.px(x, ey + 3, INK).px(x + 1, ey + 3, INK);
  else for (const x of [ex, ex + 6]) q.map(EYE, x, ey, { k: INK, w: '#ffffff', b: '#7b4a3a', n: '#4d3b3c' });
  q.map(['.kk', 'kkk', 'kss', '.k.'], ex + 11, ey + 1, { k: SKIN[1], s: SKIN[0] });
  if (mouth === 'open') q.map(['ddd', 'drr', 'drr'], ex + 3, ey + 5, { d: '#6b1f22', r: '#e2604f' });
  else if (mouth === 'smile') q.map(SMILE, ex + 2, ey + 5, { d: '#a34a38' });
  q.px(ex + 8, ey + 5, '#f7a583').px(ex + 9, ey + 5, '#f7a583').px(ex - 1, ey + 5, '#f7a583');
  s.lay(q, null);
}

function boot(s, a, ang, T, far) {
  const at = p => turn(p, ang * deg, a), p = s.part();
  p.poly(at([[-2.6, -2.7], [2.8, -2.6], [3.1, 0.6], [3.4, 4.5], [-6, 4.5], [-6.9, 3.2], [-6.4, 0.9], [-3, -0.5]]), T[1]);
  p.tint(at([[1, -4], [4, -4], [4, 3.4], [1.6, 3.4]]), T[0]).tint(at([[-6.9, 1.7], [-6, 0.2], [-3, -1], [-2.2, 0.4], [-4.6, 1.5]]), T[2]);
  p.tint(at([[-2.9, -4], [2.9, -4], [2.9, -1.7], [-2.9, -1.7]]), far ? T[1] : T[2]).tint(at([[-7, 3.3], [4, 3.3], [4, 5], [-7, 5]]), T[0]);
  const [l1] = at([[-1.2, -1.2]]); if (!far) p.px(Math.floor(l1[0]), Math.floor(l1[1]), LINE.boot, true);
  s.lay(p.clean(), LINE.boot);
}
// two-bone leg, knee always towards the direction of travel (left)
function knee(h, a, l1, l2) {
  const dx = a[0] - h[0], dy = a[1] - h[1], D = Math.hypot(dx, dy) || 0.01, d = Math.min(D, l1 + l2 - 0.02), k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), e = Math.sqrt(Math.max(0, l1 * l1 - k * k)), ux = dx / D, uy = dy / D;
  return [h[0] + ux * k * (D / d) - uy * e, h[1] + uy * k * (D / d) + ux * e];
}
function leg(s, h, a, ang, l1, l2, far, cuff = 0.9) {
  const k = knee(h, a, l1, l2), P = far ? PANTS_FAR : PANTS, B = far ? BOOT_FAR : BOOT, S = far ? ['#c9825f', '#e9ad82', '#e9ad82'] : SKIN;
  const top = turn([[0, -2.4]], ang * deg, a)[0];
  s.lay(s.part().limb(k, top, 2.2, 2.1, S), LINE.skin); boot(s, a, ang, B, far);
  const c = [k[0] + (top[0] - k[0]) * 0.27, k[1] + (top[1] - k[1]) * 0.27];
  const p = s.part().limb(k, c, 4.4, 4.2, P, -9, cuff, -0.12).limb(h, k, 5, 4.5, P).clean();
  // turned-up hem
  const vx = c[0] - k[0], vy = c[1] - k[1], L = Math.hypot(vx, vy) || 1;
  p.each((x, y, i) => { if (!p.d[i]) return; const t = ((x + 0.5 - c[0]) * vx + (y + 0.5 - c[1]) * vy) / L, u = Math.abs((x + 0.5 - c[0]) * -vy + (y + 0.5 - c[1]) * vx) / L; if (u < 4.6 && t > -0.2 && t < 1.6) p.d[i] = C(P[0]); });
  s.lay(p, LINE.pants); return k;
}
const HAND = { // palms and fingers, 1:1
  reach: [['..hh...', '.hhhhh.', 'hhhhhhh', '.hhhhsh', 'hhhhhs.', '.hhhh..'], 6, 3],
  grab: [['...hh..', '.hhhhhh', 'hhhhhhs', '.hhhhs.', 'hhhhh..', '.hh....'], 6, 2],
  fist: [['hhh', 'hhhs', 'hhss'], 1, 1],
  rest: [['.hhh', 'hhhh', 'hhhs', 'hhss', '.hs.'], 2, 0],
};
function hand(s, w, kind) { const [m, ax, ay] = HAND[kind]; s.lay(s.part().map(m, Math.round(w[0]) - ax, Math.round(w[1]) - ay, { h: SKIN[1], s: SKIN[0], i: SKIN[2] }), LINE.skin); }
function arm(s, sh, w, bend, kind, far) {
  const mx = (sh[0] + w[0]) / 2, my = (sh[1] + w[1]) / 2, dx = w[0] - sh[0], dy = w[1] - sh[1], L = Math.hypot(dx, dy) || 1, e = [mx - (dy / L) * bend, my + (dx / L) * bend];
  hand(s, w, kind);
  s.lay(s.part().limb(sh, e, 2.4, 2.3, SKIN).limb(e, w, 2.3, 1.9, SKIN), LINE.skin);
  hand2(s, w, kind);
  const c = [sh[0] + (e[0] - sh[0]) * 0.72, sh[1] + (e[1] - sh[1]) * 0.72];
  s.lay(s.part().limb(sh, c, 4, 3.7, far ? ['#a99eb4', '#d9d0d8', '#efe7e8'] : SHIRT, -9, 1), LINE.shirt, far ? null : (x, y) => (x + 0.5 - sh[0]) * 0.6 - (y + 0.5 - sh[1]) * 0.8 > 1.4);
}
// redraw the palm over the wrist contour so hand and forearm read as one piece
function hand2(s, w, kind) { const [m, ax, ay] = HAND[kind], p = s.part().map(m, Math.round(w[0]) - ax, Math.round(w[1]) - ay, { h: SKIN[1], s: SKIN[0] }); s.lay(p, null); }

function ribbon(s, o, dir, len, wide, amp, ph, droop, tones) {
  // a travelling wave that grows towards a pointed tip
  const N = 26, top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = o[0] + Math.cos(dir) * len * t, y = o[1] + Math.sin(dir) * len * t + droop * t * t + Math.sin(ph - t * 4.2) * amp * (0.1 + t), w = 1.3 + (wide - 1.3) * Math.sin(Math.min(1, t * 1.7) * Math.PI / 2) - Math.pow(Math.max(0, t - 0.5) / 0.5, 1.6) * (wide - 0.2);
    top.push([x, y - w]); bot.push([x + t * 0.8, y + w]);
  }
  const p = s.part().poly([...top, ...bot.slice().reverse()], tones[1]), cut = (i, g) => [top[i][0] + (bot[i][0] - top[i][0]) * g, top[i][1] + (bot[i][1] - top[i][1]) * g];
  for (let i = 0; i < N; i++) { const sl = Math.cos(ph - (i / N) * 4.2); // rising cloth catches the sun, falling cloth turns away
    p.tint([cut(i, sl > 0.2 ? 0.5 : 0.74), cut(i + 1, sl > 0.2 ? 0.5 : 0.74), bot[i + 1], bot[i]], tones[0]);
    if (sl < 0.1 && i > 6 && i < 23) p.tint([top[i], top[i + 1], cut(i + 1, 0.34), cut(i, 0.34)], tones[2]); }
  s.lay(p.clean(), LINE.red);
}
function scarfTail(s, o, dir, len, amp, ph, droop) {
  ribbon(s, o, dir + 0.26, len * 0.74, 2.7, amp * 0.8, ph - 0.9, droop, ['#741424', '#b3212a', '#c92c2c']);
  ribbon(s, o, dir, len, 3, amp, ph, droop, RED);
}
function bag(s, o, rot) {
  const at = p => turn(p, rot * deg, o), p = s.part();
  p.poly(at([[-5.6, -3.6], [-4, -5], [4.4, -5], [5.6, -3.4], [5.3, 3.8], [4, 5.2], [-4.2, 5.2], [-5.4, 3.8]]), BAG[1]);
  p.tint(at([[-6, 2.6], [6, 2.6], [6, 6], [-6, 6]]), BAG[0]).tint(at([[3.6, -5], [6, -5], [6, 6], [3.9, 6]]), BAG[0]);
  s.lay(p, LINE.bag);
  const f = s.part().poly(at([[-5.6, -3.6], [-4, -5.1], [4.4, -5.1], [5.6, -3.4], [5.2, 0.2], [2, 1.7], [-2.4, 1.7], [-5.2, 0.2]]), BAG[1]).tint(at([[-5, -3.3], [-3.6, -5.2], [3.8, -5.2], [4.2, -3], [-4.6, -2.2]]), BAG[2]);
  const keep = s.part().poly(at([[-5.6, -3.6], [-4, -5], [4.4, -5], [5.6, -3.4], [5.3, 3.8], [4, 5.2], [-4.2, 5.2], [-5.4, 3.8]]), BAG[1]);
  s.lay(f, LINE.bag, (x, y) => !keep.d[y * s.w + x]);
  const b = at([[0, 1.6]])[0], bx = Math.floor(b[0]), by = Math.floor(b[1]); s.lay(s.part().px(bx, by, '#ffd451').px(bx, by - 1, '#f0ac2c').px(bx + 1, by, '#c97f1e'), null);
}

/*  Run: 0 contact, 1 down, 2 push-off, 3 flight, then the other leg.
    A planted foot travels +7 px per frame, so 56 px of ground per loop keeps it from sliding. */
const RUN_FOOT = [[-9.5, 62.2, 20], [-2.5, 62.5, 0], [4.5, 60.9, -24], [11.5, 57, -58], [13.5, 53, -84], [8.5, 52.6, -78], [-1.5, 55.2, -34], [-10, 58.6, 14]];
const RUN_BODY = [0, 2, 1, -2, 0, 2, 1, -2], RUN_HEAD = [-1, 1, 1, -1, -1, 1, 1, -1];
const NEAR_HAND = [[27.5, 42.5], [28.5, 44.5], [28.5, 44], [27.5, 41.5], [26, 41], [25, 43], [25, 43], [26, 41]], FAR_HAND = [[16.5, 37], [15.5, 39], [15.5, 38], [16.5, 35.5], [18, 35.5], [18.5, 37.5], [18.5, 37], [17.5, 34.5]];

function heroRun(s, f) {
  const b = RUN_BODY[f], hb = RUN_HEAD[f], hip = [41, 46 + b], a = f / 8 * TAU, g = (f + 4) % 8, foot = i => [41 + RUN_FOOT[i][0], RUN_FOOT[i][1]];
  const lag = RUN_BODY[(f + 7) % 8];
  scarfTail(s, [39.5, 29.5 + hb], -0.2 + lag * 0.06, 21, 2.1, a * 2, 1);
  arm(s, [31, 35 + b], [FAR_HAND[f][0], FAR_HAND[f][1] + b * 0.5], -0.9, 'reach', true);
  leg(s, [hip[0] + 2, hip[1] - 0.4], [foot(g)[0] + 1.5, foot(g)[1] - 0.4], RUN_FOOT[g][2], 8.8, 9, true);
  // torso: leaning into the run, weight ahead of the hips
  const T = pts => move(pts.map(([X, Y]) => K(X, Y)), 0, b), t = s.part();
  t.poly(T([[366, 470], [400, 560], [462, 640], [470, 700], [640, 716], [690, 590], [650, 500], [590, 440], [520, 420], [430, 420]]), SHIRT[1]);
  t.tint(T([[600, 480], [700, 560], [650, 720], [560, 720], [596, 600]]), SHIRT[0]).tint(T([[440, 600], [560, 640], [650, 660], [650, 720], [460, 720]]), SHIRT[0]);
  t.line(T([[392, 500], [440, 560], [540, 612], [660, 640]]), '#7a4527').line(move(T([[392, 500], [440, 560], [540, 612], [660, 640]]), 0, 1), '#5a301b');
  s.lay(t, LINE.shirt);
  leg(s, hip, foot(f), RUN_FOOT[f][2], 8.8, 9, false);
  bag(s, [48.8, 43 + b + (lag > 0 ? -1 : lag < -1 ? 1 : 0)], -16 + lag * 4);
  // scarf round the neck, then the head over it
  const n = s.part().poly(move([[356, 456], [398, 516], [446, 506], [498, 452], [586, 428], [584, 380], [440, 380]].map(p => K(...p)), 0, hb), RED[1]);
  n.tint(move([[356, 456], [398, 516], [446, 506], [498, 452], [586, 428], [584, 410], [480, 436], [430, 484], [398, 490]].map(p => K(...p)), 0, hb), RED[0]); s.lay(n, LINE.red);
  head(s, 0, hb, { wind: [1.1 + Math.sin(a * 2) * 0.35, [0.1, -1, -0.7, 0.55][f % 4]], mouth: 'open' });
  arm(s, [38.6, 36.4 + b], [NEAR_HAND[f][0], NEAR_HAND[f][1] + b * 0.6], -1.2, 'grab', false);
}

const IDLE_BREATH = [0, 0, 1, 1, 1, 1, 0, 0], IDLE_HEAD = [0, 0, 0, 1, 1, 1, 1, 0];
function heroIdle(s, f) {
  const b = IDLE_BREATH[f], hb = IDLE_HEAD[f] - 1, a = f / 8 * TAU;
  scarfTail(s, [45, 32.5 + hb], 0.42, 15.5, 1.1, a, 2);
  arm(s, [34.4, 38.4 + b], [31.4, 47.4 + b], 0.7, 'rest', true);
  leg(s, [37.8, 47], [35.4, 62.5], 0, 7.3, 8.2, true, 0.2);
  leg(s, [43, 47], [43.8, 62.5], 0, 7.3, 8.2, false, 0.2);
  const t = s.part().poly([[35, 34 + b], [45, 34 + b], [48.4, 38 + b], [48, 50], [34.2, 50], [34.2, 39 + b]], SHIRT[1]);
  t.tint([[45, 42 + b], [49, 39 + b], [49, 51], [42.6, 51], [44, 46]], SHIRT[0]).tint([[34, 48.4], [48, 47.4], [48, 51], [34, 51]], SHIRT[0]).tint([[34, 37 + b], [40, 38.4 + b], [47, 36 + b], [47, 34], [34, 34]], SHIRT[0]);
  const st = [[36, 36 + b], [41, 41 + b], [48, 46]]; t.line(st, '#8a512c').line(move(st, 0, 1), '#5a301b');
  s.lay(t, LINE.shirt);
  bag(s, [51, 49.6 + (f === 3 || f === 4 ? 1 : 0)], -5);
  const n = s.part().poly(move([[33.4, 33], [35.4, 37], [39, 37.8], [44, 36.2], [48.4, 34.6], [48, 30], [36, 30]], 0, hb), RED[1]).tint(move([[33.4, 34.6], [35.4, 37.2], [39, 38], [44, 36.4], [48.8, 34.8], [48.4, 33.4], [43, 34.8], [38.6, 36.2]], 0, hb), RED[0]);
  s.lay(n, LINE.red);
  head(s, 9, 1 + hb, { wind: [0.35 + Math.sin(a) * 0.5, Math.cos(a) * 0.3], blink: f === 5, mouth: 'smile' });
  const e = [47.4, 45.8 + b * 0.6], w = [41.4, 43.4 + b], sh = [45.4, 39 + b];
  s.lay(s.part().limb(sh, e, 2.3, 2.2, SKIN).limb(e, w, 2.2, 1.8, SKIN), LINE.skin);
  hand(s, [w[0] - 1.2, w[1] - 0.4], 'fist'); s.lay(s.part().limb(e, w, 2.1, 1.7, SKIN, 0.4, -0.6), null);
  s.lay(s.part().limb(sh, [46.2, 41 + b], 3.6, 3.3, SHIRT, -9, 0.9), LINE.shirt, (x, y) => y < sh[1] - 1.5 && x < sh[0] + 2);
}

/* ----------------------------------------------------------------- cabbage */
const Q = (X, Y) => [(X - 452) * 0.0415 + 24, (Y - 810) * 0.0415 + 38];
const LEAF = { line: '#16301b', deep: '#2c6f2d', dark: '#4a9a34', mid: '#86bf2f', lime: '#b9dc3c', vein: '#f0f8a4' }, BODY = ['#8db95a', '#c0d96c', '#eaf38f'], FOOT = ['#5b3222', '#845036', '#a4694a'];
// x, y, flap: how much a point follows the bounce
const CROWN = [
  [180, 284, .2], [184, 214, .2], [236, 154, .3], [290, 146, .2], [302, 108, .3], [342, 84, .3], [406, 74, .3], [432, 46, .4], [586, 46, .4], [604, 74, .3], [652, 84, .3], [692, 112, .3], [722, 158, .4], [790, 158, .8], [836, 184, 1], [848, 230, 1], [872, 246, 1.2], [870, 366, 1.3], [832, 410, 1.2], [806, 420, 1], [806, 490, 1], [772, 540, 1], [734, 572, 1], [690, 566, .7], [640, 550, .5], [582, 512, .3], [552, 482, .2], [552, 412, 0], [482, 376, 0], [430, 346, 0], [290, 346, 0], [216, 400, .2], [186, 444, .5], [180, 512, 1], [130, 506, 1.1], [94, 472, 1.2], [88, 440, 1.2], [58, 426, 1.3], [56, 350, 1.2], [100, 300, .9], [130, 286, .6],
];
function cabbage(s, pose, f) {
  const run = pose === 'run', a = f / 8 * TAU;
  const lift = run ? [0, 1, 0, -2, 0, 1, 0, -2][f] : 0, flap = run ? [-0.6, 0.9, 0.5, -1.7, -0.6, 0.9, 0.5, -1.7][f] : [0, 0.3, 0.6, 0.8, 0.6, 0.3, 0, -0.2][f], sy = run ? [1, 0.955, 1, 1.03, 1, 0.955, 1, 1.03][f] : [1, 1, 0.985, 0.965, 0.965, 0.985, 1, 1][f], sway = run ? 0.7 : Math.sin(a) * 0.45;
  const base = Q(0, 715)[1], at = pts => pts.map(([X, Y, k = 0]) => { const [x, y] = Q(X, Y), side = x < 24 ? -1 : 1; return [24 + (x - 24) * (1 + (1 - sy) * 0.6) + sway * k * (run ? 1 : side), base + (y - base) * sy + lift + flap * k - 1]; });
  // feet
  const foot = (x, y, ang, hx, far) => {
    const T = far ? ['#432418', '#63392a', '#7a4a36'] : FOOT, an = [x, y];
    s.lay(s.part().limb([hx, 31.5 + lift], an, 1.5, 1.4, T), LINE_FOOT);
    const p = s.part().poly(turn([[-1.7, -1.7], [1.7, -1.7], [1.9, 2], [-3.2, 2], [-3.9, 1], [-3.4, -0.4]], ang * deg, an), T[1]).tint(turn([[-4, 1], [2, 1], [2, 2.2], [-4, 2.2]], ang * deg, an), T[0]).tint(turn([[-3.6, 0], [-2.8, -1], [-1, -1.8], [-0.8, -0.5]], ang * deg, an), T[2]);
    s.lay(p.clean(), LINE_FOOT);
  };
  const LINE_FOOT = '#26140e', STEP = [[-7.5, 34.8, 22], [-2.5, 35, 0], [2.5, 34.5, -12], [7.5, 32, -48], [9, 31.6, -72], [6, 32.2, -50], [-1, 32.8, -8], [-7.5, 32, 20]];
  if (run) { const g = (f + 4) % 8; foot(25 + STEP[g][0], STEP[g][1], STEP[g][2], 25.4, true); foot(23.4 + STEP[f][0], STEP[f][1], STEP[f][2], 23.4, false); }
  else { foot(27.6, 35, 0, 27.4, true); foot(20.4, 35, 0, 20.6, false); }
  // body
  const oval = (cx, cy, rx, ry, n = 28) => Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * TAU) * rx, cy + Math.sin(i / n * TAU) * ry]);
  const body = s.part().poly(at(oval(440, 526, 258, 192)), BODY[1]);
  body.tint(at(oval(610, 640, 250, 150)), BODY[0]).tint(at([[180, 640], [700, 640], [700, 730], [180, 730]]), BODY[0]).tint(at(oval(372, 512, 182, 142)), BODY[2]);
  s.lay(body.clean(), '#2b4a1f');
  // crown of leaves
  const c = s.part().poly(at(CROWN), LEAF.lime), t = (pts, k) => c.tint(at(pts), k);
  t([[600, 60, .3], [730, 150, .4], [850, 180, 1], [880, 300, 1.2], [830, 420, 1.1], [800, 520, 1], [740, 580, 1], [560, 500, .2], [540, 400, 0], [470, 370, 0], [560, 330, .1], [640, 270, .3], [610, 160, .3]], LEAF.mid);
  t([[716, 170, .4], [830, 190, 1], [842, 236, 1], [760, 290, .7], [724, 262, .5]], LEAF.dark);
  t([[700, 336, .6], [858, 318, 1.2], [862, 360, 1.3], [800, 410, 1], [792, 486, 1], [736, 540, 1], [676, 470, .6], [636, 400, .4]], LEAF.dark);
  t([[734, 400, .7], [800, 408, 1], [780, 476, 1], [736, 520, 1], [690, 460, .6]], LEAF.deep);
  t([[484, 372, 0], [560, 404, .1], [600, 470, .3], [680, 540, .6], [640, 556, .5], [560, 490, .2], [548, 412, 0]], LEAF.dark);
  t([[204, 300, .2], [208, 236, .2], [284, 202, .1], [356, 226, 0], [420, 288, 0], [432, 350, 0], [290, 350, 0]], LEAF.dark); t([[232, 296, .1], [238, 250, .1], [300, 232, 0], [360, 262, 0], [408, 316, 0], [410, 350, 0], [300, 350, 0]], LEAF.deep);
  t([[86, 350, 1.1], [132, 318, .7], [204, 308, .2], [292, 348, 0], [214, 404, .2], [184, 446, .5], [176, 500, 1], [130, 492, 1], [100, 450, 1.1]], LEAF.dark); t([[112, 372, 1], [150, 344, .6], [216, 344, .1], [240, 372, .1], [190, 430, .4], [170, 480, .9], [128, 460, 1]], LEAF.deep);
  c.clean();
  const v = (pts, k = LEAF.vein) => c.line(at(pts), k);
  v([[430, 316], [430, 250], [446, 176], [460, 84, .3]]); v([[432, 244], [500, 186], [560, 140, .2], [676, 136, .3]]); v([[404, 246], [360, 186, .1], [334, 134, .2]]); v([[470, 344], [580, 296, .1], [700, 288, .5], [780, 296, .8]]); v([[584, 286, .1], [600, 210, .2], [604, 160, .3]], '#d7ec62');
  s.lay(c, LEAF.line);
  // eyes
  const [ex, ey] = at([[262, 474]])[0].map(Math.floor), q = s.part(), shut = !run && f === 6;
  for (const x of [ex, ex + 5]) if (shut) q.px(x, ey + 2, '#1d2a17').px(x + 1, ey + 2, '#1d2a17'); else for (let j = 0; j < 4; j++) q.px(x, ey + j, '#1d2a17').px(x + 1, ey + j, j ? '#1d2a17' : '#3a4d24');
  s.lay(q, null);
}

/* ------------------------------------------------------------------ public */
export const ACTORS = { hero: { width: 80, height: 72, anchor: [40, 68], runStride: 56 }, cabbage: { width: 48, height: 40, anchor: [24, 38], runStride: 40 } };
const cache = new Map();
export function actorPixels(who, pose, frame) {
  const m = ACTORS[who]; if (!m || (pose !== 'run' && pose !== 'idle')) throw new Error(`unknown actor or pose: ${who} ${pose}`);
  const f = ((Math.floor(frame) % 8) + 8) % 8, id = who + pose + f; let d = cache.get(id);
  if (!d) { const s = new Sheet(m.width, m.height); who === 'hero' ? (pose === 'run' ? heroRun : heroIdle)(s, f) : cabbage(s, pose, f); d = s.d; cache.set(id, d); }
  return d;
}
export function actorFrame(who, pose, frame) {
  const px = actorPixels(who, pose, frame), m = ACTORS[who], c = document.createElement('canvas'); c.width = m.width; c.height = m.height;
  const g = c.getContext('2d'), im = g.createImageData(m.width, m.height); im.data.set(new Uint8ClampedArray(px.buffer)); g.putImageData(im, 0, 0); return c;
}
