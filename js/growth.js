/* growth.js — 하루 일정, 훈련, 경험치, 피로와 컨디션. 화면과 무관하다.
   하루 행동력은 3. 훈련이나 휴식으로 채우거나, 연습 경기 하나에 모두 쓴다. */
window.OP = window.OP || {};

/* xp: 능력별 기본 경험치, fat: 피로, move: 3D 동작 */
OP.TRAIN = {
  bat:    { name: '타격 훈련', roles: ['hitter'], xp: { con: 8, eye: 4 }, fat: 9, move: 'bat', desc: '배팅 케이지에서 공을 끝까지 보고 친다' },
  field:  { name: '수비 훈련', roles: ['hitter'], xp: { def: 8, arm: 5 }, fat: 9, move: 'field', desc: '펑고를 받고 정확히 던진다' },
  run:    { name: '주루 훈련', roles: ['hitter'], xp: { run: 11 }, fat: 11, move: 'run', desc: '스타트와 베이스러닝을 반복한다' },
  pitch:  { name: '투구 훈련', roles: ['pitcher'], xp: { stf: 7, vel: 4 }, fat: 12, move: 'pitch', prof: 'FF', desc: '불펜에서 포심을 힘 있게 던진다' },
  ctl:    { name: '제구 훈련', roles: ['pitcher'], xp: { ctl: 9, clt: 3 }, fat: 9, move: 'pitch', desc: '포수 미트의 네 귀퉁이를 노린다' },
  brk:    { name: '변화구 훈련', roles: ['pitcher'], xp: { brk: 6 }, fat: 9, move: 'pitch', prof: 'pick', desc: '구종 하나를 골라 다듬거나 새로 익힌다' },
  duo:    { name: '투타 병행 훈련', roles: ['two'], xp: { con: 3, pow: 2, eye: 1, ctl: 4, stf: 3, vel: 2 }, fat: 13, move: 'bat', desc: '라이브 배팅과 불펜 투구를 이어서 한다. 겸업 선수만 할 수 있다' },
  weight: { name: '웨이트 트레이닝', roles: ['hitter', 'pitcher'], xp: { pow: 10, vel: 8 }, fat: 13, move: 'weight', desc: '하체와 코어를 키운다' },
  body:   { name: '체력 훈련', roles: ['hitter', 'pitcher'], xp: { sta: 9 }, fit: 9, fat: 10, move: 'jog', desc: '오래 달려 지치지 않는 몸을 만든다' },
  rest:   { name: '휴식', roles: ['hitter', 'pitcher'], xp: {}, fat: -11, move: 'rest', desc: '몸을 풀고 푹 쉰다' }
};
OP.CONDITIONS = [
  { min: 80, id: 'best', name: '최상', add: 4, train: 1.15 }, { min: 62, id: 'good', name: '좋음', add: 2, train: 1.07 },
  { min: 42, id: 'mid', name: '보통', add: 0, train: 1 }, { min: 24, id: 'bad', name: '나쁨', add: -3, train: .88 }, { min: -1, id: 'worst', name: '매우 나쁨', add: -6, train: .72 }
];

