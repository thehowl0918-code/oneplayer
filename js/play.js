/* play.js — 타구 비행, 수비, 주루를 물리로 풀어 결과를 정한다. 화면과 무관하며 자동 진행에도 쓸 수 있다.
   좌표: x는 1루 쪽(+), z는 중견수 쪽(+). 그림은 여기서 나온 시간표를 그대로 재생한다. */
window.OP = window.OP || {};

OP.play = (() => {
  const DT = 1 / 60, RAD = Math.PI / 180, B1 = 27.43 / Math.SQRT2, HAND = 33;
  const BASES = [[0, 0], [B1, B1], [0, B1 * 2], [-B1, B1], [0, 0]];
  const FIELD = { P: [0, 17.2], C: [0, -1.5], '1B': [16.5, 25.5], '2B': [8.5, 36], SS: [-9.5, 35.5], '3B': [-17, 25], LF: [-33, 73], CF: [0, 85], RF: [33, 73] };
  const ORDER = Object.keys(FIELD), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const isIn = k => !['LF', 'CF', 'RF'].includes(k);

  /* 공기 저항과 회전에 의한 양력을 넣은 타구 궤적 */
  function flight(h) {
    const v = h.ev / 3.6, la = h.la * RAD, sp = h.spray * RAD, P = [];
    let x = 0, y = .85, z = .35, vx = v * Math.cos(la) * Math.sin(sp), vz = v * Math.cos(la) * Math.cos(sp), vy = v * Math.sin(la), land = null, wall = false, hr = false;
    const lift = h.la > 8 && h.la < 50 ? 2.6 : 0;
    for (let i = 0; i < 60 * 9; i++) {
      P.push([x, y, z]); const s = Math.hypot(vx, vy, vz), k = land == null ? .0056 * s : .002 * s;
      vx -= k * vx * DT; vz -= k * vz * DT; vy += (-9.8 + (land == null ? lift * Math.min(1, s / 38) : 0) - k * vy) * DT; x += vx * DT; y += vy * DT; z += vz * DT;
      if (y < .04) { y = .04; if (land == null) land = i; if (vy < -1.2) { vy = -vy * .42; vx *= .74; vz *= .74; } else { vy = 0; const g = Math.hypot(vx, vz), f = Math.max(0, g - 3.4 * DT) / (g || 1); vx *= f; vz *= f; } }
      const a = Math.atan2(x, z) / RAD, r = Math.hypot(x, z);
      if (Math.abs(a) <= 45 && !wall && r >= OP.engine.fence(a) - .3) { if (y > 2.6) { if (land == null) hr = true; } else { wall = true; vx *= -.3; vz *= -.3; if (land == null) land = i; } }
      if (hr && y < 5 && vy < 0 && r > 128) break; if (Math.hypot(vx, vz) < .15 && vy === 0) break;
    }
    return { P, land, hr, fair: Math.abs(h.spray) <= 45, dist: land != null ? Math.hypot(P[land][0], P[land][2]) : Math.hypot(P[P.length - 1][0], P[P.length - 1][2]), wall };
  }
  const at = (F, t) => { const i = Math.min(F.P.length - 1, Math.max(0, t / DT)), a = Math.floor(i), b = Math.min(F.P.length - 1, a + 1), u = i - a; return F.P[a].map((v, k) => v + (F.P[b][k] - v) * u); };

  /* bases: [1루, 2루, 3루] 주자 유무, 반환 moves: {from, to, out, t} (0 타자, 4 홈) */
  function resolve(h, { bat, side = 1, bases = [0, 0, 0], outs = 0, def = 45, defs = null, r = Math.random, force = null, skip = null, mine = null }) {
    const F = flight(h), run = bat.run, DF = k => defs && defs[k] ? defs[k].def : def, AR = k => defs && defs[k] ? 27.5 + defs[k].arm * .125 : HAND, t1 = 4.85 - run * .0115 - (side < 0 ? .1 : 0) + .1, leg = 3.93 - run * .0095, moves = [], throws = [], O = { F, moves, throws, outs: 0, runs: 0, fielder: null, tF: null, error: false };
    const go = (from, to, t, out) => { moves.push({ from, to, t, out: !!out }); if (out) O.outs++; else if (to === 4) O.runs++; };
    const on = i => bases[i - 1];
    if (F.hr) { O.result = 'HR'; O.type = 'fly'; for (let i = 3; i > 0; i--) if (on(i)) go(i, 4, (4 - i) * 4.6); go(0, 4, 19); O.end = 5.4; return O; }
    /* 가장 먼저 공에 닿는 수비수 */
    const bunt = h.bunt, tried = [];
    /* start번째 순간부터 훑어 처음으로 공에 닿는 수비수를 찾는다. ext는 몸을 날려 더 닿는 거리 */
    const scan = (ext, from, till) => {
      for (let i = Math.max(12, from); i < Math.min(F.P.length, till); i++) {
        const p = F.P[i], t = i * DT; if (skip && t < skip.now) continue; const air = F.land == null || i < F.land, hi = air ? 2.55 : 1.7; if (p[1] > hi) continue;
        let bk = null, bd = 1e9; for (const k of ORDER) { if (k === 'C' && !bunt && t < 1.2) continue; if (skip && k === skip.k && t < skip.now + 1) continue; if (tried.some(x => x.k === k && t < x.t + 1.1)) continue; const inn = isIn(k); if (ext && (k === 'P' || k === 'C' || t < .5 || p[1] > 1.6 || (!air && !inn))) continue; const sp = 5.35 + DF(k) * .0275, w = Math.max(0, t - (inn ? .32 : .72) + (bunt ? .25 : 0)), d = dist(FIELD[k], [p[0], p[2]]) - sp * (w < .7 ? w * w / 1.4 : w - .35) - (k === 'P' && !bunt ? .55 : .8) - ext;   // 0.7초 동안 속도를 붙인다
          if (d <= 0 && d < bd) { bd = d; bk = k; } }
        if (bk) return { k: bk, t, p, air, i };
      }
      return null;
    };
    /* 얼마나 어려운 타구인가. 0보다 크면 몸을 날려야 한다 */
    const hard = b => { const inn = isIn(b.k), d = dist(FIELD[b.k], [b.p[0], b.p[2]]), v = (d - .8) / Math.max(.2, b.t - (inn ? .3 : .6)); if (b.k === 'P' || b.k === 'C' || b.t <= .5 || bunt || (!b.air && (!inn || b.p[1] >= .8))) return -1; if (b.air && inn && h.la >= 7 && h.la < 22 && b.p[1] > 2) return .5; return v - (b.air ? inn ? 4 : 5 : 4.4); };
    let best = force; if (!best) {
      best = scan(0, 12, 1e9);
      for (let n = 0; best && n < 3; n++) { const x = hard(best); if (x <= 0 || best.k === mine || r() < divePct(DF(best.k), x)) break; tried.push({ k: best.k, t: best.t, p: best.p }); best = scan(0, best.i + 1, 1e9); }   // 어려운 타구는 확률로 잡는다
      const e = scan(DIVE, 12, best ? best.i - 3 : 1e9);   // 닿을까 말까 한 공에 몸을 날린다
      if (e && (!best || !best.air || isIn(best.k)) && !tried.length && !(best && best.k === e.k && isIn(e.k) && hard(best) <= 0)) { if (e.k === mine) { best = e; best.far = 1; } else if (r() < divePct(DF(e.k), 1.2)) best = e; else tried.push({ k: e.k, t: e.t, p: e.p }); }
      if (best && best.k === mine) O.tough = best.far ? 1.2 : Math.max(0, hard(best));   // 내가 잡을 타구라면 얼마나 어려운지 알려 준다
    } O.tried = tried;
    if (!best) { const p = F.P[F.P.length - 1], k = ORDER.filter(k => k !== 'C').sort((a, b) => dist(FIELD[a], [p[0], p[2]]) - dist(FIELD[b], [p[0], p[2]]))[0]; best = { k, t: Math.max(F.P.length * DT, .4 + dist(FIELD[k], [p[0], p[2]]) / 7), p, air: false }; }
    const pos = [best.p[0], best.p[2]], inn = isIn(best.k); O.fielder = best.k; O.tF = best.t; O.pos = best.p; O.type = h.la < 7 ? 'ground' : h.la < 22 ? 'liner' : h.la < 52 ? 'fly' : 'pop';
    const hand = AR(best.k), thr = (from, to, t0, sp = hand) => { const d = dist(from, BASES[to]), t = t0 + d / sp + .04; throws.push({ from: [from[0], from[1]], to: BASES[to], base: to, t0, t1: t }); return t; };
    if (best.air && (force || r() < .985)) {
      go(0, 1, best.t, true); O.result = 'out'; let end = best.t;
      if (outs + 1 < 3 && on(3) && dist(pos, [0, 0]) > 62) { const t = best.t + .15 + 3.7, b = thr(pos, 4, best.t + 1.1, hand - 6); if (t < b + .15) { go(3, 4, t); O.sac = true; } end = Math.max(t, b); }
      for (let i = 1; i < 4; i++) if (on(i) && !moves.some(m => m.from === i)) go(i, i, 0); O.end = end + .9; return O;
    }
    let tG = best.t + (inn ? .92 : 1.4); if (inn && !force && r() < .05 - DF(best.k) * .0006) { tG += 1.6; O.error = true; }
    const forced = i => { for (let j = 1; j < i; j++) if (!on(j)) return false; return true; };
    if (inn) {
      const own = best.k === '1B' ? best.t + .25 + dist(pos, BASES[1]) / 6.6 : 1e9, first = () => { const a = tG + dist(pos, BASES[1]) / hand + .04; return Math.min(own, a); };
      if (on(1) && outs < 2 && !bunt && best.k !== 'C') {     // 선행 주자, 병살
        const t2 = tG + dist(pos, BASES[2]) / hand + .04, r2 = 3.62;
        if (t2 < r2) {
          thr(pos, 2, tG); const t3 = t2 + .72 + 27.43 / HAND + .04, dp = t3 < t1; throws.push({ from: BASES[2], to: BASES[1], base: 1, t0: t2 + .72, t1: t3 });
          go(1, 2, t2, true); go(0, 1, dp ? t3 : t1, dp); if (on(2)) go(2, 3, 3.6); if (on(3)) { if (outs + O.outs < 3) go(3, 4, 3.7); else go(3, 3, 0); } O.result = dp ? 'DP' : 'FC'; O.end = Math.max(t3, 4.2) + .7; return O;
        }
      }
      const tOut = first();
      if (tOut < t1) {
        if (own > tOut) thr(pos, 1, tG); go(0, 1, tOut, true); const end = outs + 1 >= 3;
        for (let i = 3; i > 0; i--) if (on(i)) { if (!end && (forced(i) || (i === 2 && pos[0] > 0) || (i === 3 && !bunt && pos[1] > 22))) go(i, i + 1, 3.7); else go(i, i, 0); }
        O.result = 'out'; O.end = Math.max(t1, tOut) + .7; return O;
      }
      go(0, 1, t1); if (own > tOut) thr(pos, 1, tG); for (let i = 3; i > 0; i--) if (on(i)) forced(i) ? go(i, i + 1, 3.7) : go(i, i, 0); O.result = O.error ? 'E' : '1B'; O.end = Math.max(t1, tOut) + .7; return O;
    }
    /* 외야로 빠진 타구: 몇 루까지 가는지 시간으로 비교 */
    const t2 = t1 + leg, t3 = t2 + leg, need = b => tG + dist(pos, BASES[b]) / (hand - 5) + .1; let n = 1; if (t2 + .1 < need(2)) n = 2; if (n === 2 && t3 + .2 < need(3)) n = 3;
    O.result = ['', '1B', '2B', '3B'][n]; go(0, n, [0, t1, t2, t3][n]);
    if (n >= 2) { for (let i = 3; i > 0; i--) if (on(i)) { const home = (4 - i) * 3.55 + .1; if (n === 3 || i > 1 || home < need(4) || outs === 2) go(i, 4, home); else go(i, 3, 7.2); } }
    else { let lead = 5; for (let i = 3; i > 0; i--) if (on(i)) { let to = i + 1; const t = (n = 2) => n * 3.55 + (outs === 2 ? -.35 : .1); if (i === 2 && t() < need(4) + .1) to = 4; if (i === 1 && lead > 3 && t() < need(3) - .25) to = 3; lead = to; go(i, to, (to - i) * 3.6); } }
    const target = O.runs ? 4 : Math.min(3, n + 1), cut = O.runs ? [0, 0] : BASES[target === 4 ? 0 : 2]; const d = dist(pos, cut); throws.push({ from: pos, to: cut, base: O.runs ? 4 : 2, t0: tG, t1: tG + d / 30 + .08 });
    O.end = Math.max(tG + d / 30, ...moves.map(m => Math.min(m.t, 11))) + .7; return O;
  }

  /* 몸을 날린 수비가 성공할 확률. x는 어려운 정도 */
  const DIVE = 1.1, divePct = (def, x) => Math.max(.08, Math.min(.96, 1 + (def - 60) * .007 - x * .4));
  /* ── 직접 하는 수비 ── 공을 잡은 순간부터의 주자 움직임과 송구 결과 */
  const speedOf = def => 5.35 + def * .0275, handOf = (arm, inn) => (27.5 + arm * .125) - (inn ? 0 : 3);
  const run1 = (run, side) => 4.85 - run * .0115 - (side < 0 ? .1 : 0) + .1;
  /* 내가 t초에 pos에서 공을 잡았을 때 주자들이 어디까지 뛰는가. 송구는 아직 하지 않았다. */
  function hold(h, F, o, my) {   // my: { k, t, p, air, arm, err }
    const { bat, side = 1, bases, outs } = o, inn = isIn(my.k), on = i => bases[i - 1], pos = [my.p[0], my.p[2]], R = { F, moves: [], throws: [], outs: 0, runs: 0, fielder: my.k, tF: my.t, pos: my.p, type: h.la < 7 ? 'ground' : h.la < 22 ? 'liner' : h.la < 52 ? 'fly' : 'pop', error: false, my, o, mine: 1 }, t1 = run1(bat.run, side), go = (from, to, t, out) => { const m = { from, to, t, out: !!out }; R.moves.push(m); return m; }; R.t1 = t1;
    if (my.air) {
      go(0, 1, my.t, true); const far = dist(pos, [0, 0]); for (let i = 3; i > 0; i--) if (on(i)) { const t = my.t + .15 + 3.7, est = my.t + (inn ? .9 : 1.25) + far / handOf(my.arm, inn); if (outs + 1 < 3 && i === 3 && far > 48 && est > t - .3) { go(3, 4, t).tag = 1; } else if (outs + 1 < 3 && i === 2 && !inn && pos[0] > -6 && far > 82) go(2, 3, my.t + .15 + 3.75).tag = 1; else go(i, i, 0); } return tally(R);
    }
    if (inn && !my.hit) { const forced = i => { for (let j = 1; j < i; j++) if (!on(j)) return false; return true; }; go(0, 1, t1); for (let i = 3; i > 0; i--) if (on(i)) { if (forced(i)) go(i, i + 1, 3.62).force = 1; else if ((i === 2 && pos[0] > 0) || (i === 3 && !h.bunt && pos[1] > 22)) go(i, i + 1, 3.75).tag = 1; else go(i, i, 0); } return tally(R); }
    const A = resolve(h, Object.assign({}, o, { force: { k: my.k, t: my.t, p: my.p, air: false } })); A.moves.forEach(m => { const q = go(m.from, m.to, m.t); if (m.to > m.from) q.tag = 1; }); return tally(R);
  }
  function tally(R) {
    const b = R.moves.find(m => m.from === 0), lead = R.moves.some(m => m.from && m.out), inn = isIn(R.fielder), n = b.to; R.outs = R.moves.filter(m => m.out).length; R.runs = R.moves.filter(m => m.to === 4 && !m.out).length;
    if (R.my.air) { R.result = 'out'; R.sac = R.moves.some(m => m.from === 3 && m.to === 4 && !m.out); R.tagOut = lead; }
    else if (R.wild || R.my.err) R.result = b.out ? 'out' : 'E'; else if (b.out && n === 1) R.result = lead ? 'DP' : 'out'; else if (lead && inn) R.result = 'FC'; else R.result = ['', '1B', '2B', '3B'][b.out ? n - 1 : n] || 'out';
    R.error = R.result === 'E'; const last = R.throws.length ? R.throws[R.throws.length - 1].t1 : 0; R.end = Math.max(R.tF + 1.1, last + .4, ...R.moves.filter(m => m.to > m.from).map(m => Math.min(m.t, 11))) + .6; return R;
  }
  /* base로 던진다. t0: 손을 떠나는 순간. step이면 직접 밟는다 */
  function toss(R, base, t0, { hand, wild, step }) {
    const pos = [R.pos[0], R.pos[2]], d = dist(pos, BASES[base]), ta = step ? t0 + d / 6.6 : t0 + d / hand + .04, m = R.moves.find(m => m.to === base && m.to > m.from && !m.out); if (!step) R.throws.push({ from: pos, to: BASES[base], base, t0, t1: ta });
    if (wild) { R.wild = 1; R.moves.forEach(q => { if (q.to > q.from && !q.out && q.to < 4 && q.t > t0) { q.to++; q.t += 3.5; } }); return tally(R); }
    if (m) { const f = !m.tag; if (ta < m.t - (f ? 0 : .12)) { m.out = true; if (f && base > 1 && R.o.outs + R.outs + 1 < 3 && isIn(R.fielder)) { const b = R.moves.find(q => q.from === 0 && !q.out), t2 = ta + .72, t3 = t2 + dist(BASES[base], BASES[1]) / HAND + .04; if (b) { R.throws.push({ from: BASES[base], to: BASES[1], base: 1, t0: t2, t1: t3 }); if (t3 < b.t) { b.out = true; b.t = t3; } } } m.t = Math.max(ta, m.t - .2); } }
    return tally(R);
  }

  /* 주자를 한 베이스씩 밀어내기 */
  function walk(bases) { const b = bases.slice(); let runs = 0; if (b[0]) { if (b[1]) { if (b[2]) runs = 1; b[2] = 1; } b[1] = 1; } b[0] = 1; return { bases: b, runs }; }
  function after(moves) { const b = [0, 0, 0]; for (const m of moves) if (!m.out && m.to >= 1 && m.to <= 3) b[m.to - 1] = 1; return b; }
  return { divePct, hold, toss, speedOf, handOf, dist, FIELD, BASES, flight, at, resolve, walk, after, isIn, B1 };
})();
