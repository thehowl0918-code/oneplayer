/* school.js — 고교 3년: 팀 동료와 다른 학교, 주전 경쟁, 감독 평가, 대회, 진급. 화면과 무관하다. */
window.OP = window.OP || {};

/* 전국대회에서 만나는 다른 지역 학교 */
OP.AWAY = [
  ['pureunseom', '푸른섬고', '섬', '#1590a8', '#0b3440', 3, 2, 1, 2], ['keunbawi', '큰바위고', '바', '#6b5a4c', '#2a211b', 2, 5, 1, 1], ['dalmaji', '달맞이고', '달', '#c79a1e', '#2c2a4a', 1, 0, 5, 2], ['seoritgil', '서릿길고', '서', '#6f93b8', '#1c2f47', 0, 1, 3, 4],
  ['moraetop', '모래톱고', '모', '#b8743a', '#3b2415', 2, 0, 0, 1], ['gureumjae', '구름재고', '구', '#4c6fb1', '#1a2440', 4, 3, 3, 3], ['bidannae', '비단내고', '비', '#b23a6e', '#3a1228', 3, 1, 2, 0], ['sotdae', '솟대고', '솟', '#2f7d5b', '#12301f', -1, 0, 2, 3],
  ['galdae', '갈대밭고', '갈', '#8a8a3a', '#2e2e14', 1, 1, -1, 2], ['byeolmuri', '별무리고', '별', '#3b3f9e', '#15173d', 5, 4, 4, 2], ['namuteul', '나무틀고', '나', '#7a4a2a', '#2c190d', -2, 2, 0, 1], ['haneulmok', '하늘목고', '목', '#2d9bd6', '#103a55', 2, 2, 2, 4]
].map(a => ({ id: a[0], name: a[1], mark: a[2], main: a[3], trim: a[4], base: '#ffffff', str: { bat: a[5], pow: a[6], pit: a[7], def: a[8] } }));
OP.schoolById = id => OP.SCHOOLS.concat(OP.AWAY).find(s => s.id === id);