OP.growth = (() => {
  const { clamp, gauss } = OP.util, SLOTS = 3, LIMIT = 85, MAXP = 5, LEARN = 220, WD = '일월화수목금토';
  const fresh = () => ({ fat: 0, cond: 55, fit: 30, fitXp: 0 });
  const cond = c => OP.CONDITIONS.find(x => c.body.cond >= x.min);
  const need = v => Math.round(225 + Math.max(0, v - 30) * 15);          // 다음 능력치까지 필요한 경험치
  const needP = v => Math.round(45 + v * 1.1);

  /* 나이와 성장형에 따른 속도 */
  function pace(type, age) { const T = { early: [1.18, .95, .78], steady: [1, 1, 1], late: [.86, 1.05, 1.22] }[type] || [1, 1, 1]; return (age <= 18 ? T[0] : age <= 23 ? T[1] : T[2]) * (age < 30 ? 1 : age < 33 ? .75 : age < 36 ? .5 : .3); }
  /* 잠재력에 가까울수록 더디게 자란다. 숫자는 숨기고 이 속도로 느끼게 한다. */
  const room = (v, pot) => v >= pot ? .04 : Math.max(.1, Math.min(1, Math.pow((pot - v) / 26, .75)));

  /* 경기에서 쓰는 능력치: 컨디션과 쌓인 피로가 더해진다 */
  function effective(c) {
    const kit = OP.shop ? OP.shop.gear(c) : {}, add = cond(c).add + OP.trait.flat(c) - (c.body.fat > 60 ? Math.ceil((c.body.fat - 60) / 12) : 0), o = {}; for (const k in c.player.stats) o[k] = clamp(c.player.stats[k] + add + (kit[k] || 0), 1, 100); return o;
  }
  const energy = c => clamp(1 - Math.max(0, c.body.fat - 15) * .006, .5, 1);   // 투수가 마운드에 오를 때의 체력

  /* 경험치를 넣고 오른 능력치를 돌려준다 */
  function give(c, xp, rate, R) {
    const p = c.player, k = pace(p.growth, p.age) * (p.two ? .86 : 1) * (OP.shop ? OP.shop.learn(c) : 1);   // 두 가지를 함께 익히면 조금 더디다
    for (const id in xp) {
      if (p.stats[id] == null || !xp[id]) continue; const g = xp[id] * rate * k * OP.trait.learn(c, id) * room(p.stats[id], p.pot[id]); R.xp[id] = (R.xp[id] || 0) + g; p.xp[id] = (p.xp[id] || 0) + g; R.slow[id] = room(p.stats[id], p.pot[id]) < .42;
      while (p.stats[id] < 100 && p.xp[id] >= need(p.stats[id])) { p.xp[id] -= need(p.stats[id]); p.stats[id]++; R.up[id] = (R.up[id] || 0) + 1; if (p.stats[id] % 10 === 0) c.log.push({ at: label(c), text: `${OP.two.stats(p).find(s => s.id === id).name} ${p.stats[id]} 달성` }); }
    }
  }
  function prof(c, id, xp, R) {
    const p = c.player; if (!OP.PITCHES[id]) return;
    if (p.pitches[id] == null) {
      if (Object.keys(p.pitches).length >= MAXP) return; p.learn[id] = (p.learn[id] || 0) + xp; R.learn = { id, v: Math.min(1, p.learn[id] / LEARN) };
      if (p.learn[id] >= LEARN) { p.pitches[id] = Math.round(14 + p.stats.brk * .35); delete p.learn[id]; R.fresh = id; c.log.push({ at: label(c), text: `${OP.PITCHES[id].name} 습득` }); } return;
    }
    p.pxp[id] = (p.pxp[id] || 0) + xp; while (p.pitches[id] < 99 && p.pxp[id] >= needP(p.pitches[id])) { p.pxp[id] -= needP(p.pitches[id]); p.pitches[id]++; R.pup[id] = (R.pup[id] || 0) + 1; }
  }
  const report = () => ({ xp: {}, up: {}, pup: {}, slow: {}, fit: 0, great: [], days: 0, fat0: 0, note: '' });
  const load = c => (1.12 - c.body.fit * .0045) * OP.trait.mul(c, 'fat');     // 기초 체력이 좋을수록 덜 지친다
  const addFat = (c, v) => { c.body.fat = clamp(c.body.fat + v, 0, 100); };

  /* 자고 일어나면: 피로 회복, 컨디션 변동, 날짜 */
  function night(c) {
    const b = c.body; addFat(c, -(8 + b.fit * .1 + (OP.shop ? OP.shop.rest(c) : 0) + OP.trait.add(c, 'rest'))); b.cond = clamp(b.cond + ((78 + (OP.shop ? OP.shop.cond(c) : 0) + OP.trait.add(c, 'cond') - b.fat * .62) - b.cond) * .38 + gauss() * 9 * OP.trait.mul(c, 'swing'), 0, 100); const d = new Date(Date.UTC(2026 + c.date.year + (c.date.month < 3 ? 1 : 0), c.date.month - 1, c.date.day + 1));
    const was = c.date.month; c.date.month = d.getUTCMonth() + 1; c.date.day = d.getUTCDate();
    const spring = was === 2 && c.date.month === 3; if (spring) { c.date.year++; c.player.age++; }
    if (high(c)) { if (spring) { c.log.push({ at: label(c), text: `${c.date.year}학년 진급` }); if (OP.shop) OP.shop.spring(c); } OP.hs.daily(c); } else if (c.stage !== 'retired') { if (spring) OP.pro.nextYear(c); OP.pro.daily(c); } if (c.life) OP.life.daily(c);
  }
  const weekday = c => WD[new Date(Date.UTC(2026 + c.date.year + (c.date.month < 3 ? 1 : 0), c.date.month - 1, c.date.day)).getUTCDay()];
  const high = c => !c.stage || c.stage === 'high', year = c => high(c) ? `${c.date.year}학년` : OP.pro.label(c);
  const label = c => `${year(c)} ${c.date.month}월`, today = c => `${year(c)} ${c.date.month}월 ${c.date.day}일 (${weekday(c)})`;
  /* 일정이 멈추는 때: 드래프트 날, 은퇴 뒤, 그리고 신인 계약이 끝나는 날(6단계에서 이어진다) */
  const closed = c => OP.pro.closed(c);
  const matchDay = c => high(c) ? OP.hs.today(c) : OP.pro.today(c);

  /* 경기 전후의 짧은 훈련 한 가지 */
  function drill(c, id, pick, k, R) {
    const t = OP.TRAIN[id]; if (!t || c.body.fat >= LIMIT || OP.life.hurt(c)) return; if (id === 'rest') { addFat(c, -8); return; } const rate = cond(c).train * k * .55; give(c, t.xp, rate, R); if (t.prof && c.player.pitches) prof(c, t.prof === 'FF' ? 'FF' : pick, 9 * rate, R); if (t.fit) { const b = c.body; b.fitXp += t.fit * rate; while (b.fit < 90 && b.fitXp >= need(b.fit) * .36) { b.fitXp -= need(b.fit) * .36; b.fit++; R.fit++; } } addFat(c, t.fat * load(c) * .4 * k);
  }
  /* 하루 훈련. plan: 훈련 이름 3개, pick: 변화구 훈련에서 고른 구종 */
  function day(c, plan, pick, R = report()) {
    if (!R.days) R.fat0 = c.body.fat; const seen = {}; if (OP.life.hurt(c)) { plan = ['rest', 'rest', 'rest']; R.note = OP.life.serving(c) ? '현역 복무 중에는 훈련할 수 없습니다.' : '부상 중이라 훈련 대신 재활했습니다.'; }
    for (const id of plan) {
      const t = OP.TRAIN[id]; if (!t || !OP.two.fits(c.player, t)) continue;
      if (id === 'rest' || c.body.fat >= LIMIT) { if (id !== 'rest') R.forced = (R.forced || 0) + 1; addFat(c, OP.TRAIN.rest.fat); continue; }
      const n = seen[id] = (seen[id] || 0) + 1, tired = c.body.fat > 50 ? 1 - (c.body.fat - 50) * .012 : 1, great = Math.random() < .07 + (c.body.cond >= 80 ? .05 : 0) + OP.trait.add(c, 'great'), rate = cond(c).train * tired * (n === 1 ? 1 : n === 2 ? .85 : .68) * (great ? 1.8 : 1) * (.92 + Math.random() * .16);
      give(c, t.xp, rate, R); if (great) R.great.push(t.name);
      if (t.prof && c.player.pitches) prof(c, t.prof === 'FF' ? 'FF' : pick, (t.prof === 'FF' ? 9 : 15) * rate * (.75 + c.player.stats.brk * .006), R);
      if (t.fit) { const b = c.body; b.fitXp += t.fit * rate; while (b.fit < 90 && b.fitXp >= need(b.fit) * .36) { b.fitXp -= need(b.fit) * .36; b.fit++; R.fit++; } }
      addFat(c, t.fat * load(c));
    }
    if (high(c)) OP.hs.trained(c, plan.filter(k => k !== 'rest').length); R.days++; night(c); return R;
  }
  /* 같은 일정을 되풀이한다. 지치면 스스로 멈춘다. */
  function repeat(c, plan, pick, days) {
    const R = report(); for (let i = 0; i < days && !closed(c) && !matchDay(c) && !OP.life.wait(c); i++) { day(c, plan, pick, R); const next = plan.reduce((s, id) => s + (OP.TRAIN[id] ? OP.TRAIN[id].fat : 0) * load(c), 0); if (i < days - 1 && c.body.fat + next > 78 && next > 0) { R.note = '피로가 쌓여 일정을 멈췄습니다. 휴식을 섞어 주세요.'; break; } if (matchDay(c)) R.note = '경기일이라 일정을 멈췄습니다.'; } if (OP.life.wait(c)) R.note = '선택할 일이 생겨 일정을 멈췄습니다.'; return R;
  }
  const canGame = c => !closed(c) && c.body.fat < 70;

  /* 경기 경험. 직접 조작한 타석·등판이 많을수록 더 배운다. */
  function game(c, G, scale = { xp: 1, fat: 1 }, R = report()) {
    const p = c.player, two = !!G.two; if (!R.days) R.fat0 = c.body.fat; let xp = {}, fat = 6;
    const bat = l => {
      const part = Math.min(1, (l.pa + 1) / 4), gl = G.log.filter(e => e.glove && !e.good && !/실책/.test(e.text)).length;
      const x = { con: 7 + l.h * 15 + l.rbi * 6, pow: 4 + l.hr * 55 + l.t * 22 + l.d * 18 + l.rbi * 3, eye: 7 + l.bb * 18, run: 6 + l.r * 10 + l.t * 14 + l.sh * 8 + (l.sb || 0) * 14, def: 8 + gl * 7 - l.e * 4, arm: 5 + gl * 4 }; const F = G.fd || {}; x.def += (F.ok || 0) * 9 + (F.n || 0) * 3; x.arm += (F.ok || 0) * 6 + (F.n || 0) * 2; const dh = !OP.game.fieldPos(G); if (two && dh) { x.def = 2; x.arm = 2; } for (const k in x) x[k] *= .5 + part * .5; return { x, f: 14 * part + (two && !dh ? 6 : 0), why: [l.h && `안타 ${l.h}`, l.hr && `홈런 ${l.hr}`, l.rbi && `타점 ${l.rbi}`, l.bb && `볼넷 ${l.bb}`, l.r && `득점 ${l.r}`, l.sb && `도루 ${l.sb}`, gl && `수비 ${gl}`].filter(Boolean) };
    }, pit = (l, dec) => {
      const inn = l.o / 3, clean = !l.r && l.o >= 3, d = { 승: 18, 세이브: 24, 홀드: 18 }[dec] || 0; for (const k in p.pitches) prof(c, k, l.n * .3, R);
      return { x: { vel: 3 + l.k * 4 + l.n * .08, ctl: 4 + inn * 5 - l.bb * 3, stf: 3 + l.k * 9, sta: l.n * .45, brk: 3 + l.k * 4 + l.n * .1, clt: 4 + (clean ? 16 : 0) + d + inn * 2, ...(two ? { def: 5, arm: 5 } : {}) }, f: 2 + l.n * .42, why: [`${OP.game.ip(l.o)}이닝`, l.k && `탈삼진 ${l.k}`, clean && '무실점', dec].filter(Boolean) };
    };
    const B = OP.game.myBat(G), Q = OP.game.myPit(G), parts = [B && G.sides[1].wait !== B && bat(B.line), Q && Q.used && pit(Q.line, Q.dec)].filter(Boolean);
    if (!parts.length) { xp = two ? { con: 2, eye: 2, ctl: 2, clt: 2 } : p.role === 'hitter' ? { con: 3, eye: 3, def: 3 } : { ctl: 3, clt: 3, brk: 2 }; fat = 3; R.why = ['벤치에서 경기를 지켜봄']; }
    else { R.why = []; parts.forEach(q => { Object.assign(xp, q.x); fat += q.f; R.why.push(...q.why); }); if (parts.length > 1) fat -= 6; }
    for (const k in xp) xp[k] = Math.max(1, xp[k]); const a = G.mine || 0, au = G.auto || 0; R.direct = a + au ? a / (a + au) : 1; give(c, xp, 1.15 * (.6 + .4 * R.direct) * scale.xp, R); addFat(c, fat * load(c) * scale.fat); R.days++; night(c); return R;
  }
  function forfeit(c) { addFat(c, 10); night(c); }
  /* 예전 저장에 빠진 자리를 채우고, 잘못된 값은 처음 상태로 돌린다 */
  function mend(c) {
    const f = v => Number.isFinite(v), p = c.player; OP.trait.ensure(p); if (!c.body || !['fat', 'cond', 'fit', 'fitXp'].every(k => f(c.body[k]))) c.body = fresh(); if (!p.xp || !Object.values(p.xp).every(f)) p.xp = {};
    if (p.pitches) for (const k of ['pxp', 'learn']) if (!p[k] || !Object.keys(p[k]).every(q => OP.PITCHES[q] && f(p[k][q]))) p[k] = {};
    if (!['year', 'month', 'day'].every(k => f(c.date[k])) || !OP.GROWTH[p.growth]) { c.date = { year: 1, month: 3, day: 2 }; p.growth = OP.GROWTH[p.growth] ? p.growth : 'steady'; }
    if (!['univ', 'indie', 'pro', 'mlb', 'npb', 'retired'].includes(c.stage)) c.stage = 'high'; if (!OP.hs || !OP.schoolById(c.team && c.team.id)) return c; c.stage === 'high' ? OP.hs.ensure(c) : OP.pro.ensure(c); return OP.life.ensure(c);
  }
  return { SLOTS, LIMIT, MAXP, LEARN, fresh, give, cond, need, needP, effective, energy, day, repeat, game, forfeit, drill, report, high, matchDay, canGame, closed, today, label, load, mend };
})();
