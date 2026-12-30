/* life.js — 장기 커리어: 연봉과 FA, 트레이드, 라이벌, 선택 이벤트, 부상, 국가대표, 노쇠, 은퇴와 평가. 화면과 무관하다.
   c.life에 상태를 둔다. 금액 단위는 만 원. */
window.OP = window.OP || {};

/* 국가대표 대회의 상대 */
OP.NATIONS = [
  ['jp', '일본', 'J', '#1b2a5e', '#c8202f', 71, '사토 다나카 스즈키 와타나베 이토 야마모토 나카무라 고바야시 가토 요시다 야마다 사사키 마쓰모토 이노우에 기무라 하야시 시미즈 모리 이케다 하시모토'],
  ['us', '미국', 'U', '#16325c', '#b3202c', 77, '스미스 존슨 윌리엄스 브라운 존스 밀러 데이비스 윌슨 앤더슨 테일러 무어 잭슨 화이트 해리스 클라크 루이스 워커 홀 앨런 영'],
  ['do', '도미니카', 'D', '#0f3b8c', '#c4202f', 75, '로드리게스 페레스 마르티네스 산체스 라미레스 크루스 플로레스 고메스 레예스 모랄레스 오르티스 구티에레스 차베스 라모스 멘도사 카스티요 바르가스 히메네스 메디나 산토스'],
  ['tw', '대만', 'T', '#14509a', '#e0e4ea', 64, '천하오 린웨이 황즈 장위 리밍 왕카이 우즈웨이 류쥔 차이청 양이 쉬런 정하오 셰원 궈룽 훙위 추카이 쩡런 랴오진 라이밍 저우청'],
  ['cu', '쿠바', 'C', '#a81e2c', '#1b3c84', 65, '가르시아 에르난데스 곤살레스 로페스 디아스 모레노 무뇨스 알바레스 로메로 나바로 토레스 도밍게스 바스케스 라모스 블랑코 몰리나 카스트로 오르테가 델가도 수아레스'],
  ['au', '호주', 'A', '#0c6b4a', '#e8b92e', 61, '켈리 라이언 머피 베넷 쿠퍼 리드 베일리 벨 그레이 왓슨 브룩스 우드 콜린스 스튜어트 모리스 로저스 쿡 모건 피터슨 하워드']
  , ['cn', '중국', 'C', '#c4202f', '#e9c22f', 60, '왕웨이 리창 장레이 류양 천타오 양판 자오쥔 황보 저우카이 우디 쉬펑 쑨하오 마롱 주린 후빈 궈펑 허위 가오샹 린펑 뤄지에'],
  ['hk', '홍콩', 'H', '#b0203a', '#ffffff', 45, '찬카이 웡호 청락 람윙 라우훙 호시우 렁만 추이파 입춘 쳉록 탕와이 초우밍 콩렁 푼싱 로킨 시우파 만호 웨이록 챈팍 량치']
].map(a => ({ id: 'nt-' + a[0], name: a[1], full: a[1], mark: a[2], main: a[3], trim: a[4], base: '#ffffff', lv: a[5], names: a[6].split(' ') }));
/* 아시안게임은 프로가 아닌 선수들이 주로 나온다 */
OP.AGLV = { 'nt-jp': 62, 'nt-tw': 60.5, 'nt-cn': 54, 'nt-hk': 44 };
{ const old = OP.schoolById; OP.schoolById = id => old(id) || OP.NATIONS.find(s => s.id === id); }