OP.hs = (() => {
  const { clamp, gauss, pick } = OP.util, DAY = 864e5, REGION = OP.SCHOOLS.map(s => s.id), ROLES = ['벤치', '백업', '주전'];
  const serial = (y, m, d) => Math.round(Date.UTC(2026 + y + (m < 3 ? 1 : 0), m - 1, d) / DAY), now = c => serial(c.date.year, c.date.month, c.date.day), md = s => { const d = new Date(s * DAY); return { m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: '일월화수목금토'[d.getUTCDay()] }; };
  const DEF = {
    spring: { name: '봄 주말리그', type: 'league', dates: y => { let s = serial(y, 4, 3); while (new Date(s * DAY).getUTCDay() !== 6) s++; return [0, 1, 2, 3, 4].map(i => s + i * 7); } },
    summer: { name: '푸른솔기 전국대회', type: 'ko', size: 16, big: 1, dates: y => [0, 4, 8, 12].map(i => serial(y, 7, 20) + i) },
    fall: { name: '가을 지역 대회', type: 'ko', size: 8, dates: y => [0, 4, 8].map(i => serial(y, 9, 11) + i) }
  };
  const ovr = p => p.pos === 'DH' || !OP.POSITIONS[p.pos] ? Math.round(p.stats.con * .42 + p.stats.pow * .33 + p.stats.eye * .15 + p.stats.run * .1) : OP.player.overall(p.pos, p.stats);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ── 다른 선수들 ── */
  const teamOf = (c, id) => c.hs && c.hs.teams[id];
  function newYear(c) {   // 졸업, 성장, 신입생
    for (const id of REGION) { const T = c.hs.teams[id], F = OP.game.generate(id, 'y' + c.date.year + (c.id || '')); const old = T.hitters.concat(T.pitchers).filter(p => p.grade < 3), names = new Set(old.map(p => p.name).concat(c.player.name)), nums = new Set(old.map(p => p.num)); F.hitters.concat(F.pitchers).forEach(q => { while (names.has(q.name)) q.name = OP.player.randomName(); names.add(q.name); while (nums.has(q.num)) q.num = 1 + Math.floor(Math.random() * 90); nums.add(q.num); }); for (const k of ['hitters', 'pitchers']) T[k] = T[k].map((p, i) => { if (p.grade >= 3) { const q = F[k][i], g = Math.random() < .55 ? 1 : 2; for (const s in q.stats) q.stats[s] = clamp(q.stats[s] - (q.grade - g) * 4, 20, 75); q.grade = g; return q; } p.grade++; const up = 2.5 + Math.random() * 4; for (const s in p.stats) p.stats[s] = clamp(Math.round(p.stats[s] + up + gauss() * 1.8), 20, 85); return p; }); }
  }
  /* 내 자리의 경쟁자. 중간계투는 둘 중 나은 쪽을 넘어야 한다. */
  function rivalOf(c, pit = c.player.role === 'pitcher', id = c.team.id) { const T = teamOf(c, id), pos = c.player.two && pit ? 'SP' : c.player.pos, a = (pit ? T.pitchers : T.hitters).filter(x => x.pos === pos).sort((x, y) => ovr(x) - ovr(y)); return a[a.length - 1]; }
  function judge(c, pit) {
    if (c.player.two && pit == null) { const a = judge(c, false), b = judge(c, true), x = a.diff >= b.diff ? a : b; return Object.assign({ bat: a, pit: b }, x); }
    const r = rivalOf(c, pit), my = OP.player.overall(c.player.two && pit ? 'SP' : c.player.pos, c.player.stats) + c.hs.form * 5 + (c.coach.trust - 50) * .08, his = ovr(r) + (r.grade === 3 ? 1 : 0); return { my, his, diff: my - his, rival: r }; }
  function review(c, quiet) {
    const H = c.hs, j = judge(c), old = H.role, up = [0, -7, 0], dn = [0, -9, -2.5], walk = (n, d) => { while (n < 2 && d >= up[n + 1]) n++; while (n > 0 && d < dn[n]) n--; return n; }; let n; if (j.bat) { H.rb = walk(quiet ? old : H.rb || 0, j.bat.diff); H.rp = walk(quiet ? old : H.rp || 0, j.pit.diff); n = Math.max(H.rb, H.rp); } else n = walk(old, j.diff);
    if (n !== old) { H.role = n; if (!quiet) news(c, n > old ? (n === 2 ? `주전으로 올라섰다. ${j.rival.name} 선수가 벤치로 내려갔다` : '백업으로 올라섰다. 경기 후반 출전 기회를 얻는다') : n ? `주전 자리를 ${j.rival.name} 선수에게 내줬다` : '벤치로 밀려났다', true); } return n - old;
  }
  function news(c, text, big) { c.hs.news.push({ at: `${c.date.month}월 ${c.date.day}일`, text }); if (c.hs.news.length > 12) c.hs.news.shift(); if (big) c.log.push({ at: OP.growth.label(c), text }); if (c.log.length > 160) c.log.splice(1, c.log.length - 160); }
  function word(c) {
    const j = judge(c), H = c.hs, r = `${j.rival.name}(${j.rival.grade}학년)`; if (H.role === 2) return j.diff > 6 ? '“네 자리는 걱정하지 마라. 팀을 이끌어 줘.”' : `“주전은 너다. 하지만 ${r}도 바짝 따라오고 있어.”`;
    if (H.form < -.4) return '“요즘 결과가 안 나오는구나. 기본부터 다시 가자.”'; if (H.role === 1) return j.diff > -3 ? `“${r}와 거의 차이가 없다. 한 번만 더 보여 줘.”` : `“후반에 기회를 주마. 아직은 ${r}가 한 수 위야.”`;
    return j.diff > -11 ? '“조금만 더 다듬으면 경기에 내보낼 수 있겠다.”' : `“서두르지 마라. ${r}를 보면서 배워 둬.”`;
  }

  /* ── 대회 ── */
  function quick(c, a, b) {   // 다른 학교끼리의 경기는 전력으로 점수만 정한다
    const A = OP.game.rating(a, c), B = OP.game.rating(b, c), run = (x, y) => { let l = Math.exp(-3.4 * Math.exp((x.bat * .6 + x.pow * .4 - y.pit * .7 - y.def * .3) / 11)), k = 0, p = Math.random(); while (p > l && k < 16) { k++; p *= Math.random(); } return k; }; let s = [run(A, B), run(B, A)]; if (s[0] === s[1]) s[Math.random() < .5 ? 0 : 1]++; return s;
  }
  const season = c => c.seasons[c.date.year - 1] || (c.seasons[c.date.year - 1] = { year: c.date.year, kind: 'high', label: `고교 ${c.date.year}학년`, team: c.team.name, w: 0, l: 0, d: 0, total: OP.game.blank(c.player.role), games: [], cups: [] });
  function make(c, id) {
    const D = DEF[id], y = c.date.year, me = c.team.id, C = { id, name: D.name, type: D.type, dates: D.dates(y), round: 0, state: 'live', rounds: [], line: OP.game.blank(c.player.role) }; if (now(c) > C.dates[0]) { C.state = 'skip'; return C; }
    if (D.type === 'league') { const o = shuffle(REGION.filter(x => x !== me)), t = [me].concat(o); for (let r = 0; r < 5; r++) { const a = [t[0]].concat(t.slice(1).map((_, i) => t[1 + (i + r) % 5])); C.rounds.push([[a[0], a[5]], [a[1], a[4]], [a[2], a[3]]]); } C.table = {}; REGION.forEach(x => { C.table[x] = [0, 0, 0, 0, 0]; }); return C; }
    let T; if (id === 'summer') { const S = c.hs.cups.spring, rk = S && S.state === 'done' ? table(S).map(x => x.id) : null, q = rk ? rk.slice(0, 4) : [me].concat(shuffle(REGION.filter(x => x !== me)).slice(0, 3)); if (!q.includes(me)) { C.state = 'out'; C.result = '진출 실패'; } const o = shuffle(OP.AWAY.map(s => s.id)); T = []; shuffle(q).forEach(x => T.push(x, o.pop(), o.pop(), o.pop())); }
    else T = shuffle(REGION.concat(shuffle(OP.AWAY.map(s => s.id)).slice(0, 2)));
    C.rounds.push(pairs(T)); if (C.state === 'out') finishKo(c, C); return C;
  }
  const pairs = T => { const r = []; for (let i = 0; i < T.length; i += 2) r.push([T[i], T[i + 1]]); return r; };
  const table = C => Object.keys(C.table).map(id => { const t = C.table[id]; return { id, w: t[0], l: t[1], d: t[2], rs: t[3], ra: t[4] }; }).sort((a, b) => (b.w + b.d * .5) - (a.w + a.d * .5) || (b.rs - b.ra) - (a.rs - a.ra) || b.rs - a.rs);
  const KO = n => ({ 8: '16강', 4: '8강', 2: '준결승', 1: '결승' }[n]);
  const roundName = (C, i = C.round) => C.type === 'league' ? `${i + 1}차전` : KO(C.rounds[i].length);
  function finishKo(c, C) { while (true) { const R = C.rounds[C.rounds.length - 1]; R.forEach(g => { if (g.length < 4) g.push(...quick(c, g[0], g[1])); }); const w = R.map(g => g[2] > g[3] ? g[0] : g[1]); if (w.length === 1) { C.champ = w[0]; break; } C.rounds.push(pairs(w)); } }
  /* 이번 학년의 대회를 순서대로 준비한다 */
  function ensure(c) {
    if (!c.hs || !c.hs.teams || !c.hs.cups || !Array.isArray(c.hs.news) || !REGION.every(id => { const t = c.hs.teams[id]; return t && t.hitters.length === 9 && t.pitchers.length === 4; })) { c.hs = { year: c.date.year, teams: {}, cups: {}, role: 0, form: 0, scout: 0, news: [] }; REGION.forEach(id => { c.hs.teams[id] = OP.game.generate(id, 'g'); }); if (!Array.isArray(c.seasons)) c.seasons = []; if (!Array.isArray(c.awards)) c.awards = []; if (c.tryout.official) review(c, true); }
    const H = c.hs; if (H.year !== c.date.year) { H.year = c.date.year; H.cups = {}; newYear(c); review(c); }
    const K = H.cups; if (!K.spring) K.spring = make(c, 'spring'); if (K.spring.state !== 'live' && !K.summer) K.summer = make(c, 'summer'); if (K.summer && K.summer.state !== 'live' && !K.fall) K.fall = make(c, 'fall'); return c;
  }
  /* 다음 대회 경기 */
  function next(c) { for (const k of ['spring', 'summer', 'fall']) { const C = c.hs.cups[k]; if (C && C.state === 'live') { const g = C.rounds[C.round].find(x => x.includes(c.team.id)), on = C.dates[C.round]; return { cup: C, key: k, on, left: on - now(c), date: md(on), opp: g[0] === c.team.id ? g[1] : g[0], label: `${C.name} ${roundName(C)}` }; } } return null; }
  const today = c => { const n = next(c); return n && n.left <= 0 ? n : null; };

  /* 겸업 선수의 자리. b 타석, p 마운드 */
  const seat = (S, two) => !two ? null : { b: S.rb || S.rp ? S.rb || 0 : S.role, p: S.rp || 0 };
  /* 내 활약을 -1.2~1.2로 */
  function mark(role, l) { return clamp(role === 'hitter' ? (l.h * .55 + l.d * .25 + l.t * .5 + l.hr * .9 + l.bb * .35 + l.rbi * .18 + (l.sb || 0) * .2 - (l.ab - l.h) * .24 - l.e * .4 - (l.cs || 0) * .2) : l.o * .11 + l.k * .1 - l.r * .42 - l.bb * .12 - l.h * .05, -1.2, 1.2); }
  /* 한 경기의 활약. 겸업이면 타석과 마운드를 더한다 */
  const markG = G => !G.two ? mark(G.role, OP.game.mine(G).line) : clamp((OP.game.batted(G) ? mark('hitter', OP.game.myBat(G).line) : 0) + (OP.game.pitched(G) ? mark('pitcher', OP.game.myPit(G).line) : 0), -1.2, 1.2);
  function after(c, G, played) {   // 경기 뒤 감독의 신뢰와 최근 흐름
    if (!played) return 0; const s = markG(G), off = !!G.cup; c.hs.form = clamp(c.hs.form * .72 + s * (off ? .42 : .26), -1, 1); c.coach.trust = clamp(c.coach.trust + s * (off ? 5 : 2.5), 0, 100); return s;
  }
  /* 공식 경기 결과를 대회표와 시즌 기록에 넣는다 */
  function result(c, G) {
    const n = next(c), C = n.cup, D = DEF[n.key], me = c.team.id, sc = OP.game.score(G), S = season(c), out = []; let a = sc[1], b = sc[0], played = OP.game.played(G); if (C.type === 'ko' && a === b) { if (Math.random() < .5) a++; else b++; out.push(`추첨 끝에 ${a > b ? '다음 경기에 진출했다' : '탈락했다'}`); }
    OP.game.record(c, G, S, C); const s = after(c, G, played); if (played) { c.hs.scout = clamp(c.hs.scout + (s > .2 ? s * (D.big ? 9 : 4) * (G.role === 'hitter' ? 1.5 : 1) : s * 1.2), 0, 100); }
    const rd = C.round, R = C.rounds[rd]; R.forEach(g => { if (g.includes(me)) g.push(...(g[0] === me ? [a, b] : [b, a])); else if (g.length < 4) g.push(...quick(c, g[0], g[1])); });
    if (C.type === 'league') { R.forEach(g => { const [x, y, p, q] = g, X = C.table[x], Y = C.table[y]; X[3] += p; X[4] += q; Y[3] += q; Y[4] += p; if (p > q) { X[0]++; Y[1]++; } else if (p < q) { Y[0]++; X[1]++; } else { X[2]++; Y[2]++; } }); C.round++; if (C.round === 5) { C.state = 'done'; const i = table(C).findIndex(t => t.id === me) + 1; C.result = i === 1 ? '우승' : `${i}위`; C.champ = table(C)[0].id; if (i > 1) out.push(i <= 4 ? `${i}위로 여름 전국대회에 진출했다` : `${i}위로 전국대회 진출에 실패했다`); } }
    else if (a < b) { C.state = 'done'; C.result = R.length === 1 ? '준우승' : `${KO(R.length)} 탈락`; if (R.length > 1) { C.rounds.push(pairs(R.map(g => g[2] > g[3] ? g[0] : g[1]))); finishKo(c, C); } else C.champ = R[0].find(x => x !== me); }
    else if (R.length === 1) { C.state = 'done'; C.result = '우승'; C.champ = me; } else { C.rounds.push(pairs(R.map(g => g[2] > g[3] ? g[0] : g[1]))); C.round++; out.push(`${roundName(C)}에 진출했다`); }
    if (C.state === 'done') {
      S.cups.push({ name: C.name, result: C.result }); c.log.push({ at: OP.growth.label(c), text: `${C.name} ${C.result}` });
      if (C.result === '우승') { out.push(`${C.name} 우승`); c.awards.push({ year: c.date.year, name: `${C.name} 우승` }); c.coach.trust = clamp(c.coach.trust + 6, 0, 100); }
      const l = C.line, ace = l => !!l && l.o >= 18 && l.er * 27 / l.o <= 2.2, good = G.two && ace(C.alt) ? true : G.role === 'hitter' ? l.pa >= 9 && (l.h + l.bb) / Math.max(1, l.pa) >= .42 && (l.h + l.d + l.t * 2 + l.hr * 3) / Math.max(1, l.ab) >= .5 : ace(l); if (good && /우승/.test(C.result)) { c.awards.push({ year: c.date.year, name: `${C.name} 최우수선수` }); out.push('최우수선수로 뽑혔다'); c.log.push({ at: OP.growth.label(c), text: `${C.name} 최우수선수 수상` }); c.hs.scout = clamp(c.hs.scout + 10, 0, 100); }
    }
    if (review(c)) out.push(`이제 ${ROLES[c.hs.role]}이다`); out.forEach(t => news(c, t)); return { text: out, cup: C, round: rd, total: S.total };
  }
  function practice(c, G) { const p = OP.game.played(G); after(c, G, p); const d = review(c); return { text: d ? [d > 0 ? `${ROLES[c.hs.role]}으로 올라섰다` : `${ROLES[c.hs.role]}으로 내려갔다`] : [], total: c.practice.total }; }

  /* 하룻밤이 지난 뒤 */
  function daily(c) { const H = c.hs; H.form *= .985; c.coach.trust += (50 - c.coach.trust) * .002; ensure(c); if (new Date(now(c) * DAY).getUTCDay() === 1) review(c); }
  const trained = (c, n) => { c.coach.trust = clamp(c.coach.trust + n * .06, 0, 100); };

  /* 출전 방식: start 선발, inn회부터 교체(점수 차 margin 이상), 결장 */
  function plan(c, official) {
    const r = c.hs.role, pit = c.player.role === 'pitcher'; if (official && banned(c)) return { start: false, inn: 99, margin: 99, why: `전학생 출전 제한 기간입니다. ${md(c.hs.ban).m}월 ${md(c.hs.ban).d}일까지 공식 경기에 나설 수 없습니다.` }; if (c.body.fat >= 70) return { start: false, inn: 99, margin: 99, why: '피로가 심해 오늘은 쉬는 날입니다.' };
    const w = seat(c.hs, c.player.two); if (w) { if (c.body.fat < 45 && (w.p || !official)) return { start: true, pit: 1 }; if (w.b === 2) return { start: true }; if (!official) return { start: false, inn: w.b ? 5 : 7, margin: 0 }; return w.b ? { start: false, inn: 6, margin: 0 } : { start: false, inn: 7, margin: 5 }; } if (r === 2) return { start: true };
    if (!official) return { start: false, inn: r ? 5 : 7, margin: 0 }; return r ? { start: false, inn: pit ? 7 : 6, margin: pit ? 2 : 0 } : { start: false, inn: 7, margin: 5 };
  }
  /* ── 전학 ── 여름 대회가 끝난 8월과 대회가 없는 겨울에, 고교 3년 동안 두 번까지 옮길 수 있다 */
  const banned = c => c.hs.ban != null && now(c) <= c.hs.ban, MOVES = 2;
  function moveState(c) {
    const K = c.hs.cups, m = c.date.month, y = c.date.year, live = Object.values(K).some(C => C && C.state === 'live' && C.round > 0), n = (c.hs.moves || []).length; if (!c.tryout.official || c.stage !== 'high') return { ok: false, why: '입단 테스트를 마친 뒤에 할 수 있습니다.' };
    if (n >= MOVES) return { ok: false, why: '전학은 고교 3년 동안 두 번까지만 할 수 있습니다.' }; if (c.game) return { ok: false, why: '진행 중인 경기를 마친 뒤에 할 수 있습니다.' }; if (banned(c)) return { ok: false, why: '전학생 출전 제한 기간에는 다시 옮길 수 없습니다.' };
    const summer = m === 8 && K.summer && K.summer.state !== 'live' && !live, winter = (m === 12 || m <= 2) && !live; if (y >= 3 && (winter || summer)) return { ok: false, why: '3학년 여름 이후에는 전학할 수 없습니다.' };
    return summer || winter ? { ok: true, when: summer ? 'summer' : 'winter', left: MOVES - n } : { ok: false, why: '전학은 여름 전국대회가 끝난 8월과 겨울(12~2월)에만 할 수 있습니다.' };
  }
  /* 학교마다 나를 어떻게 보는지. 새 감독은 능력만으로 판단한다. */
  function offers(c) {
    const p = c.player, look = (id, pit) => { const r = rivalOf(c, pit, id), my = OP.player.overall(p.two && pit ? 'SP' : p.pos, p.stats) + c.hs.scout * .03, d = my - ovr(r) - (r.grade === 3 ? 1 : 0); return { r, d }; };
    return REGION.filter(id => id !== c.team.id).map(id => { const a = p.two ? [look(id, false), look(id, true)].sort((x, y) => y.d - x.d)[0] : look(id), need = -13 + Math.max(0, OP.game.rating(id, c).bat + OP.game.rating(id, c).pit - 100) * .2; return { id, rival: a.r, role: a.d >= 0 ? 2 : a.d >= -7 ? 1 : 0, ok: a.d >= need }; });
  }
  function banUntil(c, when) { return when === 'summer' ? serial(c.date.year, 11, 30) : DEF.spring.dates(c.date.year + (c.date.month < 3 || c.date.month === 12 ? 1 : 0))[1]; }
  function transfer(c, id, free) {
    const st = moveState(c), s = OP.SCHOOLS.find(x => x.id === id); if (!st.ok || !s || id === c.team.id) return false; const from = c.team.name, S = c.seasons[c.date.year - 1]; (c.hs.moves || (c.hs.moves = [])).push({ year: c.date.year, month: c.date.month, from: c.team.id, to: id });
    c.team = { id: s.id, name: s.name, mark: s.mark, level: 'high' }; Object.assign(c.player.look, { main: s.main, trim: s.trim, base: s.base }); if (S && st.when === 'summer' && !String(S.team).split('→').includes(s.name)) S.team = `${S.team}→${s.name}`;
    c.hs.ban = free ? null : banUntil(c, st.when); c.coach.trust = clamp(42 + c.hs.scout * .12, 40, 55); c.hs.form = 0; c.hs.role = 0; c.hs.rb = c.hs.rp = 0; review(c, true); c.hs.news = []; news(c, `${from}를 떠나 ${s.name}로 전학했다`, true); return true;
  }
  const interest = c => { const s = c.hs.scout; return s >= 80 ? '여러 구단이 집중적으로 지켜보고 있습니다' : s >= 55 ? '몇몇 구단이 눈여겨보고 있습니다' : s >= 30 ? '스카우트의 수첩에 이름이 올랐습니다' : s >= 12 ? '경기장에서 스카우트가 이름을 물어봤습니다' : '아직 관심을 보인 구단이 없습니다'; };
  return { seat, markG, banned, moveState, offers, banUntil, transfer, ROLES, REGION, DEF, ovr, mark, ensure, next, today, table, roundName, rivalOf, judge, review, word, result, practice, daily, trained, plan, season, interest, teamOf, md, now, serial };
})();
