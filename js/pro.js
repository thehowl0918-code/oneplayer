/* pro.js — 고교 이후: 신인 드래프트, 대학·독립리그, 프로 2군과 1군, 정규 시즌과 포스트시즌. 화면과 무관하다.
   c.stage: high → (univ | indie) → pro, 또는 retired. c.lg에 지금 뛰는 리그의 상태를 둔다. */
window.OP = window.OP || {};

/* 가상의 프로 10개 구단 */
OP.CLUBS = [
  ['gemini', '제미니스', '서울', 'G', '#a3123f', '#1c1c1f', '#ffffff', 'pin', '별자리 쌍둥이를 내건 도시의 인기 구단'], ['grizzly', '그리즐리스', '서울', 'B', '#16264a', '#c8202f', '#ffffff', 'plain', '끈질긴 뒷심으로 이름난 전통의 강호'], ['guardian', '가디언즈', '서울', 'D', '#6e1a2e', '#c9a227', '#ffffff', 'plain', '젊은 유망주를 키워 내는 돔구장의 팀'],
  ['corsair', '코르세어스', '인천', 'C', '#c8202f', '#f2b632', '#ffffff', 'plain', '항구 도시의 홈런 군단'], ['mages', '메이지스', '수원', 'M', '#1b1b1f', '#d8232a', '#ffffff', 'raglan', '마운드의 마법으로 이기는 막내급 구단'], ['falcons', '팰컨스', '대전', 'F', '#f06a1d', '#1f2a44', '#ffffff', 'plain', '지고 있어도 떠나지 않는 팬들의 팀'],
  ['panthers', '팬서스', '대구', 'P', '#1e5bb8', '#8d99a6', '#ffffff', 'plain', '우승의 기억을 품은 푸른 맹수'], ['titans', '타이탄스', '부산', 'T', '#0b4f6c', '#e0402f', '#ffffff', 'plain', '바닷가 야구 도시의 뜨거운 응원'], ['jaguars', '재규어스', '광주', 'J', '#d8172a', '#101014', '#ffffff', 'plain', '가장 많은 우승 깃발을 가진 명문'], ['rex', '렉스', '창원', 'X', '#17806d', '#c7a35a', '#ffffff', 'plain', '화석처럼 단단한 데이터 야구']
].map(a => ({ id: a[0], name: a[1], city: a[2], mark: a[3], main: a[4], trim: a[5], base: a[6], pattern: a[7], motto: a[8], full: `${a[2]} ${a[1]}` }));
OP.UNIVS = [['hansol', '한솔대', '한', '#1d6b52', '#14302a'], ['cheongma', '청마대', '청', '#2458b0', '#101f45'], ['neoul', '너울대', '너', '#157f9c', '#0c3340'], ['dongnyeok', '동녘대', '동', '#c2362f', '#2a1414'], ['bareun', '바른대', '바', '#3a3f55', '#14161f'], ['onnuri', '온누리대', '온', '#7a3aa0', '#2a1440'], ['saeteo', '새터대', '터', '#b8741d', '#38220a'], ['neulpureun', '늘푸른대', '늘', '#3d8a3a', '#17330f']].map(a => ({ id: a[0], name: a[1], full: a[1], mark: a[2], main: a[3], trim: a[4], base: '#ffffff' }));
OP.INDIES = [['challengers', '챌린저스', 'C', '#d2452e', '#20242e'], ['underdogs', '언더독스', 'U', '#2b2e38', '#d9a02e'], ['breakers', '브레이커스', 'K', '#2f6fb0', '#14243a'], ['retries', '리트라이즈', 'R', '#2c8a62', '#10301f'], ['secondwind', '세컨드윈드', 'S', '#6a4aa8', '#1f1638'], ['lastinning', '라스트이닝', 'L', '#a8332f', '#1c1c22']].map(a => ({ id: a[0], name: a[1], full: a[1], mark: a[2], main: a[3], trim: a[4], base: '#ffffff' }));
/* 해외 리그의 가상 구단 */
OP.MLB = [['us-ny', '모나크스', '뉴욕', 'N', '#14284f', '#c3c9d1'], ['us-la', '웨이브스', '로스앤젤레스', 'W', '#1f5fae', '#f1c9a0'], ['us-sf', '포그혼스', '샌프란시스코', 'H', '#1a1a1d', '#e8722a'], ['us-ch', '스틸독스', '시카고', 'S', '#7a1f2b', '#c9cdd3'], ['us-bo', '하버마스터스', '보스턴', 'B', '#a5202c', '#152a4a'], ['us-sd', '선차저스', '샌디에이고', 'C', '#4a3222', '#e9b93a'], ['us-te', '론스타즈', '텍사스', 'L', '#0f3a7d', '#c4232c'], ['us-se', '오르카스', '시애틀', 'O', '#0d4f55', '#a9c3c4'], ['us-at', '파이어버즈', '애틀랜타', 'F', '#b22a2a', '#e8c14a'], ['us-to', '노던라이츠', '토론토', 'T', '#1d4fa8', '#7fd0c8']].map(a => ({ id: a[0], name: a[1], city: a[2], mark: a[3], main: a[4], trim: a[5], base: '#ffffff', pattern: 'plain', full: `${a[2]} ${a[1]}` }));
OP.NPB = [['jp-to', '라이초스', '도쿄', 'R', '#e86a1f', '#1a1a1c'], ['jp-os', '호랑가시', '오사카', 'H', '#e3b81f', '#1a1a1c'], ['jp-fu', '세이류', '후쿠오카', 'S', '#d9a514', '#202024'], ['jp-na', '긴샤치', '나고야', 'G', '#1f4f9c', '#c9cfd8'], ['jp-yo', '미나토스', '요코하마', 'M', '#1a5fb5', '#dfe6ee'], ['jp-hi', '모미지스', '히로시마', 'M', '#c2242e', '#ffffff'], ['jp-sa', '유키구마', '삿포로', 'Y', '#2c6f9e', '#d6dde2'], ['jp-se', '다테즈', '센다이', 'D', '#7c1832', '#d9c27a'], ['jp-ch', '우미네코', '지바', 'U', '#22252c', '#b9bec7'], ['jp-ko', '고시엔즈', '고베', 'K', '#16365f', '#d3a23c']].map(a => ({ id: a[0], name: a[1], city: a[2], mark: a[3], main: a[4], trim: a[5], base: '#ffffff', pattern: 'plain', full: `${a[2]} ${a[1]}` }));
OP.FOLK = {
  mlb: ['마이크 잭 라이언 카일 브라이스 타일러 코디 오스틴 딜런 루크 네이선 콜 트레버 조던 이선 카를로스 호세 루이스 라파엘 후안 페드로 미겔 디에고 앙헬 헥터'.split(' '), '카터 메이슨 파커 헌터 콜먼 브룩스 하퍼 웰스 도슨 그랜트 프라이스 웨버 라슨 케이시 바넷 로하스 카브레라 페냐 소사 바에스 아코스타 두란 비야르 세구라 코르테스 폰세 키어런 핸슨 매덕스 셰퍼드'.split(' ')],
  npb: ['유키 쇼타 다이키 하루토 렌 고세이 다쿠미 유마 소라 겐타 료 슌 가이토 히로키 나오키 도모야 신지 마사키 가즈야 요스케'.split(' '), '사토 스즈키 다카하시 다나카 이토 와타나베 야마모토 나카무라 고바야시 가토 요시다 야마다 사사키 마쓰이 이노우에 기무라 시미즈 야마자키 하야시 모리 아베 이케다 하시모토 이시카와 오가와 후지타'.split(' ')]
};
{ const old = OP.schoolById; OP.schoolById = id => old(id) || OP.CLUBS.concat(OP.UNIVS, OP.INDIES, OP.MLB, OP.NPB).find(s => s.id === id); }
OP.DRAFT = { rounds: 11, ageLimit: 25, minPay: 3000 };

