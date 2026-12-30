/* body.js — 3D 선수 모델. 관절 뼈대에 피부를 입힌 한 장짜리 메시를 코드로 만들고,
   손·발 위치로 지정한 동작을 역운동학(IK)으로 푼다.
   선수 좌표: +Z가 바라보는 방향, +X가 선수의 왼쪽. 단위는 m. */
window.OP = window.OP || {};

OP.body = (() => {
  const T = THREE, D = Math.PI / 180, V = (x, y, z) => new T.Vector3(x, y, z);
  const B = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, Lu: 5, Lf: 6, Lh: 7, Ru: 8, Rf: 9, Rh: 10, Lt: 11, Lc: 12, Lft: 13, Rt: 14, Rc: 15, Rft: 16 };
  const REST = [[0, .95, 0], [0, 1.08, 0], [0, 1.26, 0], [0, 1.50, -.012], [0, 1.575, .005], [.182, 1.425, -.012], [.462, 1.425, -.012], [.72, 1.425, -.012], [-.182, 1.425, -.012], [-.462, 1.425, -.012], [-.72, 1.425, -.012], [.098, .91, 0], [.098, .49, .004], [.098, .085, -.01], [-.098, .91, 0], [-.098, .49, .004], [-.098, .085, -.01]];
  const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
  const ARM = [.28, .258], LEG = [.42, .405];

  /* 텍스처 한 장의 구역 (x, y, 너비, 높이) */
  const REG = { torso: [0, 0, .5, .4], head: [.5, 0, .5, .4], pants: [0, .4, .25, .4], sleeve: [.25, .4, .125, .25], cap: [.5, .4, .3, .25], helmet: [.5, .65, .3, .2] };
  const SW = ['skin', 'sock', 'shoe', 'sole', 'belt', 'under', 'leather', 'leather2', 'hair', 'brim', 'metal', 'dark', 'pad', 'white', 'lace', 'palm'];
  SW.forEach((k, i) => REG[k] = [.0625 * i, .9, .0625, .0625]);

  /* ── 형태 ── */
  function builder() {
    const pos = [], uv = [], si = [], sw = [], nor = [], idx = [];
    /* 고리(ring)를 이어 붙여 관 모양을 만든다 */
    function loft(rings, o) {
      const N = o.seg || 12, R = REG[o.reg], base = pos.length / 3, ax = o.axis || 'y', M = rings.length, P = [];
      let len = [0]; for (let i = 1; i < M; i++) len.push(len[i - 1] + Math.hypot(...rings[i].c.map((v, k) => v - rings[i - 1].c[k])) + Math.abs(rings[i].r[0] - rings[i - 1].r[0]) * .5);
      rings.forEach((g, i) => {
        const [cx, cy, cz] = g.c, [ra, rb] = g.r, ex = 2 / (g.e || 2);
        for (let j = 0; j <= N; j++) {
          const a = (j / N - .5) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), S = Math.sign(s) * Math.pow(Math.abs(s), ex) * ra, C = Math.sign(c) * Math.pow(Math.abs(c), ex) * rb;
          const p = ax === 'y' ? [cx + S, cy, cz + C] : ax === 'x' ? [cx, cy + S, cz + C] : [cx + S, cy + C, cz];
          if (o.warp) o.warp(p, a, i / (M - 1));
          P.push(p); pos.push(...p);
          const v = g.v != null ? g.v : len[i] / (len[M - 1] || 1), pad = .004;
          uv.push(R[0] + pad + (R[2] - pad * 2) * (j / N), 1 - (R[1] + pad + (R[3] - pad * 2) * v));
          const w = g.w; si.push(w[0][0], w[1] ? w[1][0] : 0, 0, 0); sw.push(w[0][1], w[1] ? w[1][1] : 0, 0, 0);
        }
      });
      const tri = []; for (let i = 0; i < M - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + 1, c = a + N + 1, d = c + 1; tri.push([a, b, c], [b, d, c]); }
      let vol = 0; for (const [a, b, c] of tri) { const A = P[a], E = P[b], F = P[c], m = rings[0].c; const q = p => p.map((v, k) => v - m[k]); const [x, y, z] = [q(A), q(E), q(F)]; vol += x[0] * (y[1] * z[2] - y[2] * z[1]) - x[1] * (y[0] * z[2] - y[2] * z[0]) + x[2] * (y[0] * z[1] - y[1] * z[0]); }
      const n = P.map(() => [0, 0, 0]);
      for (const t of tri) { if (vol < 0) t.reverse(); const [a, b, c] = t.map(i => P[i]), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; t.forEach(i => f.forEach((v, k) => n[i][k] += v)); idx.push(...t.map(i => i + base)); }
      for (let i = 0; i < M; i++) { const a = i * (N + 1), b = a + N; for (let k = 0; k < 3; k++) n[a][k] = n[b][k] = n[a][k] + n[b][k]; }
      n.forEach(v => { const l = Math.hypot(...v) || 1; nor.push(v[0] / l, v[1] / l, v[2] / l); });
    }
    const blob = (c, r, bone, reg, o = {}) => { const K = o.n || 7, rings = []; for (let i = 0; i <= K; i++) { const a = Math.PI * i / K, s = Math.max(.02, Math.sin(a)); rings.push({ c: [c[0], c[1] + r[1] * Math.cos(a), c[2]], r: [r[0] * s, r[2] * s], w: [[bone, 1]] }); } loft(rings, Object.assign({ reg, seg: o.seg || 10 }, o)); };
    function done() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); g.setIndex(idx); return g;
    }
    return { loft, blob, done };
  }

  const cache = {};
  /* kind: {head: cap|helmet|mask, glove: L|R|'', hair: short|buzz|shaggy|long, glasses} */
  function geometry(kind) {
    const key = [kind.head, kind.glove, kind.hair, kind.glasses ? 1 : 0].join(); if (cache[key]) return cache[key];
    const b = builder(), w1 = i => [[i, 1]], w2 = (i, j, t) => [[i, 1 - t], [j, t]];
    /* 몸통: 유니폼 상의 */
    b.loft([
      { c: [0, 1.505, -.012], r: [.058, .058], w: w2(2, 3, .5) }, { c: [0, 1.495, -.012], r: [.082, .075], w: w1(2) }, { c: [0, 1.478, -.014], r: [.135, .092], w: w1(2) }, { c: [0, 1.45, -.014], r: [.183, .108], w: w1(2), e: 2.2 },
      { c: [0, 1.40, -.008], r: [.198, .124], w: w1(2), e: 2.4 }, { c: [0, 1.32, .002], r: [.192, .133], w: w1(2), e: 2.5 }, { c: [0, 1.23, .004], r: [.178, .127], w: w2(2, 1, .35), e: 2.5 }, { c: [0, 1.14, .002], r: [.165, .121], w: w2(2, 1, .8), e: 2.4 },
      { c: [0, 1.06, .002], r: [.168, .125], w: w2(1, 0, .55), e: 2.4 }, { c: [0, 1.015, .002], r: [.175, .13], w: w2(1, 0, .8), e: 2.4 }, { c: [0, .992, .002], r: [.158, .114], w: w1(0), e: 2.4 }
    ], { reg: 'torso', seg: 24 });
    b.loft([{ c: [0, 1.004, .002], r: [.163, .118], w: w1(0), e: 2.4 }, { c: [0, .966, .002], r: [.166, .121], w: w1(0), e: 2.4 }], { reg: 'belt', seg: 20 });
    b.blob([0, .985, .122], [.022, .017, .008], 0, 'metal', { seg: 8, n: 4 });
    b.loft([{ c: [0, .975, 0], r: [.164, .119], w: w1(0), e: 2.4, v: 0 }, { c: [0, .925, -.004], r: [.17, .126], w: w1(0), e: 2.5, v: .1 }, { c: [0, .875, -.006], r: [.15, .113], w: w1(0), e: 2.6, v: .2 }, { c: [0, .83, -.004], r: [.088, .076], w: w1(0), v: .26 }, { c: [0, .8, 0], r: [.01, .01], w: w1(0), v: .28 }], { reg: 'pants', seg: 20 });
    b.loft([{ c: [0, 1.49, -.012], r: [.062, .064], w: w1(3) }, { c: [0, 1.54, -.004], r: [.058, .061], w: w1(3) }, { c: [0, 1.6, .004], r: [.059, .062], w: w1(4) }], { reg: 'skin', seg: 12 });
    b.loft([{ c: [0, 1.512, -.01], r: [.067, .069], w: w1(3) }, { c: [0, 1.488, -.012], r: [.073, .072], w: w1(2) }], { reg: 'under', seg: 12 });
    for (const s of [1, -1]) {
      const U = s > 0 ? 5 : 8, F = U + 1, H = U + 2, L = s > 0 ? 11 : 14, C = L + 1, A = L + 2, y = 1.425, z = -.012, X = v => s * v;
      /* 다리 */
      b.loft([{ c: [X(.084), .95, -.002], r: [.086, .116], w: w1(0), v: .1 }, { c: [X(.09), .88, -.005], r: [.095, .119], w: w2(L, 0, .4), v: .2 }, { c: [X(.097), .8, 0], r: [.092, .108], w: w1(L), v: .32 }, { c: [X(.1), .68, .004], r: [.079, .088], w: w1(L), v: .48 }, { c: [X(.099), .56, .006], r: [.069, .076], w: w2(L, C, .12), v: .64 }, { c: [X(.098), .5, .01], r: [.066, .074], w: w2(L, C, .5), v: .72 }, { c: [X(.098), .44, .002], r: [.066, .074], w: w2(L, C, .88), v: .8 }, { c: [X(.098), .37, -.008], r: [.068, .076], w: w1(C), v: .9 }, { c: [X(.098), .325, -.008], r: [.066, .074], w: w1(C), v: .97 }, { c: [X(.098), .312, -.006], r: [.05, .055], w: w1(C), v: 1 }], { reg: 'pants', seg: 14 });
      b.loft([{ c: [X(.098), .36, -.006], r: [.052, .058], w: w1(C) }, { c: [X(.098), .29, -.008], r: [.05, .055], w: w1(C) }, { c: [X(.098), .2, -.008], r: [.04, .044], w: w1(C) }, { c: [X(.098), .12, -.008], r: [.036, .042], w: w2(C, A, .3) }, { c: [X(.098), .07, -.004], r: [.038, .05], w: w1(A) }], { reg: 'sock', seg: 12 });
      b.loft([{ c: [X(.098), .058, -.078], r: [.012, .02], w: w1(A) }, { c: [X(.098), .06, -.068], r: [.034, .042], w: w1(A) }, { c: [X(.098), .068, -.03], r: [.041, .055], w: w1(A) }, { c: [X(.098), .064, .02], r: [.043, .052], w: w1(A) }, { c: [X(.1), .048, .08], r: [.049, .036], w: w1(A) }, { c: [X(.102), .038, .135], r: [.049, .026], w: w1(A) }, { c: [X(.102), .032, .172], r: [.034, .019], w: w1(A) }, { c: [X(.102), .03, .186], r: [.008, .008], w: w1(A) }], { axis: 'z', reg: 'shoe', seg: 12, warp: p => { p[1] = Math.max(.012, p[1]); } });
      b.loft([{ c: [X(.098), .008, -.07], r: [.034, .012], w: w1(A) }, { c: [X(.1), .008, .03], r: [.045, .012], w: w1(A) }, { c: [X(.102), .008, .13], r: [.05, .012], w: w1(A) }, { c: [X(.102), .008, .178], r: [.026, .012], w: w1(A) }], { axis: 'z', reg: 'sole', seg: 8 });
      /* 팔: 안쪽 언더셔츠 + 헐렁한 반소매 */
      b.loft([{ c: [X(.15), y, z], r: [.055, .058], w: w1(2) }, { c: [X(.24), y, z], r: [.052, .055], w: w1(U) }, { c: [X(.34), y, z], r: [.047, .05], w: w1(U) }, { c: [X(.42), y, z], r: [.04, .042], w: w2(U, F, .15) }, { c: [X(.462), y, z], r: [.039, .041], w: w2(U, F, .5) }, { c: [X(.505), y, z], r: [.041, .042], w: w2(U, F, .88) }, { c: [X(.56), y, z], r: [.041, .042], w: w1(F) }, { c: [X(.64), y, z], r: [.034, .035], w: w1(F) }, { c: [X(.7), y, z], r: [.027, .031], w: w1(F) }, { c: [X(.712), y, z], r: [.024, .028], w: w1(F) }], { axis: 'x', reg: 'under', seg: 12 });
      b.loft([{ c: [X(.1), y - .022, z], r: [.062, .075], w: w1(2), v: 0 }, { c: [X(.14), y - .014, z], r: [.07, .08], w: w2(2, U, .22), v: .12 }, { c: [X(.18), y - .01, z], r: [.074, .081], w: w2(2, U, .6), v: .26 }, { c: [X(.225), y - .007, z], r: [.075, .08], w: w2(2, U, .93), v: .45 }, { c: [X(.29), y - .008, z], r: [.074, .078], w: w1(U), v: .75 }, { c: [X(.345), y - .012, z], r: [.076, .079], w: w1(U), v: 1 }, { c: [X(.342), y - .008, z], r: [.05, .053], w: w1(U), v: 1 }], { axis: 'x', reg: 'sleeve', seg: 14 });
      const gl = (kind.glove === 'L') === (s > 0) && kind.glove;
      if (gl) {   // 글러브: 손바닥 쪽(-Y)이 오목한 두툼한 가죽
        b.loft([{ c: [X(.69), y, z], r: [.036, .044], w: w1(H) }, { c: [X(.73), y - .004, z], r: [.042, .062], w: w1(H) }, { c: [X(.79), y - .008, z], r: [.044, .096], w: w1(H), e: 2.5 }, { c: [X(.86), y - .016, z], r: [.042, .118], w: w1(H), e: 2.8 }, { c: [X(.93), y - .03, z], r: [.034, .117], w: w1(H), e: 2.8 }, { c: [X(.985), y - .048, z - .004], r: [.022, .094], w: w1(H), e: 2.4 }, { c: [X(1.0), y - .056, z - .004], r: [.006, .06], w: w1(H) }], { axis: 'x', reg: 'leather', seg: 16 });
        b.blob([X(.86), y - .054, z + .004], [.074, .014, .072], H, 'leather2', { seg: 12, n: 5 });
        for (const k of [-.062, -.022, .02, .06]) b.loft([{ c: [X(.85), y + .018, z + k], r: [.012, .016], w: w1(H) }, { c: [X(.92), y + .004, z + k * 1.1], r: [.017, .02], w: w1(H) }, { c: [X(.985), y - .03, z + k], r: [.013, .017], w: w1(H) }, { c: [X(1.012), y - .05, z + k * .95], r: [.004, .006], w: w1(H) }], { axis: 'x', reg: 'leather', seg: 7 });
        b.loft([{ c: [X(.76), y - .01, z + .07], r: [.02, .02], w: w1(H) }, { c: [X(.82), y - .03, z + .125], r: [.024, .024], w: w1(H) }, { c: [X(.885), y - .05, z + .145], r: [.02, .02], w: w1(H) }, { c: [X(.92), y - .06, z + .145], r: [.004, .004], w: w1(H) }], { axis: 'x', reg: 'leather', seg: 8 });
        b.loft([{ c: [X(.885), y - .05, z + .13], r: [.028, .012], w: w1(H) }, { c: [X(.965), y - .056, z + .085], r: [.028, .012], w: w1(H) }], { axis: 'x', reg: 'leather2', seg: 6 });
      } else {    // 가볍게 쥔 손
        b.loft([{ c: [X(.695), y, z], r: [.022, .027], w: w1(H) }, { c: [X(.73), y, z], r: [.025, .036], w: w1(H) }, { c: [X(.77), y - .004, z], r: [.026, .045], w: w1(H), e: 2.5 }, { c: [X(.805), y - .012, z], r: [.028, .045], w: w1(H), e: 2.6 }, { c: [X(.83), y - .026, z], r: [.03, .042], w: w1(H), e: 2.6 }, { c: [X(.842), y - .036, z], r: [.012, .025], w: w1(H) }], { axis: 'x', reg: 'skin', seg: 10 });
        b.loft([{ c: [X(.735), y - .008, z + .028], r: [.013, .013], w: w1(H) }, { c: [X(.775), y - .026, z + .05], r: [.014, .014], w: w1(H) }, { c: [X(.81), y - .046, z + .046], r: [.011, .011], w: w1(H) }, { c: [X(.822), y - .05, z + .04], r: [.003, .003], w: w1(H) }], { axis: 'x', reg: 'skin', seg: 7 });
      }
    }
    /* 머리: 턱·광대·코·눈두덩을 고리 모양과 변형으로 만든다 */
    const HS = 1.1, hy = v => 1.565 + v * HS, h = B.head;
    const face = (p, a) => {
      const f = Math.cos(a), sd = Math.abs(Math.sin(a)), yy = (p[1] - 1.565) / HS, g = (c, s) => Math.exp(-Math.pow((yy - c) / s, 2)), n = Math.exp(-Math.pow(a / .16, 2)), nb = Math.exp(-Math.pow(a / .27, 2));
      if (f > 0) { p[2] += n * (g(.088, .022) * .02 + g(.115, .032) * .009) + nb * g(.078, .013) * .007 - Math.exp(-Math.pow((Math.abs(a) - .37) / .17, 2)) * g(.122, .016) * .008 + Math.exp(-Math.pow(a / .5, 2)) * g(.148, .013) * .004 + nb * (g(.053, .009) + g(.04, .008)) * .004 + n * g(.006, .014) * .006; }
      if (sd > .8) p[0] *= 1 - g(.03, .03) * .02;
    };
    const HR = [[-.017, .012, .02, .036], [-.013, .031, .036, .033], [0, .049, .057, .022], [.016, .06, .073, .012], [.038, .069, .083, .005], [.062, .0755, .088, .001], [.078, .077, .089, 0], [.09, .078, .09, -.001], [.105, .0785, .0905, -.002], [.122, .0785, .091, -.003], [.137, .079, .092, -.004], [.15, .079, .0935, -.005], [.172, .078, .094, -.007], [.196, .071, .087, -.009], [.217, .055, .069, -.01], [.232, .032, .041, -.01], [.238, .004, .005, -.01]];
    b.loft(HR.slice().reverse().map(([y, rx, rz, z]) => ({ c: [0, hy(y), z * HS + .012], r: [rx * HS, rz * HS], w: w1(h), e: 2.15, v: (.238 - y) / .255 })), { reg: 'head', seg: 32, warp: face });
    for (const s of [1, -1]) b.blob([s * .088, hy(.098), .004], [.011, .034, .021], h, 'skin', { seg: 8, n: 6 });
    /* 머리카락: 모자 아래로 보이는 뒤·옆 */
    const hl = { buzz: .08, short: .058, shaggy: .008, long: -.055 }[kind.hair || 'short'], ht = { buzz: .002, short: .005, shaggy: .012, long: .011 }[kind.hair || 'short'];
    b.loft([.2, .16, .12, (.12 + hl) / 2, hl + .012, hl].map((y, i) => { const t = i === 5 ? -.006 : ht, k = y < .03 ? .84 : y < .07 ? .9 : 1; return { c: [0, hy(y), -.008], r: [(.0785 * k + t) * HS, (.092 * k + t) * HS], w: w1(h), e: 2.1 }; }), { reg: 'hair', seg: 28, warp: (p, a) => { const f = Math.cos(a); if (f > -.25) p[0] *= 1 - .075 * Math.min(1, (f + .25) / .3); if (f > .05) { const up = Math.min(1, (f - .05) / .3); p[1] = Math.max(p[1], hy(.06 + up * .115)); p[2] -= up * .02; } if ((kind.hair === 'shaggy' || kind.hair === 'long') && p[1] < hy(hl + .02)) p[1] += Math.sin(a * 11) * .008; } });
    if (kind.head === 'cap') {
      b.loft([[.252, .004, .005], [.25, .022, .026], [.243, .05, .06], [.226, .072, .085], [.2, .083, .098], [.172, .0855, .1015], [.148, .0855, .102], [.146, .081, .097]].map(([y, a, c]) => ({ c: [0, hy(y), .006], r: [a * HS, c * HS], w: w1(h), e: 2.15 })), { reg: 'cap', seg: 28 });
      b.blob([0, hy(.255), .006], [.009, .006, .009], h, 'brim', { seg: 8, n: 4 });
      visor(b, h, hy(.151), .1, .082, .092);
    } else if (kind.head === 'helmet') {
      b.loft([[.268, .004, .005], [.265, .03, .034], [.254, .06, .07], [.232, .083, .096], [.2, .095, .11], [.165, .098, .1155], [.13, .099, .1155], [.105, .097, .112], [.1, .09, .104]].map(([y, a, c]) => ({ c: [0, hy(y), -.004], r: [a * HS, c * HS], w: w1(h), e: 2.2 })), { reg: 'helmet', seg: 28, warp: (p, a) => { const f = Math.cos(a); if (f > .25) p[1] = Math.max(p[1], hy(.1 + Math.min(1, (f - .25) / .25) * .055)); } });
      for (const s of [1, -1]) b.loft([{ c: [s * .104, hy(.13), .012], r: [.009, .05], w: w1(h) }, { c: [s * .104, hy(.09), .014], r: [.011, .047], w: w1(h) }, { c: [s * .1, hy(.055), .018], r: [.01, .036], w: w1(h) }, { c: [s * .097, hy(.04), .02], r: [.004, .012], w: w1(h) }], { reg: 'brim', seg: 10 });
      visor(b, h, hy(.158), .11, .084, .062);
    } else {
      b.loft([[.262, .004, .005], [.258, .03, .034], [.245, .06, .07], [.225, .083, .096], [.19, .096, .11], [.14, .1, .112], [.08, .1, .108], [.03, .094, .1], [.02, .085, .09]].map(([y, a, c]) => ({ c: [0, hy(y), -.008], r: [a * HS, c * HS], w: w1(h), e: 2.2 })), { reg: 'helmet', seg: 28, warp: (p, a) => { const f = Math.cos(a); if (f > .3) p[1] = Math.max(p[1], hy(.17)); } });
      for (const y of [.012, .05, .088, .16]) b.loft(Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - .5) * 2.3; return { c: [Math.sin(a) * .108, hy(y), Math.cos(a) * .128 + .012], r: [.0045, .0045], w: w1(h) }; }), { axis: 'x', reg: 'metal', seg: 5 });
      for (const x of [-.052, 0, .052]) b.loft([{ c: [x, hy(.175), .128], r: [.0045, .0045], w: w1(h) }, { c: [x, hy(.08), .142], r: [.0045, .0045], w: w1(h) }, { c: [x, hy(-.005), .118], r: [.0045, .0045], w: w1(h) }], { reg: 'metal', seg: 5 });
      b.loft([{ c: [0, 1.47, .05], r: [.13, .08], w: w1(2), e: 2.4 }, { c: [0, 1.4, .055], r: [.182, .108], w: w1(2), e: 2.6 }, { c: [0, 1.28, .06], r: [.178, .108], w: w1(2), e: 2.6 }, { c: [0, 1.14, .058], r: [.16, .1], w: w2(2, 1, .7), e: 2.5 }, { c: [0, 1.02, .056], r: [.13, .088], w: w2(1, 0, .6), e: 2.4 }, { c: [0, .97, .05], r: [.06, .06], w: w1(0) }], { reg: 'pad', seg: 18 });
      for (const s of [1, -1]) { const C = s > 0 ? 12 : 15; b.blob([s * .098, .5, .05], [.062, .062, .052], C, 'pad', { seg: 10 }); b.loft([{ c: [s * .098, .45, .036], r: [.058, .06], w: w1(C) }, { c: [s * .098, .3, .03], r: [.056, .056], w: w1(C) }, { c: [s * .098, .14, .03], r: [.046, .046], w: w1(C) }, { c: [s * .098, .1, .055], r: [.04, .03], w: w1(C) }], { reg: 'pad', seg: 10 }); }
    }
    if (kind.glasses) { const z = .108, y = hy(.121); for (const s of [1, -1]) { b.loft(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2; return { c: [s * .036 + Math.cos(a) * .024, y + Math.sin(a) * .018, z - Math.abs(Math.cos(a)) * .002], r: [.0028, .0028], w: w1(h) }; }), { axis: 'z', reg: 'dark', seg: 5 }); b.loft([{ c: [s * .06, y, z - .002], r: [.003, .003], w: w1(h) }, { c: [s * .09, y + .002, .02], r: [.003, .003], w: w1(h) }], { axis: 'z', reg: 'dark', seg: 5 }); } b.loft([{ c: [-.012, y + .003, z + .004], r: [.0028, .0028], w: w1(h) }, { c: [.012, y + .003, z + .004], r: [.0028, .0028], w: w1(h) }], { axis: 'x', reg: 'dark', seg: 5 }); }
    return cache[key] = b.done();
  }
  /* 모자챙: 앞으로 휘어 내려오는 얇은 판 */
  function visor(b, h, y, z0, half, len) {
    const r = [], K = 6;
    for (let i = 0; i <= K; i++) { const t = i / K, z = z0 - .05 + (len + .05) * t, w = half * Math.sqrt(Math.max(.02, 1 - Math.pow(Math.max(0, (t - .35) / .65), 2.4))); r.push({ c: [0, y - t * .012, z], r: [w, .004], w: [[h, 1]], e: 2 }); }
    b.loft(r, { axis: 'z', reg: 'brim', seg: 16, warp: p => { p[1] -= Math.pow(Math.abs(p[0]) / half, 2) * .024; } });
  }

  /* ── 텍스처 ── u: {main, trim, base, skin, hairColor, pattern, number, name, mark, eyes, extra} */
  function paint(u, size) {
    const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'), S = size, mix = OP.util.mix;
    const box = k => { const r = REG[k]; return [r[0] * S, r[1] * S, r[2] * S, r[3] * S]; };
    const clip = (k, fn) => { const [x, y, w, h] = box(k); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
    const fill = (k, c) => clip(k, (w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); });
    const soft = (x, y, x2, y2, w, a, dark = true) => { g.strokeStyle = dark ? `rgba(24,28,52,${a})` : `rgba(255,255,255,${a})`; g.lineCap = 'round'; for (let i = 3; i > 0; i--) { g.lineWidth = w * i / 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + w, (y + y2) / 2 - w, x2, y2); g.stroke(); } };
    const font = (px, f = '"Black Han Sans","Noto Sans CJK KR",sans-serif') => `${Math.round(px)}px ${f}`;
    const flat = { skin: u.skin, sock: u.main, shoe: u.trim, sole: '#e9ebef', belt: u.trim, under: u.trim, leather: '#a8622d', leather2: '#6d3a18', hair: u.hairColor || '#1d1a1c', brim: u.trim, metal: '#b9bec8', dark: '#1c1e24', pad: u.main, white: '#ffffff', lace: '#d8b483', palm: '#c98a4f' };
    for (const k in flat) fill(k, flat[k]);
    clip('under', (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, mix(u.trim, '#ffffff', .06)); q.addColorStop(1, u.trim); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    clip('hair', (w, h) => { const c = flat.hair, q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, mix(c, '#ffffff', .1)); q.addColorStop(.45, mix(c, '#ffffff', .2)); q.addColorStop(1, mix(c, '#ffffff', .05)); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 2) { g.fillStyle = i % 4 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.07)'; g.fillRect(i, 0, 1, h); } });
    /* 상의 */
    clip('torso', (w, h) => {
      g.fillStyle = u.base; g.fillRect(0, 0, w, h);
      if (u.pattern === 'pin') { g.fillStyle = u.main; g.globalAlpha = .75; for (let i = 0; i < 46; i++) g.fillRect(i * w / 46, 0, Math.max(1, w * .0028), h); g.globalAlpha = 1; }
      const side = x => { const q = g.createLinearGradient(x - w * .1, 0, x + w * .1, 0); q.addColorStop(0, 'rgba(24,28,52,0)'); q.addColorStop(.5, 'rgba(24,28,52,.2)'); q.addColorStop(1, 'rgba(24,28,52,0)'); g.fillStyle = q; g.fillRect(x - w * .1, h * .3, w * .2, h); }; side(w * .25); side(w * .75);
      for (const [a, b, c, d] of [[.3, .5, .42, .62], [.7, .52, .58, .63], [.28, .72, .4, .78], [.72, .74, .6, .8], [.08, .55, .17, .68], [.92, .56, .83, .69], [.12, .8, .2, .74], [.88, .82, .8, .75], [.44, .9, .47, .82], [.56, .9, .53, .82], [.03, .92, .06, .82]]) soft(a * w, b * h, c * w, d * h, w * .009, .05);
      const hem = g.createLinearGradient(0, h * .82, 0, h); hem.addColorStop(0, 'rgba(24,28,52,0)'); hem.addColorStop(1, 'rgba(24,28,52,.28)'); g.fillStyle = hem; g.fillRect(0, h * .82, w, h * .2);
      g.fillStyle = u.main; g.fillRect(w * .492, 0, w * .016, h); g.fillStyle = mix(u.base, u.main, .12); g.fillRect(w * .4955, 0, w * .009, h);
      g.fillStyle = mix(u.base, '#20243a', .35); for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w * .5, h * (.28 + i * .125), w * .0045, 0, 7); g.fill(); }
      g.strokeStyle = u.main; g.lineWidth = h * .035; g.beginPath(); g.moveTo(0, h * .1); g.lineTo(w * .4, h * .1); g.lineTo(w * .5, h * .27); g.lineTo(w * .6, h * .1); g.lineTo(w, h * .1); g.stroke();
      g.fillStyle = u.skin; g.beginPath(); g.moveTo(w * .42, 0); g.lineTo(w * .42, h * .09); g.lineTo(w * .5, h * .23); g.lineTo(w * .58, h * .09); g.lineTo(w * .58, 0); g.fill();
      const out = (t, x, y, px, c, o) => { g.font = font(px); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * .13; g.strokeStyle = o; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
      const nc = u.main === u.base ? u.trim : u.main, oc = OP.util.lum(u.base) > .55 ? (u.trim === nc ? '#ffffff' : u.trim) : '#ffffff';
      if (u.word) { const n = u.word; g.save(); g.translate(w * .5, h * .4); for (let i = 0; i < n.length; i++) { const k = i - (n.length - 1) / 2, a = Math.abs(k) < .3 ? 0 : k; out(n[i], (a + Math.sign(k) * .1) * w * .06, k * k * h * .008, w * .062, nc, oc); } g.restore(); }
      if (u.number != null) { out(String(u.number), w * .59, h * .66, w * .062, nc, oc); for (const x of [0, w]) { out(String(u.number), x, h * .56, w * .2, nc, oc); if (u.name) { g.font = font(w * .05, '"IBM Plex Sans KR","Noto Sans CJK KR",sans-serif'); g.fillStyle = OP.util.lum(u.base) > .55 ? '#1c2233' : '#ffffff'; g.fillText(u.name, x, h * .29); } } }
    });
    clip('sleeve', (w, h) => { const c = u.pattern === 'raglan' ? u.main : u.base; g.fillStyle = c; g.fillRect(0, 0, w, h); if (u.pattern === 'pin') { g.fillStyle = u.main; g.globalAlpha = .75; for (let i = 0; i < 14; i++) g.fillRect(i * w / 14, 0, Math.max(1, w * .012), h); g.globalAlpha = 1; } g.fillStyle = u.trim; g.fillRect(0, h * .8, w, h * .2); g.fillStyle = u.pattern === 'raglan' ? u.base : u.main; g.fillRect(0, h * .85, w, h * .08); soft(w * .3, h * .1, w * .4, h * .6, w * .04, .05); soft(w * .75, h * .2, w * .6, h * .7, w * .04, .05); });
    clip('pants', (w, h) => {
      const c = u.pants || u.base; g.fillStyle = c; g.fillRect(0, 0, w, h);
      if (u.pattern === 'pin') { g.fillStyle = u.main; g.globalAlpha = .75; for (let i = 0; i < 20; i++) g.fillRect(i * w / 20, 0, Math.max(1, w * .007), h); g.globalAlpha = 1; } else for (const x of [.25, .75]) { g.fillStyle = u.main; g.fillRect(w * (x - .025), 0, w * .05, h); }
      for (const [a, b, d, e] of [[.45, .3, .6, .36], [.5, .66, .64, .7], [.36, .7, .5, .74], [.4, .78, .62, .82], [.05, .7, .16, .74], [.9, .68, .8, .73], [.4, .24, .3, .33], [.55, .5, .52, .62], [.1, .3, .16, .4]]) soft(a * w, b * h, d * w, e * h, w * .02, .055);
      const q = g.createLinearGradient(0, h * .88, 0, h); q.addColorStop(0, 'rgba(24,28,52,0)'); q.addColorStop(1, 'rgba(24,28,52,.35)'); g.fillStyle = q; g.fillRect(0, h * .88, w, h * .12);
    });
    clip('cap', (w, h) => { g.fillStyle = u.main; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = Math.max(1, w * .006); for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(w * (i + .5) / 6 + w / 12, 0); g.lineTo(w * (i + .5) / 6 + w / 12, h); g.stroke(); } g.font = font(w * .15); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = w * .02; g.lineJoin = 'round'; g.strokeStyle = u.trim === u.main ? '#fff' : u.trim; g.strokeText(u.mark || '', w * .5, h * .66); g.fillStyle = OP.util.lum(u.main) > .62 ? '#1c2233' : '#fff'; g.fillText(u.mark || '', w * .5, h * .66); });
    clip('helmet', (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, mix(u.main, '#ffffff', .22)); q.addColorStop(.5, u.main); g.fillStyle = q; g.fillRect(0, 0, w, h); g.font = font(w * .14); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = OP.util.lum(u.main) > .62 ? '#1c2233' : '#fff'; g.fillText(u.mark || '', w * .5, h * .52); });
    /* 얼굴 */
    clip('head', (w, h) => {
      const sk = u.skin, Y = y => (.238 - y) / .255 * h, X = a => w * (.5 + a / (Math.PI * 2)), sh = mix(sk, '#7a2f1c', .4), hc = u.hairColor || '#1d1a1c';
      g.fillStyle = sk; g.fillRect(0, 0, w, h);
      const glow = (a, y, r, c, al) => { const q = g.createRadialGradient(X(a), Y(y), 0, X(a), Y(y), r * w); q.addColorStop(0, c); q.addColorStop(1, c.slice(0, 7) + '00'); g.globalAlpha = al; g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalAlpha = 1; };
      for (const s of [-1, 1]) { glow(s * .62, .078, .06, '#e0604a', .2); glow(s * .36, .124, .045, sh, .42); glow(s * .95, .03, .1, sh, .35); }
      glow(0, .03, .03, sh, .18); glow(0, -.028, .1, sh, .55); glow(0, .075, .022, sh, .25);
      const M = mix(hc, '#14100f', .35);
      for (const s of [-1, 1]) {
        g.save(); g.translate(X(s * .365), Y(.121)); g.scale(s * w * .0315, w * .0315);
        if (u.eyes === 'smile') { g.strokeStyle = '#1c1412'; g.lineWidth = .3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-1, .25); g.quadraticCurveTo(0, -.75, 1.05, .15); g.stroke(); }
        else {
          const f = u.eyes === 'fierce', eye = () => { g.beginPath(); g.moveTo(-1, f ? .22 : .12); g.quadraticCurveTo(-.2, f ? -.62 : -.85, .75, f ? -.45 : -.35); g.lineTo(1.1, f ? -.3 : 0); g.quadraticCurveTo(.35, f ? .55 : .72, -1, f ? .22 : .12); };
          g.save(); eye(); g.fillStyle = '#f7f4f0'; g.fill(); g.clip(); g.fillStyle = '#33201a'; g.beginPath(); g.arc(.05, -.08, .56, 0, 7); g.fill(); g.fillStyle = '#0d0808'; g.beginPath(); g.arc(.05, -.08, .28, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(.05 + s * .18, -.28, .13, 0, 7); g.fill(); g.fillStyle = 'rgba(40,20,20,.3)'; g.fillRect(-2, -1, 4, .52); g.restore();
          g.strokeStyle = '#1c1412'; g.lineWidth = .2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-1, f ? .22 : .12); g.quadraticCurveTo(-.2, f ? -.62 : -.85, .75, f ? -.45 : -.35); g.lineTo(1.18, f ? -.38 : -.04); g.stroke();
        }
        g.fillStyle = M; g.beginPath(); if (u.eyes === 'fierce') { g.moveTo(-1.1, -.75); g.lineTo(-.9, -1.25); g.quadraticCurveTo(.4, -1.95, 1.45, -1.5); g.quadraticCurveTo(.4, -1.5, -1.1, -.75); } else { g.moveTo(-1.1, -1.05); g.lineTo(-1, -1.5); g.quadraticCurveTo(.2, -2, 1.4, -1.25); g.quadraticCurveTo(.2, -1.6, -1.1, -1.05); } g.fill(); g.restore();
        g.fillStyle = mix(sk, '#3a120a', .55); g.beginPath(); g.ellipse(X(s * .07), Y(.0705), w * .0055, h * .006, 0, 0, 7); g.fill();
        if (u.extra === 'eyeblack') { g.fillStyle = '#17120f'; g.beginPath(); g.ellipse(X(s * .39), Y(.094), w * .026, h * .013, s * .1, 0, 7); g.fill(); }
      }
      g.fillStyle = mix(sk, '#b03a34', .5); g.beginPath(); g.moveTo(X(-.24), Y(.047)); g.quadraticCurveTo(X(-.06), Y(.058), X(0), Y(.0535)); g.quadraticCurveTo(X(.06), Y(.058), X(.24), Y(.047)); g.quadraticCurveTo(X(0), Y(.026), X(-.24), Y(.047)); g.fill();
      g.strokeStyle = mix(sk, '#3a0f0c', .7); g.lineWidth = h * .008; g.lineCap = 'round'; g.beginPath(); const up = u.eyes === 'smile' ? .011 : u.eyes === 'fierce' ? -.002 : .003; g.moveTo(X(-.26), Y(.046 + up)); g.quadraticCurveTo(X(0), Y(.046 - up), X(.26), Y(.046 + up)); g.stroke();
      if (u.extra === 'tape') { g.fillStyle = '#f3efe7'; g.fillRect(X(-.17), Y(.112), X(.17) - X(-.17), h * .045); }
      g.fillStyle = hc; for (const s of [0, w]) g.fillRect(s - w * .27, 0, w * .54, Y(.075)); g.fillRect(0, 0, w, Y(.185));
    });
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }

  const rimPatch = s => { s.fragmentShader = s.fragmentShader.replace('#include <tonemapping_fragment>', 'float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.2); gl_FragColor.rgb += rim * vec3(.34,.42,.55) * clamp(normal.y * .6 + .55, 0.0, 1.0);\n#include <tonemapping_fragment>'); };
  function material(map, high) {
    if (!high) return new T.MeshLambertMaterial({ map, skinning: true });
    const m = new T.MeshStandardMaterial({ map, skinning: true, roughness: .78, metalness: 0 }); m.onBeforeCompile = rimPatch; return m;
  }

  let blobGeo, blobMat, batGeo, batMat, ballGeo, ballMat;
  function bat() {
    if (!batGeo) {
      batGeo = new T.LatheGeometry([[0, -.03], [.024, -.03], [.024, -.015], [.0135, 0], [.0125, .2], [.0155, .38], [.026, .55], [.033, .68], [.0335, .78], [.029, .82], [0, .826]].map(p => new T.Vector2(p[0], p[1])), 14);
      const c = document.createElement('canvas'); c.width = 32; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#c98d4b'; g.fillRect(0, 0, 32, 128); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(110,60,20,${Math.random() * .2})`; g.fillRect(Math.random() * 32, 0, 1, 128); } g.fillStyle = '#23262e'; g.fillRect(0, 74, 32, 54); g.fillStyle = '#b52a24'; g.fillRect(0, 26, 32, 7);
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; batMat = new T.MeshPhongMaterial({ map: t, shininess: 60, specular: 0x333333 });
    }
    const m = new T.Mesh(batGeo, batMat); m.castShadow = true; return m;
  }
  function ball() {
    if (!ballGeo) {
      ballGeo = new T.SphereGeometry(.037, 18, 14); const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#c8261e'; g.lineWidth = 3;
      for (const o of [0, 1]) { g.beginPath(); for (let x = 0; x <= 128; x += 2) { const y = 32 + (o ? 1 : -1) * (9 + 13 * Math.cos(x / 128 * Math.PI * 4)) * .9; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; ballMat = new T.MeshLambertMaterial({ map: t, emissive: 0x5a5a55 });
    }
    const m = new T.Mesh(ballGeo, ballMat); m.castShadow = true; return m;
  }

  /* ── 선수 한 명 ── opt: {uniform, head, glove, hair, glasses, height, mirror(왼손), high, tex} */
  function create(o) {
    const group = new T.Group(), bones = REST.map(() => new T.Bone());
    PARENT.forEach((p, i) => { const r = REST[i], q = p < 0 ? [0, 0, 0] : REST[p]; bones[i].position.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]); if (p >= 0) bones[p].add(bones[i]); });
    const mesh = new T.SkinnedMesh(geometry({ head: o.head || 'cap', glove: o.glove ? (o.mirror ? 'R' : 'L') : '', hair: o.hair, glasses: o.glasses }), material(paint(o.uniform, o.tex || 512), o.high));
    mesh.add(bones[0]); group.add(mesh); mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones)); mesh.castShadow = true; mesh.receiveShadow = !!o.high; mesh.frustumCulled = false;
    const k = (o.height || 180) / 182; group.scale.setScalar(k);
    const P = { group, mesh, bones, k, mirror: !!o.mirror, bat: null, wq: REST.map(() => new T.Quaternion()), wp: REST.map(() => V(0, 0, 0)), uniform: o.uniform, state: {} };
    if (!blobGeo) { blobGeo = new T.CircleGeometry(.52, 20); blobGeo.rotateX(-Math.PI / 2); const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, 'rgba(20,12,8,.6)'); q.addColorStop(1, 'rgba(20,12,8,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); blobMat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }); }
    P.blob = new T.Mesh(blobGeo, blobMat); P.blob.position.y = .075; group.add(P.blob);     // 그림자를 끈 기기용
    if (o.bat) { P.bat = bat(); group.add(P.bat); }
    P.dispose = () => { mesh.material.map.dispose(); mesh.material.dispose(); mesh.skeleton.dispose && mesh.skeleton.dispose(); if (group.parent) group.parent.remove(group); };
    /* 훈련 동작에 맞춰 글러브를 끼고 벗는다 */
    P.wear = on => { const g = geometry({ head: o.head || 'cap', glove: on ? (P.mirror ? 'R' : 'L') : '', hair: o.hair, glasses: o.glasses }); if (mesh.geometry !== g) mesh.geometry = g; };
    P.repaint = u => { P.uniform = u; mesh.material.map.dispose(); mesh.material.map = paint(u, o.tex || 512); };
    P.hand = (side, out) => { const i = side === 'L' ? B.Lh : B.Rh; return group.localToWorld(out.copy(V(side === 'L' ? .1 : -.1, -.035, 0)).applyQuaternion(P.wq[i]).add(P.wp[i])); };
    return P;
  }

  /* ── 자세 풀기 ── */
  const e = new T.Euler(0, 0, 0, 'YXZ'), q1 = new T.Quaternion(), qi = new T.Quaternion(), m4 = new T.Matrix4(), a1 = V(), a2 = V(), a3 = V(), dir = V(), pole = V(), mid = V(), tgt = V();
  const eul = (q, y, x, z) => q.setFromEuler(e.set(x * D, y * D, z * D));
  function aim(q, d, pl, restX, restY) {   // restX: 뼈의 원래 방향, restY: 굽는 쪽의 원래 방향
    a1.copy(d).normalize(); a2.copy(pl).addScaledVector(a1, -pl.dot(a1)); if (a2.lengthSq() < 1e-6) a2.set(0, 0, 1).addScaledVector(a1, -a1.z); a2.normalize(); a3.crossVectors(a1, a2); m4.makeBasis(a1, a2, a3); q.setFromRotationMatrix(m4);
    const c = V().crossVectors(restX, restY); m4.makeBasis(restX, restY, c); return q.multiply(qi.setFromRotationMatrix(m4).conjugate());
  }
  const rx = { L: V(1, 0, 0), R: V(-1, 0, 0), D: V(0, -1, 0) }, ryArm = V(0, 0, -1), ryLeg = V(0, 0, 1);
  function limb(P, i, target, pl, len, rest, restPole) {
    const s = P.wp[i]; dir.copy(target).sub(s); let d = dir.length(); const [a, b] = len; d = Math.min(Math.max(d, .06), a + b - .004); dir.normalize();
    const c = (a * a + d * d - b * b) / (2 * d), h = Math.sqrt(Math.max(0, a * a - c * c));
    pole.copy(pl).addScaledVector(dir, -pl.dot(dir)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1); pole.normalize();
    mid.copy(s).addScaledVector(dir, c).addScaledVector(pole, h); tgt.copy(s).addScaledVector(dir, d);
    const u = V().copy(mid).sub(s), f = V().copy(tgt).sub(mid), pk = V().copy(pole);
    aim(P.wq[i], u, pk, rest, restPole); aim(P.wq[i + 1], f, pk, rest, restPole); P.wp[i + 1].copy(mid); P.wp[i + 2].copy(tgt);
  }
  /* 자세 K: p 골반 위치, y 골반[회전,숙임,기울임], c 가슴[..], h 머리[회전,끄덕임], l·r 손, L·R 발([x,y,z,발끝 회전,뒤꿈치 들기]), le·re 팔꿈치 방향, g·d 방망이 손잡이와 방향 */
  function apply(P, K) {
    P.blob.visible = !OP.world.shadows; P.blob.position.x = K.p[0]; P.blob.position.z = K.p[2];
    const m = P.mirror ? -1 : 1, W = P.wq, S = P.wp, vec = (o, a) => o.set(a[0] * m, a[1], a[2]);
    let l = K.l, r = K.r, le = K.le || [.5, -1, -.45], re = K.re || [-.5, -1, -.45], gd = null;
    if (K.g) { gd = V(K.d[0], K.d[1], K.d[2]).normalize(); l = K.g; r = [K.g[0] + gd.x * .085, K.g[1] + gd.y * .085, K.g[2] + gd.z * .085]; }
    S[0].copy(vec(a1, K.p)); eul(W[0], K.y[0] * m, K.y[1], K.y[2] * m); eul(W[2], K.c[0] * m, K.c[1], K.c[2] * m); W[1].copy(W[0]).slerp(W[2], .5); eul(W[4], K.h[0] * m, K.h[1], 0); W[3].copy(W[2]).slerp(W[4], .5);
    const off = (i, p) => { S[i].set(REST[i][0] - REST[p][0], REST[i][1] - REST[p][1], REST[i][2] - REST[p][2]).applyQuaternion(W[p]).add(S[p]); };
    off(1, 0); off(2, 1); off(3, 2); off(4, 3); off(5, 2); off(8, 2); off(11, 0); off(14, 0);
    const A = P.mirror ? [r, re, l, le] : [l, le, r, re], G = P.mirror ? [K.R, K.L] : [K.L, K.R], t = V(), pl = V();
    const wrist = (i, h) => { t.set(h[0] * m, h[1], h[2]); if (gd) { a1.set(gd.x * m, gd.y, gd.z); const back = V().copy(S[i]).sub(t).normalize().multiplyScalar(.075); t.add(back); } return t; };
    limb(P, 5, wrist(5, A[0]), vec(pl, A[1]), ARM, rx.L, ryArm); limb(P, 8, wrist(8, A[2]), vec(pl, A[3]), ARM, rx.R, ryArm);
    for (const i of [5, 8]) {   // 손목
      const h = i + 2, s = i === 5 ? 1 : -1;
      if (gd) { a1.set(gd.x * m, gd.y, gd.z); const hp = (i === 5) === !P.mirror ? K.g : r, out = V(hp[0] * m, hp[1], hp[2]).sub(S[h]).normalize(); out.addScaledVector(a1, -out.dot(a1)).normalize(); aim(W[h], out, V().copy(a1).multiplyScalar(1), s > 0 ? rx.L : rx.R, ryLeg); }
      else { W[h].copy(W[i + 1]); const gv = K.gl && ((s > 0) !== P.mirror); if (gv) { a1.set(K.gl[0] * m, K.gl[1], K.gl[2]); aim(W[h], a1.normalize(), V((K.gp || [0, 0, 1])[0] * m, (K.gp || [0, 0, 1])[1], (K.gp || [0, 0, 1])[2]), s > 0 ? rx.L : rx.R, V(0, -1, 0)); } }
    }
    [[11, G[0], 1], [14, G[1], -1]].forEach(([i, f]) => { const yaw = (f[3] || 0) * D * m, lift = f[4] || 0; t.set(f[0] * m, f[1] + .085, f[2]); const kn = f[5]; if (kn) pl.set(kn[0] * m, kn[1], kn[2]); else pl.set(Math.sin(yaw), .12, Math.cos(yaw)); limb(P, i, t, pl, LEG, rx.D, ryLeg); eul(W[i + 2], (f[3] || 0) * m, lift, 0); });
    P.bones[0].position.copy(S[0]); P.bones[0].quaternion.copy(W[0]);
    for (let i = 1; i < 17; i++) P.bones[i].quaternion.copy(q1.copy(W[PARENT[i]]).conjugate()).multiply(W[i]);
    if (P.bat && gd) { P.bat.position.set(K.g[0] * m - gd.x * m * .05, K.g[1] - gd.y * .05, K.g[2] - gd.z * .05); a1.set(gd.x * m, gd.y, gd.z); P.bat.quaternion.setFromUnitVectors(V(0, 1, 0), a1); }
  }

  /* 자세 사이 보간. 키가 없는 항목은 이전 값을 따른다. */
  const lerpA = (a, b, t) => a && b ? a.map((v, i) => v + ((b[i] == null ? v : b[i]) - v) * t) : (a || b);
  function blend(A, C, t) { const o = {}; for (const k of new Set([...Object.keys(A), ...Object.keys(C)])) { if (k === 't' || k === 'lin') continue; if ((k === 'L' || k === 'R')) { const a = A[k], b = C[k]; o[k] = [0, 1, 2, 3, 4].map(i => (a[i] || 0) + ((b[i] || 0) - (a[i] || 0)) * t); const f = [Math.sin(a[3] * D || 0), .12, Math.cos(a[3] * D || 0)], h = [Math.sin(b[3] * D || 0), .12, Math.cos(b[3] * D || 0)]; o[k][5] = lerpA(a[5] || f, b[5] || h, t); } else o[k] = lerpA(A[k], C[k], t); } return o; }
  function sample(keys, t) {
    if (t <= keys[0].t) return keys[0]; const n = keys.length; if (t >= keys[n - 1].t) return keys[n - 1];
    let i = 1; while (keys[i].t < t) i++; const A = keys[i - 1], C = keys[i]; let u = (t - A.t) / (C.t - A.t); if (!C.lin) u = u * u * (3 - 2 * u); return blend(A, C, u);
  }

  /* ── 동작 자료 ── (오른손 기준) */
  const PITCH = [
    { t: 0, p: [0, .93, 0], y: [-88, 0, 0], c: [-88, 4, 0], h: [-8, 4], l: [-.3, 1.2, .05], r: [-.27, 1.2, -.02], le: [.1, -1, .8], re: [.1, -1, -.8], L: [0, 0, .17, -80, 0], R: [0, 0, -.15, -90, 0], gl: [-.3, .9, 0], gp: [.5, .1, -.6] },
    { t: .42, p: [.02, .95, -.06], y: [-104, -4, 0], c: [-100, 0, -5], h: [-6, 4], l: [-.3, 1.27, .0], r: [-.26, 1.27, -.07], le: [.1, -1, .8], re: [.1, -1, -.8], L: [-.24, .52, .1, -95, 18, [-1, .9, .15]], R: [0, 0, -.15, -90, 0], gl: [-.3, .9, 0], gp: [.5, .1, -.6] },
    { t: .7, p: [.01, .84, .3], y: [-88, 0, 6], c: [-98, 2, 10], h: [-4, 2], l: [-.05, 1.36, .75], r: [-.12, 1.0, -.22], le: [.3, -.6, .1], re: [-.2, .3, -1], L: [-.1, .16, .85, -60, -10], R: [0, 0, -.13, -85, 0], gl: [0, .1, 1], gp: [-1, 0, 0] },
    { t: .86, p: [.0, .76, .62], y: [-48, 2, 4], c: [-78, -4, 8], h: [0, 0], l: [.02, 1.3, 1.12], r: [-.26, 1.52, .04], le: [.6, -.5, 0], re: [-.6, -.2, -1], L: [.02, 0, 1.28, -8, 0], R: [0, .04, -.05, -60, 30], gl: [.2, .4, 1], gp: [-.8, -.4, 0] },
    { t: .94, p: [.0, .75, .78], y: [-8, 6, 2], c: [-22, -8, 6], h: [2, 4], l: [.24, 1.12, 1.05], r: [-.52, 1.55, .5], le: [1, -.4, -.4], re: [-1, .1, .2], L: [.03, 0, 1.28, -2, 0], R: [0, .08, .02, -30, 45], gl: [.1, .8, .6], gp: [-.6, -.2, -.3] },
    { t: 1, p: [.0, .76, .86], y: [4, 12, 0], c: [12, 24, 10], h: [4, 6], l: [.28, 1.0, .98], r: [-.4, 1.66, 1.18], le: [1, -.5, -.6], re: [-1, .3, .3], L: [.03, 0, 1.28, 0, 0], R: [-.02, .13, .1, -10, 60], gl: [0, .9, .5], gp: [-.6, -.2, -.5], lin: 1 },
    { t: 1.14, p: [.02, .79, .97], y: [24, 24, 0], c: [46, 52, 0], h: [10, 14], l: [.36, .98, .88], r: [.24, .72, 1.42], le: [1, .2, -.8], re: [-1, .4, .4], L: [.03, 0, 1.28, 0, 0], R: [-.12, .46, .42, 5, 80], gl: [.2, .9, .3], gp: [-.6, -.2, -.5] },
    { t: 1.45, p: [-.04, .82, 1.14], y: [8, 14, 0], c: [12, 32, 0], h: [0, 0], l: [.2, .95, 1.5], r: [-.18, .9, 1.52], L: [.06, 0, 1.28, 6, 0], R: [-.3, 0, 1.24, -10, 0], gl: [-.1, .7, .7], gp: [0, .2, 1] },
    { t: 1.9, p: [0, .87, 1.2], y: [0, 8, 0], c: [0, 20, 0], h: [0, 0], l: [.2, 1.02, 1.5], r: [-.22, .95, 1.5], L: [.2, 0, 1.24, 8, 0], R: [-.24, 0, 1.24, -8, 0], gl: [-.2, .8, .6], gp: [0, .2, 1] }
  ];
  const SWING = [
    { t: 0, p: [.02, .85, -.04], y: [-90, 4, 0], c: [-94, 16, 0], h: [-14, 6], g: [-.1, 1.36, -.34], d: [.22, .9, -.3], le: [-.6, -1, .5], re: [.2, -.7, -1], L: [.02, 0, .3, -72, 0], R: [0, 0, -.32, -90, 0] },
    { t: .3, p: [.02, .85, -.1], y: [-98, 4, 0], c: [-106, 15, 0], h: [-12, 6], g: [-.06, 1.39, -.45], d: [.2, .92, -.22], le: [-.6, -1, .4], re: [.3, -.6, -1], L: [0, .13, .28, -80, 10], R: [0, 0, -.32, -90, 0] },
    { t: .5, p: [.02, .83, .02], y: [-88, 4, 0], c: [-108, 15, 0], h: [-12, 8], g: [-.05, 1.36, -.44], d: [.15, .86, -.42], le: [-.6, -.9, .4], re: [.2, -.7, -1], L: [0, 0, .46, -52, 0], R: [0, 0, -.32, -88, 0] },
    { t: .72, p: [0, .81, .08], y: [-46, 6, 0], c: [-76, 20, 6], h: [-22, 16], g: [-.2, 1.14, -.1], d: [-.05, .3, -.95], le: [-.5, -.6, .8], re: [.1, -1, -.6], L: [0, 0, .46, -45, 0], R: [0, .02, -.3, -62, 22], lin: 1 },
    { t: 1, p: [-.02, .81, .12], y: [-8, 4, 0], c: [-22, 12, 8], h: [-42, 26], g: [-.4, .98, .28], d: [-.95, -.12, .2], le: [.6, -.5, .8], re: [-.2, -1, -.4], L: [0, 0, .46, -40, 0], R: [0, .06, -.26, -30, 42], lin: 1 },
    { t: 1.2, p: [-.01, .82, .14], y: [14, 0, 0], c: [20, 4, 8], h: [-30, 14], g: [-.18, 1.14, .54], d: [.28, .16, .95], le: [1, -.2, .2], re: [-.6, -.8, .2], L: [0, 0, .46, -36, 0], R: [0, .08, -.22, -14, 52] },
    { t: 1.5, p: [0, .84, .14], y: [24, -4, 0], c: [52, -6, 4], h: [-8, 0], g: [.3, 1.42, .26], d: [.62, .42, -.66], le: [1, -.2, -.6], re: [-.2, -.6, 1], L: [0, 0, .46, -30, 0], R: [0, .09, -.2, -6, 58] },
    { t: 2.2, p: [0, .86, .14], y: [18, -2, 0], c: [44, -4, 2], h: [0, -6], g: [.3, 1.36, .24], d: [.62, .3, -.72], le: [1, -.3, -.6], re: [-.2, -.6, 1], L: [0, 0, .46, -30, 0], R: [0, .06, -.2, -10, 40] }
  ];
  const BUNT = { p: [0, .72, 0], y: [-50, 10, 0], c: [-34, 24, 0], h: [-6, 6], g: [-.02, 1.02, .4], d: [-.97, .22, .1], le: [1, -.6, 0], re: [-.6, -1, 0], L: [.05, 0, .3, -50, 0], R: [0, 0, -.32, -60, 0] };
  const SQUAT = { p: [0, .36, -.08], y: [0, 8, 0], c: [0, 24, 0], h: [0, 0], l: [.12, .75, .5], r: [-.24, .5, -.06], le: [1, -.4, 0], re: [-1, -.2, -.4], L: [.27, 0, .04, 38, 16, [.75, .1, 1]], R: [-.27, 0, .04, -38, 16, [-.75, .1, 1]], gl: [0, .9, .35], gp: [0, .3, 1] };
  const READY = { p: [0, .7, -.1], y: [0, 14, 0], c: [0, 44, 0], h: [0, -2], l: [.22, .56, .42], r: [-.2, .58, .4], le: [1, -.3, -.4], re: [-1, -.3, -.4], L: [.34, 0, 0, 16, 0], R: [-.34, 0, 0, -16, 0], gl: [0, -.3, 1], gp: [0, 1, .3] };
  const STAND = { p: [0, .955, 0], y: [0, 0, 0], c: [0, 1, 0], h: [0, 0], l: [.3, .92, .08], r: [-.3, .92, .08], le: [.7, 0, -1], re: [-.7, 0, -1], L: [.13, 0, 0, 14, 0], R: [-.13, 0, 0, -14, 0], gl: [.1, -1, .1], gp: [-1, 0, .2] };
  const HERO = {
    hitter: { p: [.03, .952, 0], y: [-10, 0, 2], c: [-16, -2, -2], h: [4, 0], g: [-.2, 1.1, .27], d: [-.28, .84, -.36], le: [.7, -1, 0], re: [-1, -.8, -.3], L: [.19, 0, .1, 22, 0], R: [-.13, 0, -.04, -24, 0] },
    pitcher: { p: [.03, .952, 0], y: [-12, 0, 2], c: [-16, -1, -2], h: [4, 0], l: [.24, 1.12, .26], r: [-.3, 1.2, .24], le: [1, -.7, -.3], re: [-.8, -1, -.2], L: [.19, 0, .1, 22, 0], R: [-.13, 0, -.04, -24, 0], gl: [-.75, .45, .2], gp: [-.2, .2, 1] }
  };
  const CATCH = { p: [0, .93, 0], y: [0, 0, 0], c: [-6, -8, 0], h: [0, -26], l: [.12, 1.86, .24], r: [-.12, 1.5, .28], le: [1, -.2, .2], re: [-1, -.5, 0], L: [.2, 0, .08, 10, 0], R: [-.2, 0, -.1, -20, 0], gl: [0, 1, .15], gp: [0, .3, 1] };
  const SCOOP = { p: [0, .56, -.14], y: [0, 20, 0], c: [0, 66, 0], h: [0, 34], l: [.08, .2, .5], r: [-.12, .26, .46], le: [1, 0, -.2], re: [-1, 0, -.2], L: [.34, 0, .1, 14, 0], R: [-.34, 0, -.16, -20, 20], gl: [0, -.35, 1], gp: [0, .9, .5] };
  function runPose(f, s = 1, glove) {
    const a = Math.sin(f), c = Math.cos(f), foot = (q, w) => { const sn = Math.sin(q), cs = Math.cos(q); return [w, Math.max(0, cs) * .34 * s + Math.max(0, -sn) * .1 * s, sn * .46 * s, 0, cs > 0 ? 34 : sn < 0 ? 24 : -6]; };
    return { p: [0, .88 + Math.abs(c) * .04, 0], y: [a * 10, 12 * s, 0], c: [-a * 14, 18 * s, 0], h: [0, 0], l: [.27, 1.06 - a * .12, .1 - a * .32 * s], r: [-.27, 1.06 + a * .12, .1 + a * .32 * s], le: [.6, -.3, -1], re: [-.6, -.3, -1], L: foot(f, .08), R: foot(f + Math.PI, -.08), gl: glove ? [0, .2, 1] : null, gp: [-1, 0, 0] };
  }

  /* 포지션 던지기: 투구 동작의 뒷부분을 짧게 쓴다 */
  const THROW = PITCH.slice(2, 8).map(k => Object.assign({}, k, { t: k.t }));
  return { bat, create, apply, sample, blend, ball, runPose, PITCH, SWING, BUNT, SQUAT, READY, STAND, HERO, CATCH, SCOOP, THROW, B };
})();