OP.life = (() => {
  const { clamp, gauss, pick, rng } = OP.util, H = OP.hs, P = OP.pro, Y = OP.growth, X = OP.game, FA = 8, MIN = 3000, LAST = 44, ARMY = { name: '국군 야구단', word: '국군', mark: 'A', main: '#2f4a2c', trim: '#c9a227', base: '#ffffff' }, SERVE = 548, CALL = 28;
  const fresh = () => ({ fans: 5, money: 0, earned: 0, service: 0, faAt: FA, dealt: 0, deals: [], hist: [], hurt: [], inj: null, ev: null, last: 0, seen: {}, marks: {}, peak: {}, nts: [], nt: null, desk: null, asvc: 0, mil: { st: 'none', on: null, left: 0, by: '', agp: 0, tries: 0 } });
  const serving = c => (c.life && c.life.mil && c.life.mil.on) || null, free = c => !!(c.life && c.life.mil && c.life.mil.st !== 'none'), kbo = c => c.stage === 'pro', away = c => c.stage === 'mlb' || c.stage === 'npb', pros = c => P.isPro(c), KIND = () => P.KIND;
  const cal = c => 2026 + c.date.year, won = v => P.won(v), num = v => Number(v) || 0, hitter = c => c.player.role === 'hitter', josa = (w, a, b) => { const k = w.charCodeAt(w.length - 1) - 44032; return w + (k >= 0 && k % 28 ? a : b); };
  function note(c, text, big) { const L = c.stage === 'high' ? c.hs : c.lg; if (L && Array.isArray(L.news)) { L.news.push({ at: `${c.date.month}월 ${c.date.day}일`, text }); if (L.news.length > 12) L.news.shift(); } if (big) { c.log.push({ at: Y.label(c), text }); if (c.log.length > 160) c.log.splice(1, c.log.length - 160); } }
  const prize = (c, name) => c.awards.push({ year: c.date.year, label: P.seasonLabel(c), name });

  /* ── 팀 기여도(WAR 추정) ── 경기에서 쌓인 기록으로만 계산한다 */
  const PADJ = { C: .7, SS: .6, CF: .4, '2B': .3, '3B': .3, LF: -.2, RF: -.2, '1B': -.5, DH: -.8 };
  const warBat = (pa, ops, g, def, pos) => (ops - .705) * pa / 29 + pa / 600 * .9 + ((def - 60) * .03 + (PADJ[pos] || 0)) * g / 144;
  const warPit = (ip, era, pen, extra) => (5.2 - era) * ip / 9 / 9.6 * (pen ? 1.15 : 1) + extra;
  function war(c, t, alt) {
    if (alt) return war(c, t) + (hitter(c) ? alt.o ? warPit(alt.o / 3, alt.er * 27 / alt.o, false, 0) : 0 : alt.pa ? batWar(c, alt) : 0);
    if (!t || !t.g) return 0; if (hitter(c)) { if (!t.pa) return 0; const ops = (t.h + t.bb) / Math.max(1, t.ab + t.bb + t.sf) + (t.h + t.d + 2 * t.t + 3 * t.hr) / Math.max(1, t.ab); return warBat(t.pa, ops, Math.min(t.g, t.pa / 3.6), c.player.pos === 'DH' ? 60 : c.player.stats.def - (P.isPro(c) ? P.KIND[c.stage].base - 60 : 0), c.player.pos); }
    return t.o ? warPit(t.o / 3, t.er * 27 / t.o, c.player.pos !== 'SP', num(t.s) * .02 + num(t.hd) * .012) : 0;
  }
  const batWar = (c, t) => warBat(t.pa, (t.h + t.bb) / Math.max(1, t.ab + t.bb + t.sf) + (t.h + t.d + 2 * t.t + 3 * t.hr) / Math.max(1, t.ab), Math.min(t.g, t.pa / 3.6), 60, 'DH');
  const npcWar = (p, e, g, base = 60) => e.ab ? warBat(e.ab * 1.1, e.ops, g, p.stats.def - base + 60, p.pos) : warPit(e.ip, e.era, p.pos !== 'SP', e.sv * .02);
  const proSeasons = c => c.seasons.filter(s => s && P.PROS.includes(s.kind));
  function sum(c) { const t = X.blank(c.player.role); proSeasons(c).forEach(s => { for (const k in t) t[k] += num(s.total[k]); }); return t; }
  /* 겸업으로 쌓은 다른 쪽 기록의 합. 없으면 null */
  function sumAlt(c) { const r = OP.two.other(c.player.role), t = X.blank(r); proSeasons(c).forEach(s => { if (s.alt) for (const k in t) t[k] += num(s.alt[k]); }); return t.g ? t : null; }
  const seasonWar = (c, s) => s ? (Number.isFinite(s.war) ? s.war : war(c, s.total, s.alt)) : 0;

  /* ── 라이벌 ── 같은 해 입단한 같은 포지션의 선수. 실제 구단 명단에 들어 있다. */
  function findRival(c) { const A = kbo(c) ? c.lg : c.lgk, T = A && A.teams; if (!T) return null; for (const id in T) for (const k of ['H', 'P']) { const p = T[id][k].find(q => q.rv); if (p) return { p, club: id }; } return null; }
  function makeRival(c) {
    const L = c.lg, me = c.player, D = c.draft && c.draft.picks ? c.draft.picks.filter(p => !p.me && p.pos === me.pos && p.club !== c.team.id) : [], d = D[0], club = d ? d.club : pick(OP.CLUBS.filter(t => t.id !== c.team.id)).id, k = me.role === 'hitter' ? 'H' : 'P', A = L.teams[club][k], i = A.indexOf(A.filter(p => p.pos === me.pos).sort((a, b) => H.ovr(a) - H.ovr(b))[0]);
    const q = P.person(me.pos, Math.max(57, P.mineOvr(c) + 2), .6, [me.age, me.age], Math.random, new Set(A.map(p => p.name).concat(me.name))); q.age = me.age; if (d && !A.some(p => p.name === d.name)) q.name = d.name; q.pot = Math.round(clamp(avgPot(c) - 1 + gauss() * 3, 72, 90)); q.rv = 1; A[i] = q; P.ratings(c); c.life.rival = { name: q.name, club, since: c.date.year, w: 0, l: 0, hist: [] }; return c.life.rival;
  }
  const avgPot = c => { const a = Object.values(c.player.pot); return a.reduce((x, y) => x + y, 0) / a.length; };
  /* 올해 두 사람의 성적 */
  function versus(c) {
    const f = findRival(c), g = kbo(c) ? c.lg.g : Math.round(c.lg.g / P.KIND[c.stage].games * 144); if (!f || !g) return null; const e = P.est(f.p, g, c.lg.year), t = P.season(c).total, m = P.myLine(c), alt = P.season(c).alt; return { name: f.p.name, club: f.club, ovr: H.ovr(f.p), his: Object.assign({ war: npcWar(f.p, e, g) }, e), mine: m ? Object.assign({ war: war(c, t, alt) }, m) : null };
  }

  /* ── 시즌 결산 ── 정규 시즌이 끝날 때 한 번 */
  function wrap(c) {
    const V = c.life, L = c.lg, S = P.season(c), g = L.g, T = L.teams, my = war(c, S.total, S.alt), full = c.player.two ? S.total.pa + (S.alt ? S.alt.bf : 0) >= g * 3.1 : hitter(c) ? S.total.pa >= g * 3.1 : c.player.pos === 'SP' ? S.total.o / 3 >= g * .8 : S.total.g >= 40; S.war = Math.round(my * 100) / 100; S.rank = L.rank; S.age = c.player.age; OP.deal.settleOption(c, S);
    let top = -9, pos = -9; for (const id in T) for (const p of T[id].H.concat(T[id].P)) { if (id === c.team.id && L.role === 2 && p.pos === c.player.pos && P.foes(c, T[id])[0] === p) continue; const w = npcWar(p, P.est(p, g, L.year, P.KIND[c.stage].base), g, P.KIND[c.stage].base); top = Math.max(top, w); if (hitter(c) ? p.pos === c.player.pos : p.stats.vel != null) pos = Math.max(pos, w); }
    if (full && my > 2 && my >= pos) { const gl = P.KIND[c.stage].glove; prize(c, gl); note(c, `${josa(gl, '을', '를')} 받았다`, true); V.fans = clamp(V.fans + 5, 0, 100); }
    if (full && my >= 5.5 && my >= top) { prize(c, '정규 시즌 MVP'); note(c, '정규 시즌 최우수선수로 뽑혔다', true); V.fans = clamp(V.fans + 10, 0, 100); }
    const R = V.rival, v = versus(c); if (R && v) { const a = v.mine ? v.mine.war : 0, win = a > v.his.war; R.hist.push({ year: c.date.year, club: v.club, a: Math.round(a * 10) / 10, b: Math.round(v.his.war * 10) / 10, mine: brief(c, v.mine), his: brief(c, v.his), win }); win ? R.w++ : R.l++; note(c, win ? `라이벌 ${v.name}보다 나은 시즌을 보냈다` : `라이벌 ${v.name}의 시즌이 더 뛰어났다`); }
    V.fans = clamp(V.fans + (L.level || S.total.g > 40 ? my * 1.7 - V.fans * .13 : -V.fans * .15), 0, 100); if (S.svc == null) { S.svc = num(L.days1) >= 100 ? 1 : 0; if (kbo(c)) V.service += S.svc; else V.asvc += S.svc; } callNation(c, my);
  }
  const brief = (c, m) => !m ? `${kbo(c) ? '1군' : '큰 무대'} 기록 없음` : hitter(c) ? `${X.f3(m.avg)} ${m.hr}홈런 ${m.rbi}타점` : `${m.era.toFixed(2)} ${m.w}승${m.sv ? ` ${m.sv}세이브` : ''} ${m.so}탈삼진`;

  /* 통산 기록의 이정표 */
  const MARKS = { hitter: [['h', '안타', [100, 500, 1000, 1500, 2000, 2500, 3000]], ['hr', '홈런', [10, 50, 100, 200, 300, 400, 500]], ['rbi', '타점', [100, 500, 1000, 1500]], ['sb', '도루', [50, 100, 200, 300, 500]], ['g', '경기 출장', [500, 1000, 1500, 2000, 2500]]], pitcher: [['w', '승', [10, 50, 100, 150, 200]], ['k', '탈삼진', [100, 500, 1000, 1500, 2000]], ['s', '세이브', [10, 50, 100, 200, 300, 400]], ['hd', '홀드', [50, 100, 200]], ['g', '경기 등판', [300, 500, 800, 1000]]] };
  const both = c => { const a = [[sum(c), c.player.role, '']], t = c.player.two && sumAlt(c); if (t) a.push([t, OP.two.other(c.player.role), 'p']); return a; };
  function marks(c) { const M = c.life.marks, out = []; for (const [t, r, x] of both(c)) for (const [k, name, A] of MARKS[r]) for (const v of A) if (t[k] >= v && !M[x + k + v]) { M[x + k + v] = c.date.year; out.push(`프로 통산 ${v.toLocaleString()}${/출장|등판/.test(name) ? '경기 ' + name.slice(3) : name}`); } out.forEach(x => { note(c, x + ' 달성', true); c.life.fans = clamp(c.life.fans + 1.5, 0, 100); }); return out.map(x => x + '을 달성했다'); }
  /* 다음 이정표 */
  const ahead = c => [].concat(...both(c).map(([t, r]) => MARKS[r].map(([k, name, A]) => { const n = A.find(v => v > t[k]); return n && t[k] ? { name, now: t[k], n } : null; }))).filter(Boolean).sort((a, b) => b.now / b.n - a.now / a.n).slice(0, c.player.two ? 5 : 3);

  /* ── 겨울 계약 테이블 ── */
  const due = c => pros(c) && !!c.life && !serving(c) && !!c.lg && c.lg.over && c.life.dealt !== c.date.year && (c.date.month < 3 || c.date.month === 12 || (c.date.month === 11 && c.date.day >= 20));
  const round = v => Math.max(MIN, Math.round(v / (v > 50000 ? 1000 : v > 10000 ? 500 : 100)) * (v > 50000 ? 1000 : v > 10000 ? 500 : 100));
  const fair = w => MIN + 4300 * Math.pow(Math.max(0, w), 1.6);                      // 한 시즌 활약에 어울리는 연봉
  function form3(c) { const S = proSeasons(c).slice(-3).reverse(), k = [.5, .3, .2]; let a = 0, b = 0; S.forEach((s, i) => { a += seasonWar(c, s) * k[i] * (s.kind === 'mlb' ? 1.6 : s.kind === 'npb' ? 1.15 : 1);   // 더 높은 무대의 활약을 더 쳐준다
      b += k[i]; }); return b ? a / b : 0; }
  const market = c => { const a = c.player.age, v = Math.max(.15, form3(c) * .75 + Math.max(0, P.mineOvr(c) - 60) * .09), w = v > 5 ? 5 + (v - 5) * .4 : v; return 21000 * Math.pow(w, 1.42) * (a <= 29 ? 1.1 : a <= 32 ? 1 : a <= 35 ? .72 : .45) * (1 + c.life.fans * .002); };
  const term = a => a <= 30 ? 4 : a <= 33 ? pick([3, 4]) : a <= 35 ? 2 : 1;
  function bid(c, id, k) { const years = term(c.player.age), all = Math.max(5000 * years, market(c) * years * k); const bonus = years > 1 ? Math.round(all * .38 / 1000) * 1000 : 0; return { club: id, years, bonus, pay: round((all - bonus) / years), asked: 0, need: 0 }; }
  function desk(c) {
    const V = c.life; if (!due(c)) return null; if (V.desk && V.desk.year === c.date.year) return V.desk; const C = c.contract || (c.contract = { club: c.team.id, bonus: 0, pay: MIN, years: 1 }), S = P.season(c), w = seasonWar(c, S), a = c.player.age, o = P.mineOvr(c), D = { year: c.date.year, kind: 'renew', w, pay0: C.pay, talk: '', offers: [] };
    if (C.multi && C.left > 1) { D.kind = 'hold'; D.left = C.left - 1; return V.desk = D; }
    const T = c.lg.teams[c.team.id], gap = o - Math.min(...P.foes(c, T).map(H.ovr)), B = P.KIND[c.stage], cut = a >= LAST ? 1 : (a >= 35 && w < .4 && (gap < -2 || c.lg.role < 2 || a >= 38)) || (c.lg.n >= 5 && !c.lg.level && gap < -7 && o < B.base - 3) ? (Math.random() < .75 ? 1 : 0) : 0;
    if (away(c)) { V.desk = deskAway(c, D, { w, a, o, gap, cut }); return OP.deal.table(c, V.desk, bid); }
    if (cut) { D.kind = 'cut'; D.offers = a >= LAST ? [] : OP.CLUBS.filter(t => t.id !== c.team.id && o >= Math.min(...P.foes(c, c.lg.teams[t.id]).map(H.ovr)) - 5.5 && Math.random() < .3).slice(0, 2).map(t => ({ club: t.id, years: 1, bonus: 0, pay: round(Math.max(MIN, Math.min(C.pay * .5, 15000))), asked: 1 })); D.talk = a >= LAST ? '구단은 이제 지도자의 길을 함께 고민하자고 했다.' : '구단은 다음 시즌 구상에 이름이 없다고 통보했다.'; return V.desk = D; }
    const keep = C.multi ? C.pay * .55 : C.pay, f = fair(w) * (1 + V.fans * .002), raise = f > keep ? keep + (f - keep) * .62 : Math.max(keep * .7, keep + (f - keep) * .4); D.offer = round(Math.min(raise, keep * 4 + 2000)); D.lim = D.offer * (1.03 + Math.random() * .2 + clamp(w * .03, 0, .18) + V.fans * .001); D.asks = 0;
    const free = V.service >= V.faAt, m3 = form3(c); if (!free && V.service >= 5 && m3 >= 2.4 && a <= 33 && Math.random() < .7) { D.ext = bid(c, c.team.id, .78); D.ext.asked = 1; }
    if (free) { D.kind = 'fa'; const mine = OP.CLUBS.find(t => t.id === c.team.id), others = OP.CLUBS.filter(t => t !== mine).map(t => ({ t, need: H.ovr(P.foes(c, c.lg.teams[t.id])[0]) })).filter(x => x.need < o + 2).sort((x, y) => x.need - y.need + gauss() * 3).slice(0, m3 >= 4 ? 4 : m3 >= 2 ? 3 : m3 >= .8 ? 2 : 1); D.offers = [Object.assign(bid(c, mine.id, .92 + Math.random() * .14), { home: 1 })].concat(others.map(x => Object.assign(bid(c, x.t.id, clamp(.86 + (o - x.need) * .012 + gauss() * .09, .7, 1.3)), { need: x.need < o - 6 ? 1 : 0 }))); D.army = !globalFree(c); if (globalFree(c)) D.offers.push(...bids(c)); }
    else if (V.service >= 7 && a <= 33) D.post = { state: globalFree(c) ? 'open' : 'army' };
    return V.desk = OP.deal.table(c, D, bid);
  }
  const globalFree = c => c.life.mil.st !== 'none';
  /* 해외 구단의 제안. 실력과 최근 활약이 기준에 미쳐야 온다. */
  function bids(c, from) {
    const o = P.mineOvr(c), x = o + clamp(form3(c) - 3.5, -4, 4) * .9, a = c.player.age, out = [], add = (kind, n, k, min) => { const T = P.KIND[kind].teams().filter(t => t.id !== c.team.id).sort(() => Math.random() - .5).slice(0, n); T.forEach(t => { const years = a >= 35 ? 1 : a >= 32 ? 2 : pick([2, 3, 4]), p = round(Math.max(min, Math.min(market(c), 260000) * k * (.85 + Math.random() * .35))), bonus = years > 1 ? Math.round(p * years * .12 / 1000) * 1000 : 0; out.push({ club: t.id, to: kind, years, bonus, pay: p, asked: 0, need: 0 }); }); };
    if (x >= 71 && a <= 36) add('mlb', Math.min(4, 1 + Math.floor((x - 71) / 2)), 1.9 + Math.max(0, x - 72) * .2, 100000); if (x >= 64.5 && a <= 37 && (!from || from !== 'mlb')) add('npb', x >= 68 ? 2 : 1, 1.25, 50000); return out;
  }
  /* 해외에서 맞는 겨울 */
  function deskAway(c, D, q) {
    const V = c.life, C = c.contract, B = P.KIND[c.stage], same = P.KIND[c.stage].teams(); delete D.offer;
    if (V.direct && V.asvc < 6) { if ((c.lg.n >= 4 && !c.lg.level && q.gap < -4 && Math.random() < .6) || c.lg.n >= 9 && !V.asvc) { D.kind = 'cut'; D.talk = '구단은 유망주 명단에서 이름을 지웠다고 알려 왔다.'; D.home = 1; return D; } const base = c.lg.level ? Math.max(C.pay, 100000) : Math.max(C.pay, 3500), f = c.lg.level ? Math.max(base, fair(q.w) * 2.2) : base * 1.08; D.offer = round(Math.min(base + (f - base) * .6, base * 4)); D.lim = D.offer * (1.02 + Math.random() * .18); D.asks = 0; D.home = 1; return D; }
    D.kind = q.cut && q.a >= 34 ? 'cut' : 'fa'; const list = []; if (D.kind === 'fa' && q.gap > -5) list.push({ club: c.team.id, to: c.stage, years: q.a >= 34 ? 1 : 2, bonus: 0, pay: round(Math.max(c.stage === 'mlb' ? 100000 : 50000, Math.min(market(c), 260000) * (c.stage === 'mlb' ? 1.75 : 1.25))), asked: 0, home: 1 });
    if (D.kind === 'fa') list.push(...bids(c, 0).slice(0, 4)); if (!V.direct || V.asvc >= 6) { const T = V.posted ? OP.CLUBS.filter(t => t.id === V.posted) : OP.CLUBS.slice().sort(() => Math.random() - .5).slice(0, 3); if (!V.direct) T.forEach(t => list.push(Object.assign(bid(c, t.id, V.posted ? 1.1 : .9 + Math.random() * .25), { to: 'pro' }))); }
    if (D.kind === 'cut') D.talk = '구단은 재계약 의사가 없다고 전해 왔다.'; if (V.direct) D.home = 1; D.offers = list; return D;
  }
  /* 포스팅: 구단이 허락하면 해외 구단의 제안을 듣는다 */
  function post(c) { const V = c.life, D = V.desk; if (!D || !D.post || D.post.state !== 'open') return null; if (Math.random() > clamp(.35 + c.coach.trust * .004 + V.fans * .002 + (V.service - 7) * .15, .3, .92)) { D.post.state = 'no'; note(c, '구단이 포스팅을 허락하지 않았다', true); return false; } D.post.state = 'yes'; D.bids = bids(c); note(c, D.bids.length ? '포스팅으로 해외 구단의 제안을 받았다' : '포스팅에 나섰지만 제안이 없었다', true); return true; }
  /* 고교 졸업 전에 온 미국 구단의 제안. 해마다 고정이다. */
  function scoutUS(c) { if (c.stage !== 'high' || c.date.year < 3) return null; const r = rng([...c.id].reduce((h, x) => h * 31 + x.charCodeAt(0) >>> 0, 9)), v = P.value(c) + gauss(r) * 1.5; if (v < 59 || c.hs.scout < 50) return null; const t = OP.MLB[Math.floor(r() * OP.MLB.length)]; return { club: t.id, bonus: Math.round(clamp(40000 + (v - 59) * 24000, 40000, 190000) / 1000) * 1000, pay: 3500 }; }
  function goDirect(c) { const o = scoutUS(c); if (!o) return false; P.begin(c, 'mlb', o.club); c.contract = { club: o.club, bonus: o.bonus, pay: o.pay, years: 1, from: c.date.year }; const V = c.life; V.direct = 1; V.earned += o.bonus + o.pay; V.money += o.bonus + o.pay; V.deals.push({ year: cal(c), club: o.club, kind: '미국 직행', years: 1, bonus: o.bonus, pay: o.pay }); note(c, `${josa(P.club(o.club).full, '과', '와')} 계약금 ${won(o.bonus)}에 계약`, true); return true; }
  /* 직행한 선수의 귀국: 두 해 동안 국내 구단과 계약할 수 없어 독립리그에서 뛴다 */
  function goHome(c) { const V = c.life; V.dealt = c.date.year; V.desk = null; V.ev = null; V.direct = 0; c.contract = null; P.begin(c, 'indie'); c.draftFrom = c.date.year + 1; c.ageFree = 34; c.contract = null; note(c, '귀국해 독립리그에서 새 도전을 시작한다. 신인 드래프트는 두 해 뒤부터 나갈 수 있다', true); }
  /* 연봉을 더 요구한다. 구단의 한도를 넘으면 거절당하고, 두 번이면 협상이 끝난다. */
  function ask(c, pct) {
    const D = c.life.desk; if (!D || D.final || D.offer == null) return null; const want = round(D.offer * (1 + pct / 100)); if (want <= D.lim) { D.offer = want; D.final = 1; D.talk = `구단이 ${won(want)}에 합의했다.`; return true; }
    D.asks++; c.coach.trust = clamp(c.coach.trust - 1.5, 0, 100); if (D.asks >= 2) { D.final = 1; D.talk = '구단은 더는 물러서지 않았다. 지금 금액이 최종안이다.'; } else { const n = round(Math.min(D.lim, D.offer * 1.03)); D.talk = n > D.offer ? `요구는 거절당했지만 구단이 ${won(n)}까지 올렸다. 한 번 더 말해 볼 수 있다.` : '구단이 고개를 저었다. 한 번 더 말해 볼 수 있다.'; D.offer = Math.max(D.offer, n); } return false;
  }
  function askOffer(c, i) { const o = c.life.desk && c.life.desk.offers[i]; if (!o || o.asked) return null; o.asked = 1; if (Math.random() < .4 + OP.deal.agent(c).ask + (o.need ? .2 : 0) + c.life.fans * .002) { o.bonus = Math.round(o.bonus * 1.1 / 1000) * 1000; o.pay = round(o.pay * 1.1); return true; } return false; }
  function settle(c, C, kind) { const V = c.life, D0 = V.desk || {}, from0 = c.team.id; c.contract = Object.assign({ from: c.date.year + 1, round: num(c.contract && c.contract.round), n: num(c.contract && c.contract.n) }, C); V.earned += num(C.bonus); V.money += num(C.bonus); V.dealt = c.date.year; V.desk = null; V.deals.push({ year: cal(c) + 1, club: C.club, kind, years: C.years, bonus: num(C.bonus), pay: C.pay }); OP.deal.done(c, C, D0, C.club !== from0); if (D0.kind === 'fa' && D0.grade && OP.CLUBS.some(t => t.id === C.club)) OP.deal.compensate(c, from0, C.club, D0.grade); }
  /* how: renew 재계약, ext 다년계약, hold 계약 유지, 숫자는 FA·방출 뒤의 제안 번호 */
  function accept(c, how) {
    const V = c.life, D = V.desk, C = c.contract; if (!D) return false; const full = P.club(c.team.id).full;
    if (how === 'hold' && D.kind === 'hold') { C.left = D.left; V.dealt = c.date.year; V.desk = null; return true; }
    if (how === 'renew' && D.offer != null && D.kind !== 'cut') { settle(c, { club: c.team.id, bonus: 0, pay: D.offer, years: 1 }, D.kind === 'fa' ? 'FA 권리 유보' : '재계약'); note(c, `${full}와 연봉 ${won(D.offer)}에 재계약`, true); return true; }
    const pb = /^p\d$/.test(how), o = how === 'ext' ? D.ext : pb ? (D.bids || [])[+how[1]] : D.offers[how]; if (!o) return false; const move = o.club !== c.team.id, far = o.to && o.to !== c.stage, k = how === 'ext' ? '다년계약' : pb ? '포스팅 이적' : far ? (o.to === 'pro' ? '국내 복귀' : 'FA 해외 진출') : D.kind === 'cut' ? '새 구단 입단' : move ? 'FA 이적' : 'FA 잔류', t = P.club(o.club);
    if (kbo(c) && (D.kind === 'fa' || how === 'ext') || o.to === 'pro') V.faAt = V.service + Math.max(4, o.years); if (pb) V.posted = c.team.id; else if (far && kbo(c)) V.posted = null; settle(c, { club: o.club, bonus: o.bonus, pay: o.pay, years: o.years, multi: o.years > 1 ? 1 : 0, left: o.years, ...(o.opt ? { opt: o.opt } : {}) }, k); if (far) P.begin(c, o.to, o.club); else if (move) transfer(c, o.club); note(c, `${t.full}와 ${o.years}년 총액 ${won(o.bonus + o.pay * o.years)} 계약 (${k})`, true); if (D.kind === 'fa' && !far && kbo(c)) V.fans = clamp(V.fans + (move ? -4 : 4), 0, 100); if (far) V.fans = clamp(V.fans + 6, 0, 100); return true;
  }

  /* ── 이적 ── */
  function transfer(c, id) {
    const t = P.club(id), L = c.lg, S = P.season(c), mid = !L.over; if (mid && S.team !== t.name) S.team = `${c.team.name}→${t.name}`; c.team = { id: t.id, name: t.name, full: t.full, mark: t.mark, level: c.stage }; Object.assign(c.player.look, { main: t.main, trim: t.trim, base: t.base, pattern: t.pattern || 'plain' }); L.minor = P.farm(c); L.captain = 0; c.coach.trust = 55; L.role = 0; P.review(c, true); if (mid) { if (L.level && L.role === 0) L.role = 1; }
  }
  /* 나와 우리 팀 경쟁자를 보내고 상대의 같은 자리 선수를 받는다 */
  function trade(c, to) {
    const L = c.lg, from = c.team.id, k = hitter(c) ? 'H' : 'P', me = P.mineOvr(c), pool = (to ? [to] : OP.CLUBS.map(t => t.id).filter(id => id !== from)).map(id => ({ id, p: P.foes(c, L.teams[id])[0] })).filter(x => !x.p.rv).sort((a, b) => Math.abs(H.ovr(a.p) - me) - Math.abs(H.ovr(b.p) - me)), x = pool[Math.floor(Math.random() * Math.min(3, pool.length))]; if (!x) return null; const z = P.foes(c, L.teams[from])[0], A = L.teams[x.id][k], B = L.teams[from][k], i = A.indexOf(x.p), j = B.indexOf(z);
    if (z.rv) { transfer(c, x.id); } else { A[i] = z; B[j] = x.p; transfer(c, x.id); } P.ratings(c); if (c.contract) c.contract.club = x.id; const text = `${P.club(from).name}에서 ${P.club(x.id).full}로 트레이드`; c.life.deals.push({ year: cal(c), club: x.id, kind: '트레이드', years: 0, bonus: 0, pay: c.contract ? c.contract.pay : MIN }); note(c, text, true); return { from, to: x.id, got: x.p.name, gave: z.rv ? '' : z.name };
  }
  function wish(c) { const V = c.life; if (V.wished === c.date.year) return null; V.wished = c.date.year; if (V.desk) V.desk.ext = null; if (Math.random() < clamp(.3 + (P.mineOvr(c) - 60) * .02, .15, .7)) return trade(c); c.coach.trust = clamp(c.coach.trust - 8, 0, 100); V.fans = clamp(V.fans - 4, 0, 100); note(c, '트레이드를 요청했지만 구단이 받아들이지 않았다', true); return false; }

  /* ── 부상 ── */
  const HURT = { hitter: [['햄스트링 통증', 12, 35, ['run']], ['발목 염좌', 8, 30, ['run', 'def']], ['손목 염증', 10, 32, ['con', 'pow']], ['옆구리 근육 손상', 20, 45, ['pow', 'con']], ['허리 통증', 7, 25, ['pow']], ['무릎 인대 손상', 80, 170, ['run', 'def', 'pow']]], pitcher: [['어깨 염증', 14, 45, ['vel', 'stf']], ['팔꿈치 염증', 14, 45, ['brk', 'vel']], ['옆구리 근육 손상', 20, 45, ['stf']], ['손가락 물집', 6, 14, ['ctl']], ['허리 통증', 7, 25, ['sta']], ['팔꿈치 인대 수술', 200, 330, ['vel', 'ctl', 'stf']]] };
  function risk(c) { const b = c.body, a = c.player.age; return .0011 * (1 + Math.max(0, b.fat - 42) * .055) * (a <= 27 ? .85 : a <= 32 ? 1.05 : 1.05 + (a - 32) * .13) * (1.35 - b.fit * .007) * (c.life.rush ? 1.8 : 1) * (c.player.two ? 1.25 : 1) * OP.shop.risk(c) * OP.trait.mul(c, 'risk'); }
  function injure(c) { const A = HURT[c.player.two && Math.random() < .55 ? 'pitcher' : c.player.role], big = Math.random() < .07, h = big ? A[5] : A[Math.floor(Math.random() * 5)], days = Math.round(h[1] + Math.random() * (h[2] - h[1])); c.life.inj = { name: h[0], left: days, total: days, on: c.date.year, ids: h[3], big: days >= 75 ? 1 : 0 }; c.life.rush = 0; c.life.ev = { id: 'hurt', x: { name: h[0], days } }; note(c, `${h[0]}, 약 ${days}일 진단`, true); }
  function heal(c) { const V = c.life, I = V.inj; if (!I) return; if (Math.random() < (1 - OP.shop.risk(c)) * .8) I.left--; if (--I.left > 0) return; const lost = []; if (I.total >= 30 || I.rush) for (const id of I.ids) { const d = (I.big ? 1 + Math.floor(Math.random() * 3) : Math.random() < .45 ? 1 : 0); if (d) { c.player.stats[id] = Math.max(20, c.player.stats[id] - d); lost.push(`${sName(c, id)} -${d}`); } } V.hurt.push({ year: c.date.year, name: I.name, days: I.total, lost: lost.join(', ') }); V.inj = null; if (I.rush && Math.random() < .3) { note(c, '서두른 복귀가 탈이 났다', true); injure(c); return; } if (I.rush) V.rush = 1; c.body.cond = Math.max(c.body.cond, 45); note(c, `부상에서 돌아왔다${lost.length ? ` (${lost.join(', ')})` : ''}`, true); }
  const sName = (c, id) => OP.STATS.hitter.concat(OP.STATS.pitcher).find(s => s.id === id).name, hurt = c => !!(c.life && (c.life.inj || serving(c) === 'active'));

  /* ── 선택 이벤트 ── when: 조건, ask: 상황, picks: [이름, 예고, 결과] */
  const more = (c, xp) => { const R = Y.report(), k = {}; for (const id in xp) if (c.player.stats[id] != null) k[id] = xp[id]; Y.give(c, k, 1, R); return Object.keys(k).map(id => R.up[id] ? `${sName(c, id)} ${c.player.stats[id] - R.up[id]} → ${c.player.stats[id]}` : `${sName(c, id)} 경험치 +${Math.max(1, Math.round(R.xp[id]))}`).join(', '); };
  const fat = (c, v) => { c.body.fat = clamp(c.body.fat + v, 0, 100); return `피로도 ${v > 0 ? '+' : ''}${v}`; }, mood = (c, v) => { c.body.cond = clamp(c.body.cond + v, 0, 100); return `컨디션 ${v > 0 ? '상승' : '하락'}`; }, trust = (c, v) => { c.coach.trust = clamp(c.coach.trust + v, 0, 100); return `감독 신뢰 ${v > 0 ? '+' : ''}${v}`; }, fans = (c, v) => { c.life.fans = clamp(c.life.fans + v, 0, 100); return `인기 ${v > 0 ? '+' : ''}${v}`; }, flow = (c, v) => { const L = c.stage === 'high' ? c.hs : c.lg; L.form = clamp(L.form + v, -1, 1); return `최근 경기력 ${v > 0 ? '상승' : '하락'}`; }, pay = (c, v) => { c.life.money += v; if (v > 0) c.life.earned += v; return `${v > 0 ? '수입' : '지출'} ${won(Math.abs(v))}`; };
  const say = (t, ...a) => `${t} (${a.filter(Boolean).join(', ')})`, form = c => (c.stage === 'high' ? c.hs : c.lg).form, pro = c => pros(c) && !serving(c), live = c => pro(c) ? P.season1(c) : c.date.month >= 4 && c.date.month <= 9, winter = c => c.date.month === 12 || c.date.month <= 2, main = c => hitter(c) ? 'con' : 'ctl', power = c => hitter(c) ? 'pow' : 'stf', wise = c => hitter(c) ? 'eye' : 'clt';
  const EV = {
    slump: { when: c => live(c) && form(c) < -.35, w: 5, title: '방망이가 무겁다', titleP: '공이 가운데로 몰린다', ask: () => '결과가 나오지 않는 날이 길어지고 있다. 흐름을 끊을 방법을 찾아야 한다.', picks: [['자세를 크게 바꾼다', '절반의 확률로 흐름을 되찾거나 더 헤맨다', c => Math.random() < .5 ? say('새 자세가 몸에 맞았다.', flow(c, .55), more(c, { [main(c)]: 260 })) : say('바꾼 자세가 어색하기만 했다.', flow(c, -.2), fat(c, 6))], ['기본기를 되풀이한다', '조금씩 회복, 피로 증가', c => say('밤늦게까지 같은 동작을 되풀이했다.', flow(c, .25), more(c, { [main(c)]: 120 }), fat(c, 9))], ['며칠 야구를 잊는다', '피로와 컨디션 회복', c => say('머리를 비우고 돌아왔다.', flow(c, .1), fat(c, -25), mood(c, 15))]] },
    hot: { when: c => live(c) && form(c) > .45, w: 3, title: '쏟아지는 인터뷰', ask: () => '요즘 가장 뜨거운 선수라며 기자들이 마이크를 내민다.', picks: [['동료들 덕분이라고 답한다', '감독 신뢰 상승', c => say('더그아웃의 분위기가 좋아졌다.', trust(c, 4), fans(c, 1))], ['아직 보여 줄 게 많다고 말한다', '인기 상승, 신뢰 소폭 하락', c => say('기사 제목으로 뽑혔다.', fans(c, 5), trust(c, -2))], ['짧게 답하고 훈련하러 간다', '경험치', c => say('훈련장 불을 마지막으로 껐다.', more(c, { [main(c)]: 220 }), fat(c, 5))]] },
    fan: { when: c => !winter(c), w: 2, title: '아이가 건넨 야구공', ask: () => '경기장 앞에서 유니폼을 입은 아이가 사인을 부탁한다. 뒤로 긴 줄이 늘어서 있다.', picks: [['끝까지 남아 모두 해 준다', '인기 상승, 피로 소폭 증가', c => say('마지막 한 명까지 이름을 불러 주었다.', fans(c, 4), fat(c, 5))], ['아이에게만 해 주고 들어간다', '컨디션 상승', c => say('아이의 웃음이 오래 남았다.', mood(c, 10), fans(c, 1))]] },
    junior: { when: c => pro(c) ? c.player.age >= 24 : c.stage === 'high' ? c.date.year >= 2 : c.player.age >= 21, w: 2, title: '후배의 질문', ask: c => hitter(c) ? '신입 후배가 변화구를 참는 요령을 묻는다.' : '신입 후배가 위기에서 떨지 않는 법을 묻는다.', picks: [['시간을 내서 가르친다', '신뢰와 경험치', c => say('설명하다 보니 스스로도 정리가 되었다.', trust(c, 3), more(c, { [wise(c)]: 300 }))], ['함께 훈련하자고 한다', '경험치, 피로 증가', c => say('나란히 땀을 흘렸다.', more(c, { [main(c)]: 260, [power(c)]: 160 }), fat(c, 10))]] },
    senior: { when: c => c.player.age <= 24, w: 2, title: '선배의 비밀 훈련', ask: () => '팀의 고참이 새벽 훈련에 따라와 보겠냐고 묻는다.', picks: [['따라간다', '큰 경험치, 피로 많이 증가', c => say('토할 만큼 힘들었지만 얻은 것이 있었다.', more(c, { [power(c)]: 420, [main(c)]: 200 }), fat(c, 20))], ['정중히 사양한다', '피로 회복', c => say('푹 자고 일어나 몸이 가볍다.', fat(c, -10), mood(c, 6))]] },
    tune: { when: c => c.player.age <= 31, w: 3, title: '코치의 제안', ask: c => hitter(c) ? '코치가 타격의 방향을 정하자고 한다. 멀리 칠 것인가, 정확히 칠 것인가.' : '코치가 투구의 방향을 정하자고 한다. 힘으로 누를 것인가, 구석을 찌를 것인가.', picks: [['힘을 기른다', '장타 또는 구위 경험치', c => say('방향이 정해지자 훈련이 또렷해졌다.', more(c, { [power(c)]: 480 }))], ['정확함을 기른다', '컨택 또는 제구 경험치', c => say('작은 차이를 줄이는 훈련이 이어졌다.', more(c, { [main(c)]: 480 }))], ['지금 방식을 지킨다', '최근 경기력 상승', c => say('자기 방식에 대한 믿음이 단단해졌다.', flow(c, .2))]] },
    grip: { when: c => !hitter(c), w: 2, title: '새로운 그립', ask: () => '불펜에서 동료가 손가락 하나 차이로 공이 달라진다며 그립을 보여 준다.', picks: [['불펜에서 시험한다', '변화구와 구위 경험치', c => say('공 끝이 손에 익기 시작했다.', more(c, { brk: 380, stf: 160 }), fat(c, 6))], ['던지던 대로 던진다', '제구 경험치', c => say('익숙한 공의 완성도를 높였다.', more(c, { ctl: 300 }))]] },
    data: { when: c => pro(c), w: 2, title: '분석팀의 보고서', ask: c => hitter(c) ? '상대가 몸쪽 높은 공으로 약점을 파고든다는 보고서를 받았다.' : '볼카운트가 불리할 때 직구만 던진다는 보고서를 받았다.', picks: [['밤새 영상을 본다', '선구 또는 위기관리 경험치', c => say('상대의 생각이 보이기 시작했다.', more(c, { [wise(c)]: 480 }), fat(c, 5))], ['느낌을 믿는다', '절반의 확률로 경기력이 오르거나 내린다', c => Math.random() < .5 ? say('직감이 맞아떨어졌다.', flow(c, .3)) : say('상대가 한발 앞서 있었다.', flow(c, -.2))]] },
    cold: { when: c => c.body.cond < 45 || c.body.fat > 55, w: 2, title: '몸이 으슬으슬하다', ask: () => '감기 기운이 있다. 내일도 일정은 이어진다.', picks: [['쉬겠다고 말한다', '피로와 컨디션 회복, 신뢰 소폭 하락', c => say('하루 푹 쉬었다.', fat(c, -22), mood(c, 20), trust(c, -1))], ['참고 나간다', '신뢰 상승, 컨디션 하락', c => say('이를 악물고 버텼다.', trust(c, 3), mood(c, -22), fat(c, 8))]] },
    rival: { when: c => pro(c) && !!findRival(c) && live(c), w: 3, title: '라이벌의 한마디', ask: c => `${findRival(c).p.name}의 인터뷰가 화제다. “${c.player.name}요? 신경 쓰고 있습니다. 하지만 지금은 제가 앞서 있죠.”`, picks: [['“끝까지 봐야 알죠.”', '인기 상승, 경기력이 오르거나 내린다', c => Math.random() < .6 ? say('말한 만큼 방망이와 어깨에 힘이 실렸다.', fans(c, 5), flow(c, .25)) : say('의식할수록 몸이 굳었다.', fans(c, 5), flow(c, -.2))], ['경기로 답한다', '경험치', c => say('조용히 훈련량을 늘렸다.', more(c, { [main(c)]: 260, [power(c)]: 260 }), fat(c, 8))]] },
    sponsor: { when: c => pro(c) && c.life.fans >= 25, w: 2, title: '용품 후원 제안', ask: c => `스포츠 용품 회사가 ${won(ad(c))}의 후원을 제안했다. 다만 손에 익은 장비를 바꿔야 한다.`, picks: [['계약한다', '수입, 한동안 어색함', c => say('새 장비에 적응하는 중이다.', pay(c, ad(c)), flow(c, -.1))], ['쓰던 장비를 지킨다', '최근 경기력 상승', c => say('손에 익은 느낌은 돈으로 살 수 없었다.', flow(c, .15))]] },
    give: { when: c => pro(c) && c.life.money >= 20000, w: 1, title: '모교에서 온 편지', ask: c => `${(c.hs && c.hs.school) || '모교'} 야구부가 낡은 훈련 장비 때문에 어려움을 겪고 있다는 소식이 왔다.`, picks: [['3,000만 원을 기부한다', '지출, 인기 크게 상승', c => say('후배들이 새 공으로 훈련하는 사진을 보내왔다.', pay(c, -3000), fans(c, 8))], ['겨울에 직접 찾아가기로 한다', '인기와 컨디션 상승', c => say('후배들과 하루를 보내며 처음 마음을 떠올렸다.', fans(c, 3), mood(c, 12))]] },
    camp: { when: c => pro(c) && winter(c) && c.life.money >= 6000, w: 6, once: 1, title: '겨울을 어떻게 보낼까', ask: () => '따뜻한 나라의 개인 캠프에 자리가 났다는 연락이 왔다. 비용은 3,000만 원이다.', picks: [['해외 캠프로 떠난다', '지출, 큰 경험치', c => say('한 달 내내 야구만 생각했다.', pay(c, -3000), more(c, { [main(c)]: 700, [power(c)]: 700, [wise(c)]: 400 }), fat(c, 25))], ['국내에서 몸을 만든다', '기초 체력 상승', c => { c.body.fit = Math.min(90, c.body.fit + 3); return say('산을 오르내리며 겨울을 났다.', '기초 체력 +3', fat(c, 10)); }], ['가족과 시간을 보낸다', '피로 완전 회복, 컨디션 상승', c => say('오랜만에 집밥을 먹으며 쉬었다.', fat(c, -60), mood(c, 25))]] },
    tv: { when: c => pro(c) && winter(c) && c.life.fans >= 30, w: 2, title: '예능 출연 섭외', ask: () => '방송국에서 겨울 예능에 나와 달라고 한다.', picks: [['출연한다', '인기와 수입 상승, 기초 체력 하락', c => { c.body.fit = Math.max(20, c.body.fit - 2); return say('의외의 입담이 화제가 되었다.', fans(c, 8), pay(c, 2000), '기초 체력 -2'); }], ['훈련에 집중한다', '경험치', c => say('조용한 훈련장에서 겨울을 보냈다.', more(c, { [main(c)]: 380 }))]] },
    captain: { when: c => pro(c) && c.lg.level && c.lg.role === 2 && c.player.age >= 28 && c.coach.trust >= 62 && !c.lg.captain, w: 4, title: '주장 완장', ask: c => `감독이 조용히 불렀다. “${c.player.name}, 네가 이 팀을 이끌어 줬으면 한다.”`, picks: [['맡겠다고 답한다', '주장이 된다. 신뢰와 인기 상승, 피로 증가', c => { c.lg.captain = 1; c.log.push({ at: Y.label(c), text: `${c.team.name}의 주장이 되었다` }); return say('라커룸의 눈길이 달라졌다.', trust(c, 10), fans(c, 5), fat(c, 8)); }], ['아직은 야구에 집중하고 싶다', '경험치', c => say('감독은 고개를 끄덕였다.', more(c, { [main(c)]: 300 }))]] },
    home: { when: c => c.stage !== 'high' && c.date.month === 8, w: 2, title: '집에서 온 전화', ask: () => '부모님이 경기를 보러 오시겠다고 한다.', picks: [['표를 보내 드린다', '컨디션과 경기력 상승', c => say('관중석의 두 사람을 보자 힘이 났다.', mood(c, 18), flow(c, .15))], ['부담될까 봐 다음으로 미룬다', '경험치', c => say('미안한 마음까지 훈련에 쏟았다.', more(c, { [power(c)]: 240 }))]] },
    hurt: { title: '몸이 멈춰 섰다', ask: (c, x) => `${x.name}. 완전히 회복하려면 약 ${x.days}일이 걸린다는 진단을 받았다.`, picks: [['끝까지 재활한다', '예정대로 회복', c => { mood(c, 5); return '조급함을 누르고 재활 일정을 따르기로 했다.'; }], ['서둘러 돌아온다', '기간 40% 단축. 다시 다치거나 능력치가 떨어질 위험이 커진다', c => { const I = c.life.inj; if (I) { I.left = Math.max(3, Math.round(I.left * .6)); I.rush = 1; } trust(c, 2); return `복귀 시점을 ${I ? I.left : 0}일 뒤로 당겼다.`; }]] },
    trade: { title: '트레이드 통보', ask: (c, x) => `단장실로 불려 갔다. ${josa(P.club(x.to).full, '과', '와')}의 트레이드가 성사되었다. ${x.gave ? `${x.gave} 선수와 함께 떠나고, ` : ''}${x.got} 선수가 ${P.club(x.from).name}로 온다.`, picks: [['새 유니폼을 입는다', '새 감독 앞에서 다시 경쟁한다', () => '짐을 싸서 새 도시로 향했다.']] },
    nation: { title: '국가대표 발탁', ask: () => `11월에 열리는 세계 야구 챔피언십 대표팀 명단에 이름이 올랐다.`, picks: [['태극마크를 단다', '조별 예선 3경기와 토너먼트에 나선다', c => { joinNation(c); return '대표팀 소집에 응했다. 첫 경기는 11월 8일이다.'; }], ['몸을 추스르겠다고 사양한다', '피로 회복, 인기 하락', c => say('아쉬움을 뒤로하고 휴식을 택했다.', fat(c, -40), fans(c, -4))]] }
  };
  const ad = c => Math.round((1500 + c.life.fans * 120) / 500) * 500;
  const wait = c => c.life && c.life.ev && EV[c.life.ev.id] ? c.life.ev : null;
  function view(c) { const e = wait(c); if (!e) return null; const d = EV[e.id]; return { title: !hitter(c) && d.titleP || d.title, text: d.ask(c, e.x || {}), picks: d.picks.map(p => ({ name: p[0], hint: p[1] })) }; }
  function choose(c, i) { const e = wait(c), p = e && EV[e.id].picks[i]; if (!p) return ''; c.life.ev = null; const t = p[2](c, e.x || {}); note(c, t.replace(/ \([^)]*\)$/, '')); return t; }
  function roll(c) {
    const V = c.life, now = H.now(c), hs = c.stage === 'high', gap = now - V.last; if (V.ev || V.inj || gap < (hs ? 18 : 24) || Math.random() > (hs ? 1 / 18 : 1 / 24)) return; const army = serving(c), A = Object.keys(EV).filter(k => EV[k].w && !!EV[k].army === !!army && !(V.seen[k] && (EV[k].one || now - V.seen[k] < (EV[k].once ? 150 : hs ? 420 : 760))) && EV[k].when(c)); if (!A.length) return; let r = Math.random() * A.reduce((s, k) => s + EV[k].w, 0), k = A[0]; for (const q of A) { r -= EV[q].w; if (r <= 0) { k = q; break; } } V.ev = { id: k }; V.last = V.seen[k] = now;
  }

  /* ── 국가대표 ── 두 해에 한 번 11월에 열린다 */
  const GAMES = [[11, 8], [11, 10], [11, 12], [11, 15], [11, 17]], NROUND = ['예선 1차전', '예선 2차전', '예선 3차전', '준결승', '결승'];
  function callNation(c, w) { const V = c.life; if (c.date.year % 2 === 0 || V.inj || serving(c) || V.ev || w < 2.4 || P.mineOvr(c) < 64) return; V.ev = { id: 'nation' }; note(c, '세계 야구 챔피언십 국가대표로 발탁', true); }
  function joinNation(c) { const o = OP.NATIONS.map(n => n.id).sort(() => Math.random() - .5), strong = ['nt-jp', 'nt-us', 'nt-do'].sort(() => Math.random() - .5); const g = o.filter(x => x !== strong[0] && x !== strong[1]).slice(0, 3); c.life.nt = { year: c.date.year, foes: g.concat(strong[0], strong[1]), i: 0, w: 0, log: [], total: X.blank(c.player.role), on: GAMES.map(d => H.serial(c.date.year, d[0], d[1])) }; }
  const ntOn = c => { const N = c.life && c.life.nt; return N && !N.done && pros(c) ? N : null; };
  const cupName = N => N.kind === 'ag' ? '아시안게임' : '세계 야구 챔피언십';
  function ntToday(c) { const N = ntOn(c); if (!N || N.on[N.i] > H.now(c)) return null; const p = c.player.pos; return { key: 'nt', on: H.now(c), left: 0, opp: N.foes[N.i], label: `${cupName(N)} ${NROUND[N.i]}`, plays: !hurt(c) && c.body.fat < 70 && (p === 'SP' ? N.i === 0 || N.i === 3 : true) }; }
  function ntRoster(id, c) {
    if (id === c.team.id) { const K0 = kbo(c) ? c.lg : c.lgk, ag = c.life.nt.kind === 'ag', T = K0 ? Object.values(K0.teams) : [0, 1, 2].map(i => P.squad(65, 4, [22, 33], rng(c.date.year * 9 + i))), best = (A, pos) => A.filter(p => p.pos === pos && (!ag || p.age <= 27 || A.filter(q => q.pos === pos && q.age <= 27).length < 3)).sort((a, b) => H.ovr(b) - H.ovr(a)), hs = T.flatMap(t => t.H), ps = T.flatMap(t => t.P); const i = c.life.nt.i % 3; return { id, name: '대한민국', hitters: ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'].map(p => best(hs, p)[0]), pitchers: [best(ps, 'SP')[i], ...best(ps, 'RP').slice(0, 2), best(ps, 'CP')[0]] }; }
    const n = OP.schoolById(id); let h = 5; for (const x of id + c.date.year + c.id) h = h * 31 + x.charCodeAt(0) >>> 0; const r = rng(h), S = P.squad(c.life.nt.kind === 'ag' ? OP.AGLV[id] : n.lv, 3.6, [22, 35], r), nm = n.names.slice(); S.H.concat(S.P).forEach(p => { p.name = nm.splice(Math.floor(r() * nm.length), 1)[0]; }); const sp = S.P.filter(p => p.pos === 'SP'); return { id, name: n.name, hitters: S.H, pitchers: [sp[0], ...S.P.filter(p => p.pos === 'RP'), S.P.find(p => p.pos === 'CP')] };
  }
  function ntNext(c, a, b) {   // 한 경기의 결과로 대회를 진행한다
    const N = c.life.nt, i = N.i, out = [], win = a > b, foe = OP.schoolById(N.foes[i]).name; N.log.push({ round: i, foe: N.foes[i], a, b }); if (win) N.w++; let end = ''; if (i === 2 && N.w < 2) end = '예선 탈락'; else if (i === 3 && !win) end = '4강'; else if (i === 4) end = win ? '우승' : '준우승'; N.i++;
    out.push(`대한민국 ${a} : ${b} ${foe}`); if (end) { N.done = 1; N.result = end; c.life.nts.push({ year: c.date.year, name: cupName(N), result: end, total: N.total, ...(N.alt ? { alt: N.alt } : {}) }); if (N.kind === 'ag') { agDone(c, end); out.push(end === '우승' ? '아시안게임 금메달을 목에 걸었다' : `아시안게임을 ${end}${end === '4강' ? '으' : ''}로 마쳤다`); if (end === '우승' && c.life.mil.by === '아시안게임 금메달') out.push('체육요원 편입으로 병역 문제가 풀렸다'); return clubDay(c, out); } if (end === '우승') { prize(c, '세계 야구 챔피언십 우승'); fans(c, 12); } else if (end === '준우승') fans(c, 6); note(c, `세계 야구 챔피언십 ${end}`, true); out.push(`세계 야구 챔피언십을 ${end}${end === '4강' ? '으' : ''}로 마쳤다`); } else if (i === 2) out.push('조별 예선을 통과했다'); else if (i === 3) out.push('결승에 진출했다'); return clubDay(c, out);
  }
  /* 대회 날에도 소속 팀의 일정은 흘러간다 */
  function clubDay(c, out) { if (!c.lg.over && P.playDay(c, H.now(c))) P.tick(c, null); return out; }
  function ntResult(c, G) { const N = c.life.nt, s = X.score(G); let a = s[1], b = s[0]; const text = []; if (a === b) { Math.random() < .5 ? a++ : b++; text.push('승부치기 끝에 결판이 났다'); } const T = { w: 0, l: 0, d: 0, total: N.total, alt: N.alt, games: [] }; X.record(c, G, T); if (T.alt) N.alt = T.alt; if (X.played(G)) fans(c, clamp(H.markG(G) * 2, -1, 3)); return { text: text.concat(ntNext(c, a, b)), total: N.total, alt: N.alt }; }
  function ntSkip(c) { const N = c.life.nt, lv = N.kind === 'ag' ? OP.AGLV[N.foes[N.i]] : OP.schoolById(N.foes[N.i]).lv, p = clamp(.56 - (lv - 65) * .03, .3, .93), hi = 2 + Math.floor(Math.random() * 6), lo = Math.floor(Math.random() * hi); return Math.random() < p ? ntNext(c, hi, lo) : ntNext(c, lo, hi); }

  /* ── 아시안게임 ── 네 해에 한 번 9월에 열린다. 금메달을 따면 체육요원으로 편입된다. */
  const AG = [[9, 17], [9, 19], [9, 21], [9, 24], [9, 26]], agYear = y => y % 4 === 0;
  function agOdds(c) { const o = P.mineOvr(c), w = war(c, P.season(c).total, P.season(c).alt), a = c.player.age; const v = clamp((a <= 25 ? .3 : .08) + (o - 60) * .05 + w * .1 + c.life.mil.agp * .13, a <= 25 ? .03 : 0, .95); return a <= 25 ? v : a <= 29 ? v * .75 : v * .15; }
  function callAG(c) { const V = c.life; if (!agYear(c.date.year) || !kbo(c) || V.inj || serving(c) || V.ev || !c.lg.level) { if (kbo(c) && agYear(c.date.year) && !free(c)) note(c, V.inj ? '부상으로 아시안게임 대표팀에서 제외되었다' : '아시안게임 대표팀 명단에 이름이 없었다', true); return; } if (Math.random() < agOdds(c)) { V.ev = { id: 'ag' }; note(c, '아시안게임 국가대표로 발탁', true); } else { V.ev = { id: 'agout' }; } }
  function joinAG(c) { const m = Math.random() < .5; c.life.nt = { kind: 'ag', year: c.date.year, foes: ['nt-hk', 'nt-tw', 'nt-cn', m ? 'nt-cn' : 'nt-tw', 'nt-jp'], i: 0, w: 0, log: [], total: X.blank(c.player.role), on: AG.map(d => H.serial(c.date.year, d[0], d[1])) }; }
  function agDone(c, end) { const M = c.life.mil; if (end === '우승') { prize(c, '아시안게임 금메달'); fans(c, 10); if (M.st === 'none') { M.st = 'exempt'; M.by = '아시안게임 금메달'; M.basic = 1; c.log.push({ at: Y.label(c), text: '아시안게임 금메달로 체육요원에 편입, 현역 복무를 대신하게 되었다' }); } } else if (end === '준우승') fans(c, 3); note(c, `아시안게임 ${end}`, true); }
  const nextAG = c => { let y = c.date.year; while (!agYear(y) || (y === c.date.year && (c.date.month < 3 || c.date.month > 8))) y++; return { year: 2026 + y, age: c.player.age + (y - c.date.year) }; };

  /* ── 병역 ── */
  const winterNow = c => c.date.month === 12 || c.date.month < 3 || (c.date.month === 11 && c.date.day >= 20), canServe = c => !!c.life && !free(c) && !serving(c) && !c.life.inj && winterNow(c) && (kbo(c) ? !due(c) : c.stage === 'indie' && !!c.ageFree);
  const armyOdds = c => clamp(.3 + (P.mineOvr(c) - 54) * .07 + (kbo(c) && num((P.season(c).total || {}).g) > 40 ? .2 : 0), .08, .95);
  function applyArmy(c) { const M = c.life.mil; if (!canServe(c) || M.tried === c.date.year || c.player.age >= CALL || !kbo(c)) return null; M.tried = c.date.year; if (Math.random() < armyOdds(c)) { enlist(c, 'sangmu'); return true; } note(c, `${ARMY.name} 선발 시험에서 탈락했다`, true); return false; }
  function enlist(c, kind) {
    const V = c.life, M = V.mil, L = c.lg; M.on = kind; M.left = SERVE; V.ev = null; V.nt = null; if (P.isPro(c)) { L.level = 0; L.role = 1; if (kind === 'sangmu') { L.minor = P.squad(54, 4, [20, 27], Math.random, c.player); P.review(c, true); } } note(c, kind === 'sangmu' ? `${ARMY.name}에 입대했다. 2군 리그에서 뛰며 복무한다` : '현역으로 입대했다. 전역까지 18개월', true);
  }
  function discharge(c) {
    const V = c.life, M = V.mil, was = M.on, lost = []; M.on = null; M.left = 0; M.st = 'done'; M.by = was === 'sangmu' ? ARMY.name : '현역 복무'; if (was === 'active') { for (const id in c.player.stats) { const d = Math.random() < .6 ? 1 + Math.floor(Math.random() * 2) : 0; if (d) { c.player.stats[id] = Math.max(20, c.player.stats[id] - d); lost.push(`${sName(c, id)} -${d}`); } } c.body.fit = Math.min(90, c.body.fit + 8); }
    if (P.isPro(c)) { c.lg.minor = P.farm(c); c.lg.form = 0; if (!c.lg.over && c.date.month >= 3) { c.lg.level = P.up(c) >= -6 ? 1 : 0; c.lg.role = 1; P.review(c, true); } } note(c, `전역했다. ${c.team.name}로 돌아간다`, true); V.ev = { id: 'back', x: { was, lost: lost.join(', ') } }; V.last = H.now(c);
  }
  const milText = c => { const M = c.life.mil; return serving(c) ? `${M.on === 'sangmu' ? ARMY.name : '현역'} 복무 중` : M.st === 'none' ? '미필' : M.st === 'exempt' ? '체육요원 편입' : '병역 마침'; };

  /* ── 세월 ── */
  const FADE = { run: 1.3, pow: .85, def: .9, arm: .8, con: .8, eye: .25, vel: 1.3, stf: 1, sta: 1, brk: .6, ctl: .3, clt: .1 };
  function spring(c) {   // 새 시즌을 맞을 때: 연봉 지급, 나이에 따른 하락
    const V = c.life, p = c.player, from = ({ early: 31, steady: 32, late: 33 }[p.growth] || 32) + OP.trait.add(c, 'fade'), a = p.age - from, out = []; if (pros(c) && c.contract && !serving(c)) { V.earned += num(c.contract.pay); V.money += num(c.contract.pay); } OP.shop.spring(c); V.fade = null; if (a <= 0) return;
    for (const id in p.stats) { const d = Math.max(0, Math.round((.5 + a * .42) * (FADE[id] || .5) * (1.25 - c.body.fit * .006) + gauss() * .5)); if (d) { p.stats[id] = Math.max(20, p.stats[id] - d); out.push(`${sName(c, id)} -${d}`); } } if (out.length) V.fade = { year: c.date.year, text: out.join(', ') };
  }
  function daily(c) {
    const V = c.life; if (!V || c.stage === 'retired') return; const s = c.player.stats; for (const k in s) if (!(V.peak[k] >= s[k])) V.peak[k] = s[k]; const o = P.mineOvr(c); if (!(V.top >= o)) { V.top = o; V.topAge = c.player.age; }
    if (V.mil.on && --V.mil.left <= 0) return discharge(c); if (pros(c)) { const L = c.lg; if (L.level && P.season1(c) && L.g !== L.dg) { L.days1 = num(L.days1) + (L.g - num(L.dg)); } L.dg = L.g; if (!V.rival && kbo(c)) makeRival(c); } if (V.inj) return heal(c); if (c.stage === 'high' && !c.tryout.official) return;
    if (c.stage !== 'high' && serving(c) !== 'active' && P.season1(c) && Math.random() < risk(c)) return injure(c); if (Y.closed(c)) return;
    const d = c.date, M = V.mil; if (kbo(c) && d.month === 8 && d.day === 25) { callAG(c); if (V.ev) return; } if (kbo(c) && d.month === 1 && d.day === 15 && agYear(d.year + 1) && !serving(c) && !V.ev && V.camp !== d.year && c.player.age <= 28) { V.camp = d.year; V.ev = { id: 'agcamp' }; return; }
    if (M.basic && winterNow(c) && d.month === 12 && !V.ev) { M.basic = 0; V.ev = { id: 'basic' }; return; }
    if (M.st === 'none' && !M.on && c.player.age >= CALL && d.month === 12 && d.day >= 10 && !V.ev && (pros(c) || c.ageFree)) { V.ev = { id: 'callup' }; return; }
    if (kbo(c) && !serving(c) && P.season1(c) && c.date.month === 7 && c.date.day === 24 && V.swap !== c.date.year && !V.ev) { V.swap = c.date.year; const L = c.lg, p = .025 + (L.level && L.role < 2 && P.mineOvr(c) >= 60 ? .12 : 0) + (!L.level && L.n >= 4 ? .08 : 0); if (!L.captain && Math.random() < p) { const x = trade(c); if (x) { V.ev = { id: 'trade', x }; return; } } } roll(c);
  }

  /* ── 은퇴와 평가 ── */
  const TIER = [[100, '시대를 넘어선 전설', '이 선수를 빼고는 한국 야구의 한 시대를 말할 수 없다.'], [62, '리그를 대표한 스타', '전성기의 이름만으로 관중석을 채우던 선수였다.'], [36, '팀의 기둥', '오랫동안 한 팀의 중심에서 자기 몫 이상을 해냈다.'], [16, '믿고 쓰는 주전', '화려하지 않아도 명단에 꼭 필요한 이름이었다.'], [5, '1군을 지킨 선수', '누구나 꿈꾸는 무대에서 제 자리를 지켜 냈다.'], [-99, '끝까지 뛴 선수', '기록은 짧지만, 마지막까지 야구를 놓지 않았다.']];
  function final(c) {
    const V = c.life || fresh(), S = proSeasons(c), n = re => c.awards.filter(a => /프로/.test(a.label || '') && re.test(a.name)).length, w = S.reduce((a, s) => a + seasonWar(c, s), 0), hard = S.reduce((a, s) => a + Math.max(0, seasonWar(c, s)) * ({ mlb: .4, npb: .12 }[s.kind] || 0), 0), A = { mvp: n(/MVP/), glove: n(/글러브|베스트나인/), title: n(/왕$|1위$/) - n(/신인왕/), rookie: n(/신인왕/), star: n(/올스타/), ring: n(/한국시리즈|월드시리즈|일본시리즈/), world: n(/챔피언십 우승/), ag: n(/아시안게임/) };
    const score = Math.max(0, w) + S.reduce((s, x) => s + (x.kind === 'mlb' ? Math.max(0, seasonWar(c, x)) * .6 + (x.total.g > 60 ? 1.2 : 0) : 0), 0) + hard + A.ag * 1.5 + A.mvp * 5 + A.glove * 1.6 + A.title * 1.3 + A.rookie * 2 + A.star * .5 + A.ring * 1.8 + A.world * 2 + S.filter(s => s.total.g > 30).length * .4, tier = TIER.find(t => score >= t[0]), clubs = {}; S.forEach(s => { if (s.total.g) { const k = String(s.team).split('→').pop(); clubs[k] = (clubs[k] || 0) + 1; } }); const top = Object.keys(clubs).sort((a, b) => clubs[b] - clubs[a])[0], vote = S.length ? Math.round(clamp((score - 40) * 2.1, 0, 99.4) * 10) / 10 : 0, p = c.player;
    const pot = OP.two.stats(p).map(s => ({ id: s.id, name: s.name, start: num(p.start && p.start[s.id]) || p.stats[s.id], peak: Math.max(num(V.peak[s.id]), p.stats[s.id]), end: p.stats[s.id], pot: p.pot[s.id] })), reach = Math.round(pot.reduce((a, x) => a + Math.min(1, x.peak / x.pot), 0) / pot.length * 100);
    return { score: Math.round(score * 10) / 10, name: tier[1], word: tier[2], war: Math.round(w * 10) / 10, A, years: S.length, clubs, top, number: top && clubs[top] >= 8 && score >= 70 ? p.number : null, vote, hall: vote >= 75, pot, reach, growth: OP.GROWTH[p.growth], best: S.slice().sort((a, b) => seasonWar(c, b) - seasonWar(c, a))[0], total: sum(c), alt: sumAlt(c), seasons: S };
  }
  function retire(c, why) { const V = c.life; c.retire = { age: c.player.age, year: c.date.year, why, from: c.stage, club: c.team.full || c.team.name }; V.dealt = c.date.year; V.desk = null; V.ev = null; V.inj = null; V.nt = null; V.mil.on = null; delete c.lgk; const f = final(c); c.log.push({ at: Y.label(c), text: `프로 ${f.years}시즌을 끝으로 은퇴` }); if (f.number != null) c.log.push({ at: '은퇴식', text: `등번호 ${f.number}번이 ${f.top}의 영구결번으로 지정` }); c.stage = 'retired'; c.game = null; }

  /* 저장을 불러올 때 빠진 자리를 채운다 */
  function ensure(c) {
    const V0 = c.life, V = c.life = Object.assign(fresh(), V0 && typeof V0 === 'object' ? V0 : {}); if (!V.mil || !['none', 'done', 'exempt'].includes(V.mil.st)) V.mil = fresh().mil; if (V0 && !V0.mil && c.player.age >= CALL) { V.mil.st = 'done'; V.mil.by = '이전 기록에서 마침'; } if (!Number.isFinite(V.mil.left)) V.mil.left = SERVE; for (const k of ['deals', 'hist', 'hurt', 'nts']) if (!Array.isArray(V[k])) V[k] = []; for (const k of ['seen', 'marks', 'peak']) if (!V[k] || typeof V[k] !== 'object') V[k] = {}; for (const k of ['ban', 'fees', 'faN']) if (V[k] != null && !Number.isFinite(V[k])) delete V[k]; if (V.agent && !OP.AGENTS.some(a => a.id === V.agent)) delete V.agent; for (const k of ['fans', 'money', 'earned', 'service', 'faAt', 'dealt', 'last', 'asvc']) if (!Number.isFinite(V[k])) V[k] = fresh()[k]; if (V.ev && !EV[V.ev.id]) V.ev = null; if (V.inj && !(V.inj.left > 0 && Array.isArray(V.inj.ids))) V.inj = null;
    if (!V0) { for (const k in c.player.stats) V.peak[k] = c.player.stats[k]; if (c.contract) { V.earned = V.money = num(c.contract.bonus) + num(c.contract.pay) * Math.max(1, pros(c) ? c.lg.n : 1); V.deals.push({ year: 2026 + num(c.contract.from), club: c.contract.club, kind: c.contract.dev ? '육성선수 입단' : '신인 계약', years: 1, bonus: num(c.contract.bonus), pay: num(c.contract.pay) }); } proSeasons(c).forEach(s => { if (s.year < c.date.year || (c.lg && c.lg.over)) { if (s.svc == null) { s.svc = s.total.g >= (hitter(c) ? 70 : c.player.pos === 'SP' ? 15 : 35) ? 1 : 0; V.service += s.svc; } } }); if (c.stage === 'pro') { const t = sum(c); for (const [k, , A] of MARKS[c.player.role]) for (const v of A) if (t[k] >= v) V.marks[k + v] = c.date.year; } }
    if (c.lgk && !(c.lgk.teams && OP.CLUBS.every(t => c.lgk.teams[t.id]))) delete c.lgk; if (kbo(c) && !V.rival) makeRival(c); OP.shop.ensure(c); return c;
  }
  /* 신인 계약을 맺은 직후 */
  function signed(c) { const V = c.life, C = c.contract; V.earned += num(C.bonus) + num(C.pay); V.money += num(C.bonus) + num(C.pay); V.deals.push({ year: cal(c), club: C.club, kind: C.dev ? '육성선수 입단' : '신인 계약', years: 1, bonus: num(C.bonus), pay: num(C.pay) }); if (proSeasons(c).length === 0 || !V.faSet) { V.faSet = 1; V.faAt = c.seasons.filter(s => s && s.kind === 'univ').length >= 4 ? FA - 1 : FA; } c.ageFree = 0; c.draftFrom = 0; if (!findRival(c)) makeRival(c); if (OP.alum) OP.alum.enter(c); }
  return { ARMY, SERVE, CALL, serving, free, kbo, away, milText, nextAG, agOdds, joinAG, canServe, armyOdds, applyArmy, enlist, post, scoutUS, goDirect, goHome, cupName, prize, note, kit: { say, more, fat, mood, trust, fans, flow, pay, hitter, pro, live, winter, main, power, wise, form, won, num }, FA, LAST, fresh, cal, war, seasonWar, sum, sumAlt, versus, findRival, wrap, marks, ahead, due, desk, ask, askOffer, accept, transfer, trade, wish, hurt, wait, view, choose, daily, spring, ntOn, ntToday, ntRoster, ntResult, ntSkip, NROUND, final, retire, ensure, signed, risk, EV, josa };
})();