OP.pro = (() => {
  const { clamp, gauss, pick, rng } = OP.util, H = OP.hs, FIELD = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'], DAY = 864e5;
  const KIND = {
    pro: { name: '프로', teams: () => OP.CLUBS, games: 144, base: 60, sd: 4.6, ages: [21, 35], start: [3, 28], days: [0, 2, 3, 4, 5, 6], series: 3, xp: .48, fat: .42, low: 52, lowAge: [19, 27], lv: ['2군', '1군'], tag: '프로', champ: '한국시리즈', rounds: ['와일드카드 결정전', '준플레이오프', '플레이오프', '한국시리즈'], glove: '골든글러브' },
    mlb: { name: '미국', teams: () => OP.MLB, games: 162, base: 75, sd: 4.8, ages: [22, 35], start: [3, 28], days: [0, 2, 3, 4, 5, 6], series: 3, xp: .46, fat: .42, low: 59, lowAge: [19, 27], lv: ['마이너', '메이저'], tag: '미국 프로', champ: '월드시리즈', rounds: ['와일드카드 시리즈', '디비전 시리즈', '리그 챔피언십', '월드시리즈'], glove: '골드글러브' },
    npb: { name: '일본', teams: () => OP.NPB, games: 143, base: 65, sd: 4.4, ages: [21, 35], start: [3, 28], days: [0, 2, 3, 4, 5, 6], series: 3, xp: .48, fat: .42, low: 54, lowAge: [19, 27], lv: ['2군', '1군'], tag: '일본 프로', champ: '일본시리즈', rounds: ['클라이맥스 첫 관문', '클라이맥스 퍼스트', '클라이맥스 파이널', '일본시리즈'], glove: '베스트나인' },
    univ: { name: '대학', teams: () => OP.UNIVS, games: 14, base: 48, sd: 4.2, ages: [19, 22], start: [4, 3], days: [6], series: 1, xp: .9, fat: .9, years: 4 },
    indie: { name: '독립리그', teams: () => OP.INDIES, games: 30, base: 50.5, sd: 4.2, ages: [20, 30], start: [4, 3], days: [3, 6], series: 1, xp: .6, fat: .8 }
  };
  const PROS = ['pro', 'mlb', 'npb'], lv = (c, l = c.lg.level) => KIND[c.stage].lv[l ? 1 : 0];
  const now = H.now, dow = s => new Date(s * DAY).getUTCDay(), K = c => KIND[c.stage], isPro = c => PROS.includes(c.stage), club = id => OP.schoolById(id);
  const avgPot = p => { const a = Object.values(p.pot); return a.reduce((x, y) => x + y, 0) / a.length; };

  /* ── 선수 만들기 ── */
  function person(pos, base, sd, ages, r, used) {
    const role = pos === 'DH' || OP.POSITIONS[pos].role === 'hitter' ? 'hitter' : 'pitcher', mod = pos === 'DH' ? { pow: 5, con: 2, def: -8 } : OP.POSITIONS[pos].mod, lv = base + gauss(r) * sd, st = {}, k = r(), two = pick(['SL', 'CU', 'SL'], r); let name, num; const F = used.nm; do name = F ? `${pick(F[0], r)} ${pick(F[1], r)}` : pick(OP.NAMES.last, r) + pick(OP.NAMES.first, r); while (used.has(name)); used.add(name); do num = 1 + Math.floor(r() * 98); while (used.has(num)); used.add(num);
    for (const s of OP.STATS[role]) st[s.id] = Math.round(clamp(lv + (mod[s.id] || 0) * .9 + gauss(r) * 4.5 - (s.id === 'def' || s.id === 'arm' ? 0 : 1), 25, 97)); const age = Math.round(ages[0] + r() * r() * (ages[1] - ages[0]) + r() * 3), P = { name, pos, num, age, stats: st, pot: Math.round(clamp(lv + 4 + r() * 16, 45, 95)), hand: role === 'hitter' ? (k < .6 ? 'R' : k < .93 ? 'L' : 'S') : k < .7 ? 'R' : 'L' };
    if (role === 'pitcher') { const c = v => Math.round(clamp(lv * .9 + v + gauss(r) * 5, 25, 97)); P.pitches = { FF: c(2), [two]: c(0) }; P.pitches[pick(['CH', 'FO', 'FT', 'SI', 'SP'], r)] = c(-6); } return P;
  }
  const PEN = ['SP', 'SP', 'SP', 'SP', 'SP', 'RP', 'RP', 'CP'];
  function squad(base, sd, ages, r = Math.random, me, nm) { const used = new Set(me ? [me.name, me.number] : []); used.nm = nm; const t = gauss(r) * 1.6; return { H: FIELD.map(p => person(p, base + t, sd, ages, r, used)), P: PEN.map((p, i) => person(p, base + t - (i < 5 ? i * .8 - 1.6 : 0), sd * .8, ages, r, used)) }; }
  const seeded = (s) => { let h = 11; for (const x of s) h = h * 31 + x.charCodeAt(0) >>> 0; return rng(h); };
  const minorOf = (c, id) => id === c.team.id ? c.lg.minor : squad(K(c).low, 4, K(c).lowAge, seeded(id + c.date.year + c.id), null, OP.FOLK[c.stage]);
  const farm = c => squad(K(c).low, 4, K(c).lowAge, Math.random, c.player, OP.FOLK[c.stage]);
  /* 경기에 나설 명단. 선발투수는 다섯 명이 돌아간다. */
  function roster(id, c) { if (OP.life.ntOn(c) && OP.life.ntToday(c)) return OP.life.ntRoster(id, c); const L = c.lg, T = isPro(c) && L.level === 0 && !L.post ? minorOf(c, id) : L.teams[id], sp = T.P.filter(p => p.pos === 'SP'); return { id, name: id === c.team.id && OP.life.serving(c) === 'sangmu' ? OP.life.ARMY.name : club(id).name, hitters: T.H, pitchers: [sp[L.g % sp.length], ...T.P.filter(p => p.pos === 'RP'), T.P.find(p => p.pos === 'CP')] }; }
  function power(T) { const m = (a, f) => a.reduce((s, p) => s + f(p.stats), 0) / a.length; return { off: m(T.H, s => s.con * .4 + s.pow * .32 + s.eye * .18 + s.run * .1), def: m(T.P, s => (s.vel + s.ctl + s.stf + s.brk) / 4) * .72 + m(T.H, s => s.def * .7 + s.arm * .3) * .28 }; }
  function quick(c, a, b, noTie) { const S = c.lg.str, run = (x, y) => { const l = Math.exp(-4.6 * Math.exp((S[x].off - S[y].def) / 40)); let k = 0, p = Math.random(); while (p > l && k < 18) { k++; p *= Math.random(); } return k; }, s = [run(a, b), run(b, a)]; if (s[0] === s[1] && (noTie || Math.random() > .12)) s[Math.random() < .5 ? 0 : 1]++; return s; }

  /* ── 시즌 준비 ── */
  function ratings(c) { const L = c.lg; L.str = {}; for (const id in L.teams) { const p = power(L.teams[id]); L.str[id] = { off: Math.round(p.off * 10) / 10, def: Math.round(p.def * 10) / 10 }; } }
  function aging(T, base, sd, ages, me, nm) {   // 해마다 성장·노쇠·은퇴
    const used = new Set(T.H.concat(T.P).flatMap(p => [p.name, p.num]).concat([me.name, me.number])); used.nm = nm;
    for (const k of ['H', 'P']) T[k] = T[k].map(p => { p.age++; if (p.rv && !Number.isFinite(p.pot)) p.pot = 75; const o = H.ovr(p), d = p.age <= 25 ? Math.min(3, Math.max(0, p.pot - o) * .28) : p.age <= 31 ? 0 : -(p.age - 31) * .55; for (const s in p.stats) p.stats[s] = Math.round(clamp(p.stats[s] + d + gauss() * 1.7, 25, 97)); const n = H.ovr(p); if (p.rv && p.age < 36) return p; if (p.age >= 40 || (p.age >= 34 && Math.random() < (p.age - 33) * .11) || n < base - sd * 2.1) return person(p.pos, base - 1.5, sd, [19, Math.min(ages[1], 27)], Math.random, used); return p; });
  }
  function newSeason(c, first) {
    const D = K(c), y = c.date.year, L = c.lg, me = c.player; if (first || !L.teams) { L.teams = {}; D.teams().forEach(t => { L.teams[t.id] = squad(D.base, D.sd, D.ages, Math.random, t.id === c.team.id ? me : null, OP.FOLK[c.stage]); }); if (isPro(c)) L.minor = farm(c); L.top = 1; }
    else { for (const id in L.teams) aging(L.teams[id], D.base, D.sd, D.ages, me, OP.FOLK[c.stage]); if (L.minor) aging(L.minor, D.low || 52, 4, D.lowAge || [19, 27], me, OP.FOLK[c.stage]); }
    ratings(c); Object.assign(L, { year: y, g: 0, over: false, post: null, table: {}, rank: 0, call: true, days1: 0, dg: 0, rec: [0, 0, 0] }); for (const id in L.teams) L.table[id] = [0, 0, 0];
    if (isPro(c)) { const d = up(c); L.level = d >= -6 && !OP.life.serving(c) ? 1 : 0; L.role = 0; review(c, true); if (!first || L.level) news(c, OP.life.serving(c) ? '군에서 새 시즌을 맞는다' : L.level ? `${lv(c)} 엔트리에 이름을 올리고 시즌을 맞는다` : `${lv(c)}에서 시즌을 준비한다`, true); } else { L.level = 1; L.role = 0; review(c, true); }
    c.seasons.forEach(s => { if (s && s.year !== y) s.games = s.games.slice(-3); }); season(c);
  }
  /* 새 소속으로 옮긴다. 이듬해 3월 2일부터 시작한다. */
  function begin(c, kind, teamId) {
    const was = c.stage, back = kind === 'pro' && c.lgk, moved = isPro(c); if (was === 'pro' && kind !== 'pro') c.lgk = c.lg;
    const t = club(teamId || pick(KIND[kind].teams()).id); if (c.stage === 'high' || !c.stage) { const h = c.hs; c.hs = { scout: h.scout, school: c.team.name }; } c.stage = kind; c.date = { year: c.date.year + 1, month: 3, day: 2 }; c.player.age++; c.team = { id: t.id, name: t.name, full: t.full, mark: t.mark, level: kind }; Object.assign(c.player.look, { main: t.main, trim: t.trim, base: t.base, pattern: t.pattern || 'plain' });
    const fo = (c.lg && c.lg.focus) || ''; if (moved) OP.life.spring(c); if (back) { c.lg = c.lgk; delete c.lgk; Object.assign(c.lg, { n: c.lg.n + 1, focus: fo, captain: 0, form: 0, news: [] }); c.lg.minor = farm(c); } else { c.lg = { n: 1, level: 1, role: 0, form: 0, news: [], focus: fo }; if (c.lgk) ageHome(c); } c.coach.trust = 50; c.game = null; Object.assign(c.body, { fat: 0, cond: 60 }); newSeason(c, !back); c.log.push({ at: OP.growth.label(c), text: PROS.includes(kind) ? `${t.full} 입단` : kind === 'univ' ? `${t.name} 야구부 진학` : `독립리그 ${t.name} 입단` }); return c;
  }
  /* 해외에 있는 동안에도 국내 리그의 선수들은 나이를 먹는다 */
  function ageHome(c) { const D = KIND.pro; for (const id in c.lgk.teams) aging(c.lgk.teams[id], D.base, D.sd, D.ages, c.player); }
  function nextYear(c) { OP.life.spring(c); if (c.lgk) ageHome(c); c.lg.n++; newSeason(c, false); if (c.life.fade) news(c, `세월이 느껴진다: ${c.life.fade.text}`, true); c.log.push({ at: OP.growth.label(c), text: c.stage === 'univ' ? `대학 ${c.lg.n}학년 진급` : `${KIND[c.stage].name} ${c.lg.n}번째 시즌` }); }
  const seasonLabel = c => c.stage === 'univ' ? `대학 ${c.lg.n}학년` : c.stage === 'indie' ? `독립 ${c.lg.n}년 차` : `${K(c).tag} ${c.lg.n}년 차`;
  function season(c) { const i = c.date.year - 1; return c.seasons[i] || (c.seasons[i] = { year: c.date.year, kind: c.stage, label: seasonLabel(c), team: c.team.name, w: 0, l: 0, d: 0, total: OP.game.blank(c.player.role), minor: isPro(c) ? { w: 0, l: 0, d: 0, total: OP.game.blank(c.player.role), games: [] } : null, games: [], cups: [] }); }
  const store = c => { const S = season(c); return isPro(c) && c.lg.level === 0 ? S.minor : S; };

  /* ── 출전 경쟁과 승강 ── */
  const mineOvr = c => c.player.two ? OP.two.value(c.player) : OP.player.overall(c.player.pos, c.player.stats), posIn = (c, pit) => c.player.two && pit ? 'SP' : c.player.pos, ovrIn = (c, pit) => OP.player.overall(posIn(c, pit), c.player.stats), foes = (c, T, pit = c.player.role === 'pitcher') => (pit ? T.P : T.H).filter(p => p.pos === posIn(c, pit)).sort((a, b) => H.ovr(a) - H.ovr(b));
  function judge(c, pit) {
    if (c.player.two && pit == null) { const a = judge(c, false), b = judge(c, true), x = a.diff >= b.diff ? a : b; return Object.assign({ bat: a, pit: b }, x); }
    const L = c.lg, low = isPro(c) && L.level === 0, r = foes(c, low ? L.minor : L.teams[c.team.id], pit)[0], my = ovrIn(c, pit) + L.form * 5 + (c.coach.trust - 50) * .08 + (low ? 4 : 0), his = H.ovr(r); return { my, his, diff: my - his, rival: r }; }
  /* 1군과의 거리. 0에 가까울수록 콜업이 가깝다. 불펜은 마무리가 아니어도 자리가 있고, 충분한 실력이면 백업으로 올라간다. */
  function up(c, pit) { if (c.player.two && pit == null) return Math.max(up(c, false), up(c, true)); const T = c.lg.teams[c.team.id], a = c.player.pos === 'CP' ? T.P.filter(p => p.pos !== 'SP') : foes(c, T, pit), far = c.stage !== 'pro', low = Math.max(Math.min(...a.map(H.ovr)), far ? K(c).base - 3 : 0) + (far ? 1 : 0), me = ovrIn(c, pit) + c.lg.form * 4 + (c.coach.trust - 50) * .05; return Math.max(me - low, me - K(c).base - .5); }
  function news(c, text, big) { const L = c.lg; L.news.push({ at: `${c.date.month}월 ${c.date.day}일`, text }); if (L.news.length > 12) L.news.shift(); if (big) c.log.push({ at: OP.growth.label(c), text }); if (c.log.length > 160) c.log.splice(1, c.log.length - 160); }
  function review(c, quiet) {
    const L = c.lg, was = [L.level, L.role]; const j = judge(c), u = [0, -7, 0], d = [0, -9, -2.5], walk = (n, x) => { while (n < 2 && x >= u[n + 1]) n++; while (n > 0 && x < d[n]) n--; return n; };
    if (j.bat) { L.rb = walk(quiet ? L.role : L.rb || 0, j.bat.diff); L.rp = walk(quiet ? L.role : L.rp || 0, j.pit.diff); L.role = Math.max(L.rb, L.rp); } else L.role = walk(L.role, j.diff); const n = L.role;
    if (isPro(c) && !quiet && !L.over && !OP.life.serving(c)) { const k = up(c); if (L.level === 0 && L.g >= 12 && k >= -6.5) { L.level = 1; L.role = 0; review(c, true); L.role = Math.max(1, L.role); news(c, `${lv(c)}의 부름을 받았다`, true); if (!L.debut) { L.debut = 1; } return 1; } if (L.level === 1 && L.role === 0 && k < -11 && L.g < 130) { L.level = 0; L.role = 1; review(c, true); news(c, `${lv(c)}로 내려가 재정비한다`.replace('군로', '군으로'), true); return -1; } }
    if (!quiet && n !== was[1]) news(c, n > was[1] ? (n === 2 ? '주전 자리를 차지했다' : '백업으로 올라섰다') : n ? '주전에서 백업으로 밀렸다' : '벤치로 밀렸다', true); return n - was[1];
  }
  function word(c) {
    const j = judge(c), L = c.lg, r = j.rival.name; if (OP.life.serving(c)) return OP.life.serving(c) === 'sangmu' ? '“여기서도 야구는 계속된다. 몸 건강히 기량을 지켜라.”' : '“건강하게 다녀와라. 자리는 돌아와서 다시 따내면 된다.”'; if (isPro(c) && L.level === 0) return up(c) > -9 ? `“${lv(c, 1)}에서 연락이 올 때가 됐다. 준비하고 있어라.”` : L.role === 2 ? `“${lv(c, 0)}에서는 계속 내보낸다. 결과로 ${lv(c, 1)} 문을 두드려 봐.”` : `“${r}부터 넘어서자. 여기서 자리를 잡는 게 먼저다.”`;
    if (L.role === 2) return L.form < -.35 ? '“주전이라고 안심할 때가 아니야. 흐름을 바꿔 보자.”' : j.diff > 6 ? '“이 자리는 네 것이다. 팀의 중심이 되어 줘.”' : `“믿고 맡긴다. 다만 ${r}도 기회를 노리고 있어.”`; return L.role ? `“${r}와의 차이는 크지 않다. 나갈 때마다 보여 줘라.”` : '“벤치에서도 배울 건 많다. 기회는 갑자기 온다.”';
  }
  /* 다음 경기에서의 쓰임새 */
  function plan(c) { const r = c.lg.role, pit = c.player.role === 'pitcher'; if (OP.life.hurt(c)) return { start: false, inn: 99, margin: 99, why: '부상으로 쉬고 있습니다.' }; const w = H.seat(c.lg, c.player.two); if (c.life.ban > 0 && !OP.life.ntToday(c)) return { start: false, inn: 99, margin: 99, why: `징계로 ${c.life.ban}경기 더 나설 수 없습니다.` }; if (OP.life.ntToday(c)) return w && c.body.fat < 40 && c.life.nt.i % 2 === 0 ? { start: true, pit: 1 } : { start: true }; if (c.body.fat >= 70) return { start: false, inn: 99, margin: 99, why: '피로가 심해 오늘은 쉬는 날입니다.' };
    if (w) { const f = c.body.fat, g = c.lg.g, on = c.lg.post ? w.p === 2 && f < 38 : !isPro(c) ? f < 45 && (w.p === 2 || g % 2 === 0) : f < 60 && (w.p > 0 || !c.lg.level) && g % (w.p === 2 ? 6 : 12) === 2; if (on) return { start: true, pit: 1 }; return w.b === 2 ? { start: true } : w.b ? { start: false, inn: 6, margin: 0 } : { start: false, inn: 7, margin: 3 }; }
    if (r === 2) return { start: true }; return r ? { start: false, inn: pit ? 6 : 6, margin: 0 } : { start: false, inn: 7, margin: 3 }; }

  /* ── 일정 ── */
  const first = c => H.serial(c.date.year, ...K(c).start), playDay = (c, s) => s >= first(c) && K(c).days.includes(dow(s));
  function pairs(c, g) { const D = K(c), t = D.teams().map(x => x.id), n = t.length - 1, r = Math.floor(g / D.series) % n, a = [t[0]].concat(t.slice(1).map((_, i) => t[1 + (i + r) % n])), o = []; for (let i = 0; i < t.length / 2; i++) o.push([a[i], a[t.length - 1 - i]]); return o; }
  const foeOf = (c, g) => { const x = pairs(c, g).find(q => q.includes(c.team.id)); return x[0] === c.team.id ? x[1] : x[0]; };
  function starts(c) { const L = c.lg, p = c.player.pos; if (c.body.fat >= 70 || OP.life.hurt(c) || c.life.ban > 0) return false; if (c.player.role === 'hitter') return true; if (L.post) return p === 'SP' && L.role === 2 ? c.body.fat < 40 : c.body.fat < 55; if (p === 'SP' && L.role === 2) return !isPro(c) || L.g % 5 === 2; return !!L.call; }
  function today(c) {
    const L = c.lg; if (!L || !L.teams || c.stage === 'retired') return null; const nt = OP.life.ntToday(c); if (nt) return nt; const s = now(c), P = L.post; if (P) return P.on <= s && P.s && [P.s.a, P.s.b].includes(c.team.id) && L.level ? { key: 'post', on: s, left: 0, opp: P.s.a === c.team.id ? P.s.b : P.s.a, label: `${rounds(c)[P.round]} ${P.s.wa + P.s.wb + 1 - (P.round ? 0 : 1)}차전`, plays: starts(c) } : null;
    if (L.over || L.year !== c.date.year || c.date.month < 3 || !playDay(c, s)) return null; return { key: 'lg', on: s, left: 0, opp: foeOf(c, L.g), label: `${isPro(c) ? (L.level ? '정규 시즌' : `${lv(c)} 리그`) : K(c).name === '대학' ? '대학 리그' : '독립리그'} ${L.g + 1}번째 경기`, plays: starts(c) };
  }
  /* 다음 경기까지 남은 날 */
  function next(c) { const L = c.lg; if (!L || !L.teams || L.over || L.year !== c.date.year || c.date.month < 3) return null; let s = now(c); for (let i = 0; i < 60; i++) if (playDay(c, s + i)) return { left: i, date: H.md(s + i), opp: foeOf(c, L.g) }; return null; }
  const season1 = c => !!(c.lg && c.lg.teams && !c.lg.over && c.lg.year === c.date.year && c.date.month >= 3 && now(c) >= first(c));

  function tick(c, mine) {   // 오늘 열린 모든 경기를 순위표에 넣는다
    const L = c.lg, me = c.team.id, top = !isPro(c) || L.level === 1; if (c.life.ban > 0) c.life.ban--; for (const [a, b] of pairs(c, L.g)) { const s = mine && top && (a === me || b === me) ? (a === me ? mine : [mine[1], mine[0]]) : quick(c, a, b), i = s[0] > s[1] ? 0 : s[0] < s[1] ? 1 : 2; L.table[a][i]++; L.table[b][i === 2 ? 2 : 1 - i]++; }
    if (++L.g >= K(c).games) finish(c);
  }
  const table = c => Object.keys(c.lg.table).map(id => { const [w, l, d] = c.lg.table[id]; return { id, w, l, d, pct: w + l ? w / (w + l) : 0 }; }).sort((a, b) => b.pct - a.pct || b.w - a.w);

  /* 내가 관련된 경기의 결과 */
  function result(c, G) {
    if (G.cup && G.cup.key === 'nt') return OP.life.ntResult(c, G);
    const L = c.lg, S = store(c), sc = OP.game.score(G), mine = [sc[1], sc[0]], played = OP.game.played(G), text = [], n0 = L.news.length, last = L.news[L.news.length - 1]; const wasPost = !!L.post;
    if (wasPost) { const Q = season(c); if (!Q.post) Q.post = { w: 0, l: 0, d: 0, total: OP.game.blank(G.role), games: [] }; OP.game.record(c, G, Q.post); } else OP.game.record(c, G, S);
    if (played) { const s = H.markG(G), k = isPro(c) ? .13 : .3; L.form = clamp(L.form * (1 - k * .8) + s * k, -1, 1); c.coach.trust = clamp(c.coach.trust + s * (isPro(c) ? .9 : 3) * (wasPost ? 3 : 1), 0, 100); if (!isPro(c) && c.hs) c.hs.scout = clamp(c.hs.scout + (s > .15 ? s * 4 : s), 0, 100); if (isPro(c) && L.level && !L.seen) { L.seen = 1; c.log.push({ at: OP.growth.label(c), text: `${lv(c)} 데뷔전: ${OP.game.gameText(G)}` }); text.push(`${lv(c)} 데뷔전을 치렀다`); } }
    if (played && isPro(c) && !wasPost && L.level) text.push(...OP.life.marks(c)); if (wasPost) advance(c, mine, text); else tick(c, mine); const l2 = L.news[L.news.length - 1]; if (l2 && l2 !== last) text.push(l2.text); return { text, total: wasPost ? season(c).post.total : S.total, alt: (wasPost ? season(c).post : S).alt };
  }

  /* ── 리그 개인 성적 ── 다른 구단 선수는 능력치로 계산한 시즌 성적을 쓴다 */
  function est(p, g, y, base = 60) {   // base: 그 리그의 평균. 성적은 리그 안에서의 상대적인 실력으로 정해진다
    const r = seeded(p.name + p.num + y), n = () => gauss(r), z = base - 60, s = z ? Object.fromEntries(Object.entries(p.stats).map(([k, v]) => [k, v - z])) : p.stats; if (s.con != null) { const pa = Math.round(g * (3.9 + r() * .3)), bb = Math.round(pa * clamp(.085 + (s.eye - 60) * .0018, .03, .17)), ab = Math.max(1, pa - bb), avg = clamp(.272 + (s.con - 60) * .0021 + (s.pow - 60) * .0024 + n() * .016, .18, .38), h = Math.round(ab * avg), hr = Math.round(ab * clamp(.019 + (s.pow - 60) * .0016 + n() * .004, .001, .1)); return { ab, h, avg: h / ab, hr, rbi: Math.round(hr * 1.7 + h * .24), sb: Math.round(g * clamp((s.run - 58) * .012 + n() * .03, 0, .5)), ops: (h + bb) / pa + (h * 1.28 + hr * 2.7) / ab }; }
    const o = H.ovr(p) - z, cp = p.pos === 'CP', sp = p.pos === 'SP', ip = sp ? g / 5 * clamp(5.4 + (s.sta - 60) * .03, 4, 7) : g * .4, era = clamp(4.45 - (o - 60) * .11 + n() * .5, 1.6, 8); return { ip, era, w: sp ? Math.round(g / 5 * clamp(.38 + (4.35 - era) * .08, .1, .75)) : Math.round(g * .03), so: Math.round(ip * clamp(.82 + (s.stf + s.brk - 120) * .009 + n() * .06, .4, 1.6)), sv: cp ? Math.round(g * clamp(.2 + (o - 60) * .006, .05, .32)) : 0 };
  }
  const CAT = { hitter: [['avg', '타율', 1], ['hr', '홈런', 1], ['rbi', '타점', 1], ['sb', '도루', 1], ['ops', 'OPS', 1]], pitcher: [['era', '평균자책점', -1], ['w', '다승', 1], ['so', '탈삼진', 1], ['sv', '세이브', 1]] };
  function myLine(c, r = c.player.role) { const g = c.lg.g, S = season(c), t = r === c.player.role ? S.total : S.alt || OP.game.blank(r); if (r === 'hitter') return t.pa ? { ab: t.ab, avg: t.ab ? t.h / t.ab : 0, hr: t.hr, rbi: t.rbi, sb: t.sb, ops: (t.h + t.bb) / Math.max(1, t.ab + t.bb + t.sf) + (t.h + t.d + 2 * t.t + 3 * t.hr) / Math.max(1, t.ab), full: t.pa >= g * 3.1 } : null; return t.o ? { ip: t.o / 3, era: t.er * 27 / t.o, w: t.w, so: t.k, sv: t.s, full: t.o / 3 >= g } : null; }
  function leaders(c, role = c.player.role, top = 5) {
    const L = c.lg, g = L.g, all = [], plays = c.player.two || c.player.role === role, w = H.seat(L, c.player.two); if (!g) return []; for (const id in L.teams) (role === 'hitter' ? L.teams[id].H : L.teams[id].P).forEach(p => { if (id === c.team.id && plays && (!w || w[role === 'hitter' ? 'b' : 'p'] === 2) && L.role === 2 && L.level && p === foes(c, L.teams[id], role === 'pitcher')[0]) return; all.push(Object.assign(est(p, g, L.year, K(c).base), { name: p.name, team: club(id).name, full: role === 'hitter' || p.pos === 'SP' })); }); const m = plays ? myLine(c, role) : null; if (m) all.push(Object.assign(m, { name: c.player.name, team: c.team.name, me: 1 }));
    return CAT[role].map(([k, name, s]) => ({ k, name, list: all.filter(x => (k === 'avg' || k === 'ops' || k === 'era') ? x.full : true).sort((a, b) => (b[k] - a[k]) * s).slice(0, top) }));
  }

  /* ── 시즌 마무리와 포스트시즌 ── */
  const rounds = c => K(c).rounds || KIND.pro.rounds, NEED = [2, 2, 2, 3];
  /* 두 쪽 가운데 하나라도 기준을 넘는가 */
  const good = (c, ops, era) => OP.two.roles(c.player).some(r => { const m = myLine(c, r), g = c.lg.g; return !!m && (!c.player.two || (r === 'hitter' ? m.ab >= g * 2 : m.ip >= g * .5)) && (r === 'hitter' ? m.ops >= ops : m.era <= era); });
  function finish(c) {
    const L = c.lg, S = season(c), T = table(c), r = T.findIndex(t => t.id === c.team.id) + 1; L.over = true; L.rank = r; S.cups.push({ name: isPro(c) ? '정규 시즌' : K(c).name === '대학' ? '대학 리그' : '독립리그', result: r === 1 ? '우승' : `${r}위` }); news(c, `${c.team.name}, 정규 시즌 ${r}위로 마감`, true);
    if (r === 1) c.awards.push({ year: c.date.year, label: seasonLabel(c), name: `${isPro(c) ? '정규 시즌' : K(c).name + ' 리그'} 우승` });
    for (const x of [].concat(...OP.two.roles(c.player).map(r => leaders(c, r, 1)))) if (x.list[0] && x.list[0].me && (x.k !== 'ops')) { const nm = { avg: '타율왕', hr: '홈런왕', rbi: '타점왕', sb: '도루왕', era: '평균자책점 1위', w: '다승왕', so: '탈삼진왕', sv: '세이브왕' }[x.k]; if (x.list[0][x.k] > 0) { c.awards.push({ year: c.date.year, label: seasonLabel(c), name: nm }); news(c, `${nm}에 올랐다`, true); if (c.hs && !isPro(c)) c.hs.scout = clamp(c.hs.scout + 8, 0, 100); } }
    if (isPro(c)) { const m = myLine(c) || c.player.two && myLine(c, 'pitcher'); if (L.level && m && !L.rookie && !(c.stage === 'pro' && c.seasons.some(s => s && s.year < c.date.year && ['mlb', 'npb'].includes(s.kind))) && (c.player.two ? S.total.pa >= 300 || (S.alt && S.alt.o >= 250) : c.player.role === 'hitter' ? S.total.pa >= 300 : S.total.o >= 330 || S.total.g >= 50)) { L.rookie = 1; if (good(c, .8, 3.6)) { c.awards.push({ year: c.date.year, label: seasonLabel(c), name: '신인왕' }); news(c, '신인왕으로 뽑혔다', true); } }
      OP.life.wrap(c);
      const s = T.slice(0, 5).map(t => t.id); L.post = { seeds: s, round: 0, on: H.serial(c.date.year, 10, 3), s: { a: s[3], b: s[4], wa: 1, wb: 0 }, log: [] }; }
  }
  function advance(c, mine, text) {   // 시리즈 한 경기를 반영한다. mine이 없으면 계산으로 정한다.
    const L = c.lg, P = L.post, s = P.s, me = c.team.id; let r = mine ? (s.a === me ? mine.slice() : [mine[1], mine[0]]) : quick(c, s.a, s.b, true); if (r[0] === r[1]) { r[Math.random() < .5 ? 0 : 1]++; if (text) text.push('승부를 가리지 못해 서스펜디드 끝에 결판이 났다'); } r[0] > r[1] ? s.wa++ : s.wb++; P.on = now(c) + 2;
    if (s.wa < NEED[P.round] && s.wb < NEED[P.round]) return false; const w = s.wa > s.wb ? s.a : s.b, l = w === s.a ? s.b : s.a, base = P.round ? 0 : 1; P.log.push({ round: P.round, a: s.a, b: s.b, wa: s.wa - base, wb: s.wb, win: w }); const S = season(c);
    if (l === me) { S.cups.push({ name: '포스트시즌', result: P.round === 3 ? '준우승' : `${rounds(c)[P.round]} 탈락` }); if (text) text.push(`${rounds(c)[P.round]}에서 시즌을 마쳤다`); }
    if (P.round === 3) { P.champ = w; P.s = null; if (w === me) { S.cups.push({ name: '포스트시즌', result: `${K(c).champ} 우승` }); if (L.level) { c.awards.push({ year: c.date.year, label: seasonLabel(c), name: `${K(c).champ} 우승` }); } news(c, `${K(c).champ} 우승`, true); if (text) text.push(`${K(c).champ} 우승을 차지했다`); } return true; }
    P.round++; P.s = { a: P.seeds[3 - P.round], b: w, wa: 0, wb: 0 }; P.on = now(c) + 3; if (w === me && text) text.push(`${rounds(c)[P.round]}에 진출했다`); return true;
  }

  /* ── 하루 보내기 ── */
  const focusOf = c => { const f = c.lg.focus, t = OP.TRAIN[f]; return t && OP.two.fits(c.player, t) ? f : c.player.two ? 'duo' : c.player.role === 'hitter' ? 'bat' : 'ctl'; };
  function daily(c) {
    const L = c.lg; if (!L || !L.teams) return; L.form *= .995; L.call = c.body.fat < 50 && Math.random() < (c.player.pos === 'SP' ? (L.role ? .4 : .2) : [.25, .45, .62][L.role]); if (L.year !== c.date.year) return; if (!L.over && dow(now(c)) === 1 && season1(c) && !OP.life.hurt(c)) review(c);
    if (isPro(c) && c.date.month === 7 && c.date.day === 10 && L.level && L.role === 2 && !L['as' + c.date.year]) { L['as' + c.date.year] = 1; if (good(c, .85, 3.3)) { c.awards.push({ year: c.date.year, label: seasonLabel(c), name: '올스타 선정' }); news(c, '올스타전에 선정되었다', true); } }
    const P = L.post; let n = 0; while (P && P.s && P.on <= now(c) && !today(c) && n++ < 9) advance(c, null, null);
  }
  /* 하루를 맡긴다: 경기가 있으면 치르고, 정한 훈련을 곁들인다 */
  function pass(c, R) {
    const Y = OP.growth, t = today(c), f = c.body.fat > 52 ? 'rest' : focusOf(c), pk = c.plan && c.plan.pick, L = c.lg, scale = { xp: K(c).xp, fat: K(c).fat }; let text = [];
    if (t && t.plays) { const G = OP.game.create(c, t.opp, { label: t.label, key: t.key }); let n = 0; while (!G.over && n++ < 900) OP.game.step(G); G.auto = 1; G.mine = 0; text = result(c, G).text; Y.drill(c, f, pk, .7, R); Y.game(c, G, scale, R); R.games = (R.games || 0) + 1; }
    else if (t) { const l0 = L.news[L.news.length - 1]; if (t.key === 'nt') text.push(...OP.life.ntSkip(c)); else if (t.key === 'post') advance(c, null, text); else tick(c, null); const l1 = L.news[L.news.length - 1]; if (l1 !== l0) text.push(l1.text); Y.drill(c, f, pk, 1, R); Y.day(c, [f === 'rest' ? 'rest' : f], pk, R); }
    else { const s = c.plan && c.plan.slots; Y.day(c, f === 'rest' ? ['rest', 'rest', 'rest'] : !isPro(c) && s && s.length === 3 ? s : [f, 'rest', f], pk, R); } return text;
  }
  /* 직접 뛴 경기의 마무리 */
  function close(c, G) { const D = K(c), news = result(c, G), R = OP.growth.report(); OP.growth.drill(c, c.body.fat > 52 ? 'rest' : focusOf(c), c.plan && c.plan.pick, .7, R); OP.growth.game(c, G, { xp: D.xp, fat: D.fat }, R); return { news, R }; }
  /* 여러 날을 맡긴다. 승강이나 시즌 종료 같은 큰일이 생기면 멈춘다. */
  const allSum = (c, alt) => { const t = OP.game.blank(alt ? OP.two.other(c.player.role) : c.player.role); c.seasons.forEach(s => { if (s) (alt ? [s.alt, s.minor && s.minor.alt] : [s.total, s.minor && s.minor.total]).forEach(x => { if (x) for (const k in t) t[k] += x[k] || 0; }); }); return t; };
  function run(c, days, long) {
    const L = c.lg, R = OP.growth.report(), S0 = allSum(c), A0 = allSum(c, 1), was = L.level, sv = OP.life.serving(c), out = [], over = L.over, p0 = !!(L.post && L.post.s); R.fat0 = c.body.fat; let i = 0; for (; i < days && !OP.growth.closed(c); i++) { out.push(...pass(c, R)); if (long) { if (OP.life.wait(c) || !OP.life.serving(c)) { i++; break; } continue; } if (OP.life.serving(c) !== sv || L.level !== was || L.over !== over || OP.life.wait(c) || (L.post && today(c)) || (p0 && !L.post.s)) { i++; break; } }
    const d = {}, S1 = allSum(c), e = {}, A1 = allSum(c, 1); for (const k in S0) d[k] = S1[k] - S0[k]; for (const k in A0) e[k] = A1[k] - A0[k]; return { R, days: i, line: d, alt: e, text: out, level: was };
  }

  /* ── 신인 드래프트 ── */
  function prospects(c) {
    const r = Math.random, F = OP.SCHOOLS.concat(OP.AWAY), pos = Object.keys(OP.POSITIONS), used = new Set([c.player.name]); return Array.from({ length: 165 }, () => { let name; do name = OP.player.randomName(); while (used.has(name)); used.add(name); const u = r() < .2; return { name, pos: r() < .46 ? pick(['SP', 'SP', 'SP', 'RP', 'CP']) : pick(pos.slice(0, 8)), from: (u ? pick(OP.UNIVS) : pick(F)).name, v: 52.6 + gauss() * 3.7 }; });
  }
  function value(c) { const o = mineOvr(c), L = c.stage === 'high' ? c.hs.form : c.lg.form; return o + (avgPot(c.player) - o) * .2 + c.hs.scout * .075 + L * 1.2 - Math.min(c.ageFree ? 2 : 99, Math.max(0, c.player.age - 18) * .55); }
  /* 구단마다 다르게 본 평가. 드래프트 해마다 고정된다. */
  function reports(c) { const v = value(c), r = seeded(c.id + 'd' + c.date.year); return OP.CLUBS.map(t => { const n = gauss(r) * 1.7, need = r() < .22 ? 1.6 : 0; return { id: t.id, n, need, est: v + n + need }; }); }
  const reportWord = e => e >= 60 ? '“첫 번째 순번에서 부르고 싶은 선수.”' : e >= 56.5 ? '“상위 라운드에서 놓치면 후회할 재목.”' : e >= 53.5 ? '“중간 순번이라면 망설이지 않겠다.”' : e >= 51 ? '“하위 라운드에서 남아 있다면 검토.”' : '“아직은 지명 명단에 올리기 어렵다.”';
  function draft(c) {
    const pool = prospects(c), me = { name: c.player.name, pos: c.player.pos, from: c.team.name, me: 1 }, rep = {}, ord = OP.CLUBS.map(t => t.id).sort(() => Math.random() - .5), picks = []; reports(c).forEach(x => { rep[x.id] = x.est; }); pool.forEach(p => { p.n = {}; }); pool.push(me);
    for (let i = 0; i < OP.DRAFT.rounds * 10; i++) { const rd = Math.floor(i / 10), t = rd % 2 ? ord[9 - i % 10] : ord[i % 10]; let b = null, bv = -1e9; for (const p of pool) { const v = p.me ? rep[t] : p.v + gauss() * .8; if (v > bv) { bv = v; b = p; } } pool.splice(pool.indexOf(b), 1); picks.push({ n: i + 1, round: rd + 1, club: t, name: b.name, pos: b.pos, from: b.from, me: b.me || 0 }); }
    const m = picks.find(p => p.me), D = { year: c.date.year, picks, mine: null }; if (m) { const R = m.round, bonus = R === 1 ? Math.round((52000 - m.n * 3400) / 1000) * 1000 : [0, 0, 15000, 10000, 8000, 7000, 6000, 5000, 4000, 4000, 3000, 3000][R]; D.mine = { club: m.club, n: m.n, round: R, bonus: c.ageFree ? 0 : bonus, pay: OP.DRAFT.minPay }; }
    else { const best = Object.keys(rep).sort((a, b) => rep[b] - rep[a])[0], line = pool.filter(p => !p.me).map(p => p.v).sort((a, b) => b - a)[5]; if (rep[best] >= line) D.mine = { club: best, dev: 1, bonus: 0, pay: OP.DRAFT.minPay }; }
    c.draft = D; if (c.lg) c.lg.tried = c.date.year; const t = D.mine && club(D.mine.club); c.log.push({ at: OP.growth.label(c), text: !t ? '신인 드래프트에서 지명받지 못함' : D.mine.dev ? `${t.full}의 육성선수 제안` : `신인 드래프트 ${D.mine.round}라운드 전체 ${D.mine.n}순위, ${t.full} 지명` }); return D;
  }
  function haggle(c) { const M = c.draft.mine; if (M.asked || M.dev || !M.bonus) return null; M.asked = 1; if (Math.random() < .35 + c.hs.scout * .004) { M.bonus = Math.round(M.bonus * 1.2 / 500) * 500; return true; } return false; }
  function sign(c) { const M = c.draft.mine; begin(c, 'pro', M.club); c.contract = { club: M.club, bonus: M.bonus, pay: M.pay, years: 1, from: c.date.year, round: M.round || 0, n: M.n || 0, dev: M.dev || 0 }; OP.life.signed(c); c.log.push({ at: OP.growth.label(c), text: `계약금 ${won(M.bonus)}, 연봉 ${won(M.pay)}에 계약` }); }
  const won = v => !v ? '없음' : v >= 10000 ? `${Math.floor(v / 10000)}억${v % 10000 ? ` ${(v % 10000).toLocaleString()}만` : ''} 원` : `${v.toLocaleString()}만 원`;
  /* 지명받지 못했을 때 고를 수 있는 길. 나이 제한을 넘기면 은퇴뿐이다. */
  const limit = c => c.ageFree || OP.DRAFT.ageLimit;
  function paths(c) { const a = c.player.age, out = []; if (a >= limit(c)) return ['retire']; if (c.stage === 'high') out.push('univ'); if (c.stage === 'univ' && c.lg.n < 4) out.push('stay'); if (c.stage === 'indie') out.push('stay'); else out.push('indie'); out.push('retire'); return out; }
  function retire(c, why) { c.retire = { age: c.player.age, year: c.date.year, why, from: c.stage }; c.log.push({ at: OP.growth.label(c), text: why === 'age' ? `만 ${c.player.age}세, 프로의 문을 넘지 못하고 은퇴` : '유니폼을 벗고 은퇴' }); c.stage = 'retired'; c.game = null; }

  /* 드래프트를 볼 때인가, 일정이 멈추는 때인가 */
  const draftDay = c => !OP.life.serving(c) && !(c.draftFrom > c.date.year) && c.date.month === 2 && c.date.day >= 28 && (c.stage === 'high' ? c.date.year >= 3 : c.stage === 'univ' ? c.lg.n >= 2 && c.lg.tried !== c.date.year : c.stage === 'indie' ? c.lg.tried !== c.date.year : false);
  const closed = c => c.stage === 'retired' || draftDay(c) || OP.life.due(c);
  /* 저장을 불러올 때 빠진 자리를 채운다 */
  function ensure(c) {
    if (c.stage === 'retired') return c; const L = c.lg, D = KIND[c.stage]; if (!Array.isArray(c.seasons)) c.seasons = []; if (!Array.isArray(c.awards)) c.awards = []; if (!c.hs) c.hs = { scout: 30 };
    const ok = L && L.teams && L.table && L.str && Array.isArray(L.news) && D.teams().every(t => L.teams[t.id] && L.teams[t.id].H.length === 9 && L.teams[t.id].P.length === 8 && L.table[t.id]) && (!isPro(c) || L.minor) && L.teams[c.team.id]; if (!ok) { if (!D.teams().some(t => t.id === c.team.id)) { const t = D.teams()[0]; c.team = { id: t.id, name: t.name, full: t.full, mark: t.mark, level: c.stage }; } c.lg = { n: L && L.n > 0 ? L.n : 1, level: 1, role: 0, form: 0, news: [], focus: '' }; newSeason(c, true); }
    /* 예전 저장의 미국 리그를 지금의 수준으로 끌어올린다 */
    if (c.stage === 'mlb' && !c.lg.top) { for (const id in c.lg.teams) for (const p of c.lg.teams[id].H.concat(c.lg.teams[id].P)) { for (const s in p.stats) p.stats[s] = Math.min(97, p.stats[s] + 8); if (p.pitches) for (const k in p.pitches) p.pitches[k] = Math.min(97, p.pitches[k] + 7); if (p.pot) p.pot = Math.min(97, p.pot + 6); } c.lg.top = 1; ratings(c); }
    return c;
  }
  const label = c => c.stage === 'retired' ? '출신 은퇴 선수' : `${c.stage === 'univ' ? `대학 ${c.lg.n}학년` : c.stage === 'indie' ? `독립리그 ${c.lg.n}년 차` : `${K(c).tag} ${c.lg.n}년 차`}`;
  return { PROS, lv, farm, limit, tick, playDay, seasonLabel, rounds, person, squad, ratings, review, KIND, club, roster, begin, nextYear, today, next, season1, first, table, leaders, judge, up, word, plan, result, close, pass, run, daily, focusOf, draft, reports, reportWord, haggle, sign, won, paths, retire, draftDay, closed, ensure, label, season, store, isPro, mineOvr, foes, value, myLine, est };
})();
