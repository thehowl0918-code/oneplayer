/* game.js — 9이닝 정식 경기의 진행과 기록. 화면과 무관하며 상태 G는 그대로 저장할 수 있는 순수 자료다.
   편(side): 0 원정(초 공격), 1 홈(말 공격). 내 학교는 홈이다. */
window.OP = window.OP || {};

OP.game = (() => {
  const E = OP.engine, PL = OP.play, { rng, gauss, clamp, pick } = OP.util;
  const FIELD = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'], MAXINN = 15;
  const batLine = () => ({ pa: 0, ab: 0, h: 0, d: 0, t: 0, hr: 0, rbi: 0, r: 0, bb: 0, k: 0, sf: 0, sh: 0, e: 0, sb: 0, cs: 0 });
  const pitLine = () => ({ o: 0, h: 0, r: 0, er: 0, bb: 0, k: 0, hr: 0, n: 0, bf: 0 });

  /* 학교마다 늘 같은 선수들이 나오도록 학교 이름으로 만든다 */
  function generate(id, salt = '') {
    const sc = OP.schoolById(id), S = sc.str; let h = 7; for (const c of id + salt) h = h * 31 + c.charCodeAt(0) >>> 0; const r = rng(h), used = new Set(), nums = new Set();
    const name = () => { let n; do n = pick(OP.NAMES.last, r) + pick(OP.NAMES.first, r); while (used.has(n)); used.add(n); return n; }, num = (a, b) => { let n; do n = a + Math.floor(r() * (b - a)); while (nums.has(n)); nums.add(n); return n; };
    let gr = 2; const v = (b, m = 0) => Math.round(clamp(b + m + (gr - 2) * 4 + gauss(r) * 4.2, 22, 72)), grade = () => gr = r() < .2 ? 1 : r() < .5 ? 2 : 3;
    const hitters = FIELD.concat('DH').map(pos => { const m = OP.POSITIONS[pos] ? OP.POSITIONS[pos].mod : { pow: 4, con: 2 }, k = r(); return { name: name(), pos, num: num(1, 60), grade: grade(), hand: k < .62 ? 'R' : k < .93 ? 'L' : 'S', stats: { con: v(41 + S.bat, m.con), pow: v(40 + S.pow, m.pow), eye: v(40 + S.bat * .6, m.eye), run: v(41, m.run), def: v(42 + S.def, m.def), arm: v(42 + S.def * .5, m.arm) } }; });
    const pitchers = ['SP', 'RP', 'RP', 'CP'].map(pos => { const m = OP.POSITIONS[pos].mod, k = r(), two = pick(['SL', 'CU', 'SL'], r), three = pick(['CH', 'FO', 'FT', 'SI'], r); return { name: name(), pos, num: num(1, 60), grade: grade(), hand: k < .7 ? 'R' : 'L', stats: { vel: v(40 + S.pit, m.vel), ctl: v(40 + S.pit * .7, m.ctl), stf: v(39 + S.pit, m.stf), sta: v(44, m.sta), brk: v(40 + S.pit * .6, m.brk), clt: v(40, m.clt) }, pitches: { FF: 45, [two]: 42, [three]: 34 } }; });
    return { id, name: sc.name, hitters, pitchers };
  }
  /* 같은 지역 학교는 커리어 안에서 해마다 바뀌는 명단을, 다른 지역은 학년도마다 새로 만든 명단을 쓴다 */
  const roster = (id, c) => c && c.stage && c.stage !== 'high' ? OP.pro.roster(id, c) : c && c.hs && c.hs.teams && c.hs.teams[id] ? Object.assign({ id, name: OP.schoolById(id).name }, c.hs.teams[id]) : generate(id, 'y' + (c ? c.date.year : 0));
  const batOvr = p => p.stats.con * .42 + p.stats.pow * .33 + p.stats.eye * .15 + p.stats.run * .1;
  function order(hs) {   // 1·2번은 출루와 발, 3~5번은 강타자
    const a = hs.slice().sort((x, y) => batOvr(y) - batOvr(x)), top = a.slice(0, 5), rest = a.slice(5), lead = top.slice().sort((x, y) => (y.stats.run + y.stats.con + y.stats.eye) - (x.stats.run + x.stats.con + x.stats.eye)).slice(0, 2), mid = top.filter(p => !lead.includes(p)).sort((x, y) => y.stats.pow - x.stats.pow);
    return [lead[0], lead[1], mid[1], mid[0], mid[2]].concat(rest);
  }
  const rating = (id, c) => { const R = roster(id, c), m = f => Math.round(R.hitters.reduce((s, p) => s + f(p), 0) / R.hitters.length); return { bat: m(p => (p.stats.con * 2 + p.stats.eye) / 3), pow: m(p => p.stats.pow), def: m(p => (p.stats.def * 2 + p.stats.arm) / 3), pit: Math.round(R.pitchers.reduce((s, p) => s + (p.stats.vel + p.stats.ctl + p.stats.stf + p.stats.brk) / 4, 0) / R.pitchers.length) }; };

  function side(R, me, plan) {
    const start = plan && plan.start;
    let wait = null;
    const hs = R.hitters.map(p => Object.assign({}, p, { stats: Object.assign({}, p.stats) })), ps = R.pitchers.map(p => Object.assign({}, p, { stats: Object.assign({}, p.stats) }));
    if (me) {
      const clash = hs.concat(ps).find(p => p.num === me.number); if (clash) clash.num = [97, 98, 96][me.number % 3];
      const tr = me.traits && me.traits.length ? { tr: me.traits } : {}, mound = () => ({ name: me.name, pos: me.two ? 'SP' : me.pos, num: me.number, grade: 1, hand: me.throws, stats: Object.assign({}, me.stats), pitches: Object.assign({}, me.pitches), me: 1, ...tr });
      if (me.two && plan.pit) ps[0] = mound();   // 겸업 선수의 선발 등판일
      const at = me.two && !plan.pit && start && FIELD.includes(me.spot) ? me.spot : me.pos;   // 겸업 선수가 던지지 않는 날의 수비 자리
      const spot = a => a.map((p, i) => [p, i]).filter(x => x[0].pos === (typeof at === 'string' ? at : me.pos)).sort((x, y) => OP.hs.ovr(x[0]) - OP.hs.ovr(y[0]))[0][1];
      if (me.role === 'hitter') { const m = { name: me.name, pos: at, num: me.number, grade: 1, hand: me.bats, stats: Object.assign({}, me.stats), me: 1, ...tr }; if (start) hs[spot(hs)] = m; else wait = Object.assign(m, { line: batLine() }); }
      else ps[start ? spot(ps) : ps.length] = mound();
    }
    return { wait, gone: [], id: R.id, name: R.name, lineup: order(hs).map(p => Object.assign(p, { line: batLine() })), pitchers: ps.map(p => Object.assign(p, { line: pitLine(), en: 1, used: 0 })), pit: 0, at: 0, runs: [], h: 0, e: 0 };
  }

  /* 새 경기 */
  function create(career, opp, cup) {
    const high = OP.growth.high(career), plan = high ? OP.hs.plan(career, !!cup) : OP.pro.plan(career), pro = !high && OP.pro.isPro(career);
    const eff = OP.growth.effective(career), up = OP.trait.bigGame(career, cup); if (up) for (const k in eff) eff[k] = clamp(eff[k] + up, 1, 100);
    const G = { v: 1, sides: [side(roster(opp, career)), side(roster(career.team.id, career), Object.assign({}, career.player, { grade: career.date.year, stats: eff }), plan)], plan, pro: pro ? (cup && (cup.key === 'post' || cup.key === 'nt') ? 15 : 11) : 0, cup: cup || null, grade: career.date.year, inn: 1, half: 0, outs: 0, bases: [null, null, null], over: false, end: '', log: [], rec: null, role: career.player.role, ...(career.player.two ? { two: 1 } : {}) };
    const m = myPit(G); if (m) m.en = OP.growth.energy(career);
    G.sides.forEach(s => { s.pitchers[0].used = 1; s.pitchers[0].inLead = 0; }); G.sides[0].runs[0] = 0; return G;
  }
  const total = s => s.runs.reduce((a, b) => a + (b || 0), 0), score = G => G.sides.map(total);
  const off = G => G.sides[G.half], dfn = G => G.sides[1 - G.half], batter = G => off(G).lineup[off(G).at], pitcher = G => dfn(G).pitchers[dfn(G).pit];
  /* 내 타자·투수로서의 모습. 겸업 선수의 등판일에는 둘 다 있다. */
  const myBat = G => { const S = G.sides[1]; return S.lineup.find(p => p.me) || (S.wait || null); }, myPit = G => G.sides[1].pitchers.find(p => p.me) || null;
  const turn = G => !G.two ? G.role : G.half ? 'hitter' : 'pitcher';
  const mine = (G, role = G.role) => role === 'hitter' ? myBat(G) : myPit(G), pitched = G => { const m = myPit(G); return !!(m && m.used); }, batted = G => !!myBat(G) && !G.sides[1].wait;
  const played = G => G.two ? batted(G) || pitched(G) : G.role === 'hitter' ? !G.sides[1].wait : !!mine(G).used;
  const isMe = G => !G.over && !!(turn(G) === 'hitter' ? batter(G).me : pitcher(G).me);
  const defs = G => { const o = {}, s = dfn(G); s.lineup.forEach(p => { if (p.pos !== 'DH') o[p.pos] = p.stats; }); const q = pitcher(G); o.P = q.me && q.stats.def ? { def: q.stats.def, arm: q.stats.arm } : G.pro ? { def: 58, arm: 60 } : { def: 42, arm: 44 }; return o; };
  const sideOf = (b, p) => b.hand === 'S' ? (p.hand === 'R' ? 'L' : 'R') : b.hand;
  const halfName = G => `${G.inn}회${G.half ? '말' : '초'}`;

  /* 도루. force면 무조건 뛴다. 뛰지 않으면 null */
  function steal(G, force) {
    if (G.over || (G.ran === G.log.length && !force)) return null; const b = G.bases, i = b[1] && !b[2] ? 1 : b[0] && !b[1] ? 0 : -1; if (i < 0) return null; const o = off(G), d = dfn(G), w = b[i], x = o.lineup[w.p], p = pitcher(G), sc = score(G);
    G.ran = G.log.length; if (!force && (i === 1 || Math.abs(sc[0] - sc[1]) > 6 || Math.random() > (G.pro ? clamp((x.stats.run - 52) * .011, .004, .24) : clamp((x.stats.run - 33) * .013, .01, .34)))) return null;
    const c = d.lineup.find(q => q.pos === 'C'), ok = Math.random() < clamp(.7 + (x.stats.run - 42) * .013 - (c.stats.arm - 45) * .011 - (p.hand === 'L' && !i ? .07 : 0) - (i ? .12 : 0), .2, .95), inn = halfName(G), hf = G.half;
    b[i] = null; if (ok) { b[i + 1] = w; x.line.sb++; } else { x.line.cs++; p.line.o++; G.outs++; } const e = { inn, side: hf, who: x.name, text: `${i + 2}루 도루 ${ok ? '성공' : '실패'}`, runs: 0, score: sc, outs: G.outs, my: !!x.me, good: ok, sb: 1 }; G.log.push(e); G.ran = G.log.length; if (!ok) tidy(G); return e;
  }
  const canRun = G => { if (G.over) return false; const b = G.bases, i = b[1] && !b[2] ? 1 : b[0] && !b[1] ? 0 : -1; return i >= 0 && !!off(G).lineup[b[i].p].me; };

  /* 투수의 볼 배합 */
  function plan(p, B, S, r = Math.random) {
    /* 제구가 좋을수록 가운데를 피해 구석을 노린다 */
    const fine = clamp((p.stats.ctl - 40) / 45, 0, 1), side = v => (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), 1 - fine * .62);
    const ts = Object.keys(p.pitches), type = r() < (B > 2 ? .75 : S > 1 ? .38 : .54) ? 'FF' : ts[1 + Math.floor(r() * (ts.length - 1))] || 'FF', zone = r() < (B > 2 ? .82 : S > 1 && B < 2 ? .42 : .56);
    return { type, target: zone ? { x: side(r() * 2 - 1) * .2, y: .775 + side(r() * 2 - 1) * .215 } : pick([{ x: -.38, y: .72 }, { x: .38, y: .68 }, { x: .05, y: .32 }, { x: -.05, y: 1.2 }], r) };
  }
  /* 타석 하나를 계산으로 끝낸다. 볼카운트 중간에서 이어받을 수 있다. */
  function simPA(G, o = {}) {
    E.league(G.pro); OP.trait.tune(G); const b = batter(G), p = pitcher(G), hand = sideOf(b, p), r = o.r || Math.random; let B = o.B || 0, S = o.S || 0, prev = null;
    for (;;) {
      const pl = plan(p, B, S, r), cr = !!(G.bases[1] || G.bases[2]), rel = r() < .3 ? 'perfect' : r() < .6 ? 'good' : 'none', pt = E.makePitch({ type: pl.type, vel: p.stats.vel, brk: p.stats.brk, comp: p.pitches[pl.type], target: pl.target, side: p.hand === 'R' ? -1 : 1, energy: p.en, sigma: E.pitchSigma({ ctl: p.stats.ctl, clt: p.stats.clt, type: pl.type, release: rel, energy: p.en, crisis: cr }), r });
      thrown(G); const s = E.npcSwing({ pitch: pt, bat: b.stats, side: hand === 'R' ? 1 : -1, stf: p.stats.stf - (1 - p.en) * 26, prev, release: rel, strikes: S, r }); prev = pt;
      if (!s.swing) s.zone ? S++ : B++; else if (s.hit.kind === 'whiff') S++; else if (s.hit.kind === 'foul') S = Math.min(2, S + 1); else return { kind: 'play', R: PL.resolve(s.hit, { bat: b.stats, side: hand === 'R' ? 1 : -1, bases: G.bases, outs: G.outs, defs: defs(G), r, mine: o.mine || null }), hit: s.hit };
      if (S > 2) return { kind: 'K' }; if (B > 3) return { kind: 'BB' };
    }
  }
  function thrown(G) { const p = pitcher(G); p.line.n++; p.en = Math.max(.25, p.en - E.drain(p.stats.sta)); }

  /* 내가 지금 맡은 수비 자리. 지명타자이거나 벤치면 없다 */
  const fieldPos = G => { const S = G.sides[1], m = S.lineup.find(p => p.me); return m && !S.wait && m.pos !== 'DH' ? m.pos : null; };
  const TXT = { '1B': '안타', '2B': '2루타', '3B': '3루타', HR: '홈런' }, KO = { P: '투수', C: '포수', '1B': '1루수', '2B': '2루수', '3B': '3루수', SS: '유격수', LF: '좌익수', CF: '중견수', RF: '우익수' }, OUT = { ground: '땅볼', liner: '직선타', fly: '뜬공', pop: '내야 뜬공' };
  function describe(ev, sac) {
    if (ev.kind === 'K') return '삼진'; if (ev.kind === 'BB') return '볼넷'; const R = ev.R, f = KO[R.fielder];
    if (TXT[R.result]) return R.result === 'HR' ? `홈런 (${Math.round(R.F.dist)}m)` : ev.hit.bunt ? '번트 안타' : `${f} 방면 ${TXT[R.result]}`;
    return R.result === 'DP' ? `${f} 병살타` : R.result === 'FC' ? `${f} 땅볼, 선행주자 아웃` : R.result === 'E' ? `${f} 실책으로 출루` : R.tagOut ? `${f} 뜬공, 주자까지 아웃` : R.sac ? '희생플라이' : sac ? '희생번트' : ev.hit.bunt ? '번트 아웃' : `${f} ${OUT[R.type]} 아웃`;
  }

  /* 타석 결과를 기록에 반영한다. 직접 한 타석과 자동 타석이 같은 길을 지난다. */
  function apply(G, ev) {
    if (G.over) return { inn: halfName(G), text: '', runs: 0, score: score(G) };
    const o = off(G), d = dfn(G), b = batter(G), p = pitcher(G), L = b.line, Q = p.line, inn = G.inn - 1, before = score(G); let runs = 0, outs = 0, scored = [];
    const me = { p: o.at, pit: d.pit, un: 0 }, nb = [null, null, null]; let sac = false; L.pa++; Q.bf++;
    if (ev.kind === 'K') { L.ab++; L.k++; Q.k++; outs = 1; for (let i = 0; i < 3; i++) nb[i] = G.bases[i]; }
    else if (ev.kind === 'BB') { L.bb++; Q.bb++; const a = G.bases.slice(); if (a[0]) { if (a[1]) { if (a[2]) scored.push(a[2]); a[2] = a[1]; } a[1] = a[0]; } a[0] = me; for (let i = 0; i < 3; i++) nb[i] = a[i]; }
    else {
      const R = ev.R, hit = !!TXT[R.result]; outs = R.outs; const third = G.outs + outs >= 3, cancel = third && ['out', 'DP', 'FC'].includes(R.result) && !R.sac;
      sac = ev.hit.bunt && R.result === 'out' && G.outs < 2 && R.moves.some(m => m.from && !m.out && m.to > m.from); if (R.result === 'E') { me.un = 1; }
      for (const m of R.moves) { if (m.out) continue; const who = m.from ? G.bases[m.from - 1] : me; if (!who) continue; if (m.to === 4) { if (!cancel) scored.push(who); } else if (m.to > 0) nb[m.to - 1] = who; }
      if (!R.sac && !sac) L.ab++; if (R.sac) L.sf++; if (sac) L.sh++;
      if (hit) { L.h++; Q.h++; o.h++; if (R.result === '2B') L.d++; if (R.result === '3B') L.t++; if (R.result === 'HR') { L.hr++; Q.hr++; } }
      if (R.result === 'E') { d.e++; const f = d.lineup.find(x => x.pos === R.fielder); if (f) f.line.e++; }
      if (R.error && R.result !== 'E') R.error = false;
    }
    /* 끝내기에서는 홈런이 아니면 결승점까지만 센다 */
    if (G.half === 1 && G.inn >= 9 && !(ev.R && ev.R.result === 'HR')) { const need = before[0] - before[1] + 1; if (need > 0 && scored.length > need) scored = scored.slice(0, need); }
    runs = scored.length; const err = ev.R && ev.R.result === 'E';
    for (const w of scored) { o.lineup[w.p].line.r++; const q = d.pitchers[w.pit].line; q.r++; if (!w.un && !err) q.er++; }
    if (!err && !(ev.R && ev.R.result === 'DP')) L.rbi += runs;
    o.runs[inn] = (o.runs[inn] || 0) + runs; Q.o += outs; G.outs += outs; G.bases = nb;
    /* 승패 투수: 앞서게 된 순간의 투수들 */
    const now = score(G), lead = Math.sign(now[1] - now[0]), was = Math.sign(before[1] - before[0]);
    if (lead !== was) { if (!lead) G.rec = null; else { const w = lead > 0 ? 1 : 0; const go = scored[Math.min(scored.length - 1, Math.abs(before[1] - before[0]))]; G.rec = { side: w, wp: G.sides[w].pit, lp: go ? go.pit : d.pit }; } }
    const text = describe(ev, sac), my = !!(b.me || p.me), fm = ev.R && ev.R.fielder && d.lineup.find(x => x.pos === ev.R.fielder && x.me);
    const e = { inn: halfName(G), side: G.half, who: b.name, text, runs, score: now, outs: G.outs, my, glove: !!fm, good: ev.kind === 'BB' || !!(ev.R && TXT[ev.R.result]) }; G.log.push(e);
    o.at = (o.at + 1) % 9; tidy(G); return e;
  }

  function finish(G, end) {
    G.over = true; G.end = end; const [a, h] = score(G), w = h > a ? 1 : h < a ? 0 : -1; if (w < 0) return; const W = G.sides[w], Z = G.sides[1 - w], R = G.rec && G.rec.side === w ? G.rec : { wp: W.pit, lp: Z.pit }; let wp = R.wp;
    if (wp === 0 && W.pitchers[0].line.o < (G.inn >= 7 ? 15 : 12)) { const rel = W.pitchers.map((p, i) => [p.line.o, i]).filter(x => x[1] > 0 && W.pitchers[x[1]].used).sort((x, y) => y[0] - x[0])[0]; if (rel) wp = rel[1]; }
    W.pitchers[wp].dec = '승'; Z.pitchers[R.lp].dec = '패'; const last = W.pitchers[W.pit];
    if (W.pit !== wp && last.used && last.line.o && ((last.inLead > 0 && last.inLead <= 3 && last.line.o >= 3) || (last.inLead > 0 && last.line.o >= 9))) last.dec = '세이브';
    W.pitchers.forEach((p, i) => { if (!p.dec && i && p.used && i !== W.pit && p.line.o && p.inLead > 0 && p.inLead <= 3 && p.outLead > 0) p.dec = '홀드'; });
  }
  function change(G, s, i) { const S = G.sides[s], sc = score(G), L = s ? sc[1] - sc[0] : sc[0] - sc[1]; S.pitchers[S.pit].outLead = L; S.pit = i; const p = S.pitchers[i]; p.used = 1; p.inLead = L; G.log.push({ inn: halfName(G), side: s, text: `${S.name} 투수 교체: ${p.name}`, sub: 1, my: !!p.me }); }
  /* 투수 교체 판단 */
  function bullpen(G, fresh) {
    const s = 1 - G.half, S = G.sides[s], p = S.pitchers[S.pit], sc = score(G), L = s ? sc[1] - sc[0] : sc[0] - sc[1], me = S.pitchers.findIndex(x => x.me), i = S.pit;
    const reg = s === 0 || G.plan.start, arm = [1, 2, 3].find(k => !S.pitchers[k].used), tired = p.en < .4 || (i === 0 && (p.line.n >= 95 || p.line.r >= 7)) || (i > 0 && i !== 3 && (p.line.o >= 6 || p.line.r >= 4));
    let to = i; if (!reg && fresh && me > 3 && !S.pitchers[me].used && G.inn >= G.plan.inn && Math.abs(L) >= G.plan.margin) to = me; else if (fresh && i !== 3 && ((G.inn >= 9 && L >= 0 && L <= 4) || (S.pitchers[3].me && (G.inn >= 9 || (G.inn === 8 && Math.abs(L) >= 4))))) to = 3; else if (fresh && i === 0 && me > 0 && me < 3 && G.inn >= 7) to = me; else if (i !== 3 && arm && tired && (fresh || p.en < .33 || p.line.r >= 7)) to = arm;
    if (to !== i && !S.pitchers[to].used) change(G, s, to);
  }
  /* 벤치에서 시작한 타자의 교체 출전 */
  function enter(G) { const S = G.sides[1], w = S.wait; if (!w || G.inn < G.plan.inn || Math.abs(score(G)[0] - score(G)[1]) < G.plan.margin) return; const i = S.lineup.findIndex(p => p.pos === w.pos), old = S.lineup[i]; S.gone.push(Object.assign(old, { slot: i })); S.lineup[i] = w; S.wait = null; G.log.push({ inn: halfName(G), side: 1, text: `${old.name} 대신 ${w.name} 교체 출전`, sub: 1, my: true }); }
  /* 이닝 교대, 콜드게임, 연장 승부치기, 경기 종료 */
  function tidy(G) {
    let [a, h] = score(G); if (G.half === 1 && G.inn >= 9 && h > a) return finish(G, '끝내기'); const cold = d => !G.pro && ((G.inn >= 7 && d >= 7) || (G.inn >= 5 && d >= 10)); if (G.half === 1 && cold(h - a)) return finish(G, `${G.inn}회 콜드게임`);
    if (G.outs < 3) return bullpen(G, false);
    if (G.half === 0 && G.inn >= 9 && h > a) return finish(G, '');
    if (G.half === 0 && cold(h - a)) return finish(G, `${G.inn}회 콜드게임`);
    if (G.half === 1) { if (G.inn >= 9 && a !== h) return finish(G, G.inn > 9 ? `연장 ${G.inn}회` : ''); if (cold(a - h)) return finish(G, `${G.inn}회 콜드게임`); if (G.inn >= (G.pro || MAXINN)) return finish(G, `연장 ${G.inn}회 무승부`); G.inn++; }
    G.half = 1 - G.half; G.outs = 0; G.bases = [null, null, null]; const o = off(G); o.runs[G.inn - 1] = 0; bullpen(G, true); enter(G);
    if (G.inn > 9 && !G.pro) { const q = dfn(G).pit; G.bases = [{ p: (o.at + 8) % 9, pit: q, un: 1 }, { p: (o.at + 7) % 9, pit: q, un: 1 }, null]; G.log.push({ inn: halfName(G), side: G.half, text: '연장 승부치기: 무사 1·2루에서 시작', sub: 1 }); }
  }
  const step = (G, o) => { const s = !o && steal(G); return s || apply(G, simPA(G, o)); };

  /* ── 내 기록 ── */
  const blank = role => Object.assign({ g: 0 }, role === 'hitter' ? batLine() : Object.assign(pitLine(), { w: 0, l: 0, s: 0, hd: 0 }));
  function record(c, G, store, extra) {   // 끝난 경기를 선수 기록에 더한다. store가 없으면 연습 경기
    const m = mine(G), q = G.two ? myPit(G) : null, sc = score(G), role = G.role, bats = G.two ? batted(G) : played(G), arm = !!(q && q.used), on = bats || arm, line = bats ? Object.assign({}, m.line) : null, T = store || c.practice || (c.practice = { w: 0, l: 0, d: 0, total: blank(role), games: [] }), DEC = { 승: 'w', 패: 'l', 세이브: 's', 홀드: 'hd' };
    const put = (t, l, dec) => { t.g++; for (const k in l) t[k] = (t[k] || 0) + l[k]; if (DEC[dec]) t[DEC[dec]]++; };
    T[sc[1] > sc[0] ? 'w' : sc[1] < sc[0] ? 'l' : 'd']++; if (bats) for (const t of [T.total].concat(extra ? [extra.line] : [])) put(t, line, m.dec);
    if (arm) for (const t of [T].concat(extra ? [extra] : [])) put(t.alt || (t.alt = blank('pitcher')), q.line, q.dec);
    T.games.push({ at: Date.now(), day: OP.growth.today(c), opp: G.sides[0].name, score: [sc[1], sc[0]], end: G.end, cup: G.cup ? G.cup.label : '', line, ...(arm ? { pl: Object.assign({}, q.line) } : {}), dec: (q || m).dec || '' }); if (T.games.length > 40) T.games.shift();
  }
  const f3 = v => isFinite(v) ? (v >= 1 ? v.toFixed(3) : v.toFixed(3).slice(1)) : '-', ip = o => `${Math.floor(o / 3)}${o % 3 ? ` ${o % 3}/3` : ''}`;
  function rates(role, t) {
    if (role === 'hitter') { const obp = (t.h + t.bb) / (t.ab + t.bb + t.sf), slg = (t.h + t.d + t.t * 2 + t.hr * 3) / t.ab; return { avg: f3(t.h / t.ab), obp: f3(obp), slg: f3(slg), ops: f3(obp + slg) }; }
    return { era: t.o ? (t.er * 27 / t.o).toFixed(2) : t.er ? '∞' : '-', whip: t.o ? ((t.bb + t.h) * 3 / t.o).toFixed(2) : '-', ip: ip(t.o) };
  }
  function lineText(role, l) { return role === 'hitter' ? `${l.ab}타수 ${l.h}안타${l.hr ? ` ${l.hr}홈런` : ''}${l.rbi ? ` ${l.rbi}타점` : ''}${l.r ? ` ${l.r}득점` : ''}${l.bb ? ` ${l.bb}볼넷` : ''}${l.sb ? ` ${l.sb}도루` : ''}${l.k ? ` ${l.k}삼진` : ''}` : `${ip(l.o)}이닝 ${l.r}실점 ${l.k}탈삼진 ${l.h}피안타 ${l.bb}볼넷`; }
  /* 오늘 내가 한 일을 한 줄로 */
  const gameText = G => !G.two ? lineText(G.role, mine(G).line) : [batted(G) && `타석 ${lineText('hitter', myBat(G).line)}`, pitched(G) && `마운드 ${lineText('pitcher', myPit(G).line)}`].filter(Boolean).join(' / ');
  /* 저장된 경기 상태가 이어 할 수 있는 모양인지 */
  const valid = G => !!(G && G.v === 1 && Array.isArray(G.sides) && G.sides.length === 2 && G.sides.every(s => s && Array.isArray(s.lineup) && s.lineup.length === 9 && Array.isArray(s.pitchers) && s.pitchers.length >= 4 && Array.isArray(s.gone) && s.pitchers[s.pit] && s.lineup[s.at]) && Array.isArray(G.bases) && Array.isArray(G.log));
  return { fieldPos, myBat, myPit, turn, pitched, batted, gameText, f3, generate, roster, rating, played, steal, canRun, create, score, total, off, dfn, batter, pitcher, isMe, defs, sideOf, halfName, plan, simPA, step, apply, thrown, mine, record, rates, lineText, blank, valid, ip };
})();
