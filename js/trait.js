/* trait.js — 선수를 만들 때 무작위로 뽑는 특성. 효과의 정의와, 다른 규칙이 가져다 쓰는 계산을 둔다. 화면과 무관하다.
   쓰는 값: pot 잠재력, st 시작 능력(all이면 전체), xp 경험치 %, fat 피로 배율, rest 밤 회복, cond 평소 컨디션, swing 컨디션 기복,
   great 훈련 대성공 확률, risk 부상 배율, fade 늦춰지는 노쇠(년), big 대회·포스트시즌 능력, month 달마다 능력, far 해외 능력,
   when [상황, 능력] 경기 중에만, fans·scout·trust·money 시작할 때 한 번 */
window.OP = window.OP || {};

OP.RANKS = { flaw: { name: '약점', p: 10 }, common: { name: '일반', p: 50 }, rare: { name: '희귀', p: 27 }, epic: { name: '영웅', p: 10 }, legend: { name: '전설', p: 3 } };
OP.TRAITS = [
  /* 일반 */
  { id: 'steady', rank: 'common', name: '부지런함', desc: '모든 경험치 +6%', xp: { all: 6 } },
  { id: 'tough', rank: 'common', name: '튼튼한 몸', desc: '부상 위험 -25%', risk: .75 },
  { id: 'sleep', rank: 'common', name: '잘 자는 체질', desc: '밤마다 피로 회복 +3', rest: 3 },
  { id: 'smile', rank: 'common', name: '밝은 성격', desc: '평소 컨디션 +6', cond: 6 },
  { id: 'family', rank: 'common', name: '집안의 지원', desc: '5,000만 원을 가지고 시작', money: 5000 },
  { id: 'polite', rank: 'common', name: '감독의 첫인상', desc: '입단 테스트 뒤 감독 신뢰 +12', trust: 12 },
  { id: 'local', rank: 'common', name: '동네 스타', desc: '인기 +10, 스카우트 관심 +5로 시작', fans: 10, scout: 5 },
  { id: 'hcon', rank: 'common', side: 'hitter', name: '안타 본능', desc: '컨택 +2, 컨택 잠재력 +5', st: { con: 2 }, pot: { con: 5 } },
  { id: 'hpow', rank: 'common', side: 'hitter', name: '장타 체질', desc: '파워 +2, 파워 잠재력 +5', st: { pow: 2 }, pot: { pow: 5 } },
  { id: 'heye', rank: 'common', side: 'hitter', name: '매의 눈', desc: '선구안 +2, 선구안 잠재력 +5', st: { eye: 2 }, pot: { eye: 5 } },
  { id: 'hrun', rank: 'common', side: 'hitter', name: '빠른 발', desc: '주루 +3, 주루 잠재력 +6', st: { run: 3 }, pot: { run: 6 } },
  { id: 'hdef', rank: 'common', side: 'hitter', name: '부드러운 손', desc: '수비 +3, 수비 잠재력 +6', st: { def: 3 }, pot: { def: 6 } },
  { id: 'harm', rank: 'common', side: 'hitter', name: '강한 어깨', desc: '송구 +3, 송구 잠재력 +6', st: { arm: 3 }, pot: { arm: 6 } },
  { id: 'pvel', rank: 'common', side: 'pitcher', name: '빠른 팔', desc: '구속 +2, 구속 잠재력 +5', st: { vel: 2 }, pot: { vel: 5 } },
  { id: 'pctl', rank: 'common', side: 'pitcher', name: '정교한 손목', desc: '제구 +2, 제구 잠재력 +5', st: { ctl: 2 }, pot: { ctl: 5 } },
  { id: 'pstf', rank: 'common', side: 'pitcher', name: '묵직한 공', desc: '구위 +2, 구위 잠재력 +5', st: { stf: 2 }, pot: { stf: 5 } },
  { id: 'psta', rank: 'common', side: 'pitcher', name: '지치지 않는 어깨', desc: '체력 +3, 체력 잠재력 +6', st: { sta: 3 }, pot: { sta: 6 } },
  { id: 'pbrk', rank: 'common', side: 'pitcher', name: '손끝 감각', desc: '변화구 +2, 변화구 잠재력 +5', st: { brk: 2 }, pot: { brk: 5 } },
  { id: 'pclt', rank: 'common', side: 'pitcher', name: '강심장', desc: '위기관리 +3, 위기관리 잠재력 +6', st: { clt: 3 }, pot: { clt: 6 } },
  /* 희귀 */
  { id: 'grind', rank: 'rare', name: '연습벌레', desc: '모든 경험치 +12%', xp: { all: 12 } },
  { id: 'spark', rank: 'rare', name: '번뜩이는 감각', desc: '훈련이 대성공할 확률 +8%', great: .08 },
  { id: 'iron', rank: 'rare', name: '무쇠 몸', desc: '부상 위험 -45%', risk: .55 },
  { id: 'stage', rank: 'rare', name: '큰 경기 체질', desc: '대회, 포스트시즌, 국가대표 경기에서 모든 능력 +4', big: 4 },
  { id: 'springm', rank: 'rare', name: '봄을 여는 선수', desc: '3~5월에 모든 능력 +3', month: [3, 5, 3] },
  { id: 'summer', rank: 'rare', name: '여름 사나이', desc: '6~8월에 모든 능력 +3', month: [6, 8, 3] },
  { id: 'autumn', rank: 'rare', name: '가을 사나이', desc: '9~11월에 모든 능력 +4', month: [9, 11, 4] },
  { id: 'abroad', rank: 'rare', name: '낯선 무대 체질', desc: '미국과 일본에서 뛸 때 모든 능력 +4', far: 4 },
  { id: 'hclutch', rank: 'rare', side: 'hitter', name: '해결사', desc: '주자가 득점권에 있으면 컨택 +6, 파워 +6', when: ['risp', { con: 6, pow: 6 }] },
  { id: 'hfirst', rank: 'rare', side: 'hitter', name: '첫 타석의 집중력', desc: '경기 첫 타석에서 컨택 +7, 선구안 +7', when: ['first', { con: 7, eye: 7 }] },
  { id: 'hlefty', rank: 'rare', side: 'hitter', name: '좌투수 사냥꾼', desc: '왼손 투수를 만나면 컨택 +6, 파워 +6', when: ['lefty', { con: 6, pow: 6 }] },
  { id: 'hlate', rank: 'rare', side: 'hitter', name: '역전의 명수', desc: '뒤지고 있으면 컨택 +5, 파워 +5', when: ['behind', { con: 5, pow: 5 }] },
  { id: 'pclutch', rank: 'rare', side: 'pitcher', name: '위기에 강한 투수', desc: '득점권 위기에서 제구 +6, 구위 +6', when: ['risp', { ctl: 6, stf: 6 }] },
  { id: 'pearly', rank: 'rare', side: 'pitcher', name: '기선 제압', desc: '1~3회에 구속 +4, 구위 +5', when: ['early', { vel: 4, stf: 5 }] },
  { id: 'plate', rank: 'rare', side: 'pitcher', name: '뒷문 지킴이', desc: '7회부터 제구 +5, 구위 +5', when: ['late', { ctl: 5, stf: 5 }] },
  /* 영웅 */
  { id: 'blood', rank: 'epic', name: '타고난 야구 핏줄', desc: '모든 잠재력 +4', pot: { all: 4 } },
  { id: 'ready', rank: 'epic', name: '완성형 신인', desc: '모든 능력 +4로 시작', st: { all: 4 } },
  { id: 'young', rank: 'epic', name: '세월을 거스르는 몸', desc: '나이에 따른 하락이 3년 늦게 시작', fade: 3 },
  { id: 'engine', rank: 'epic', name: '강철 체력', desc: '훈련과 경기의 피로 -20%, 밤마다 회복 +2', fat: .8, rest: 2 },
  { id: 'starborn', rank: 'epic', name: '스타의 탄생', desc: '인기 +20, 스카우트 관심 +20, 1억 원으로 시작', fans: 20, scout: 20, money: 10000 },
  { id: 'hbomb', rank: 'epic', side: 'hitter', name: '거포의 운명', desc: '파워 +4, 파워 잠재력 +11', st: { pow: 4 }, pot: { pow: 11 } },
  { id: 'hmach', rank: 'epic', side: 'hitter', name: '타격 기계', desc: '컨택 +4, 컨택 잠재력 +9, 선구안 잠재력 +5', st: { con: 4 }, pot: { con: 9, eye: 5 } },
  { id: 'hwall', rank: 'epic', side: 'hitter', name: '그라운드의 마술사', desc: '수비 +6, 수비와 송구 잠재력 +11', st: { def: 6 }, pot: { def: 11, arm: 11 } },
  { id: 'pfire', rank: 'epic', side: 'pitcher', name: '파이어볼러', desc: '구속 +4, 구속 잠재력 +11', st: { vel: 4 }, pot: { vel: 11 } },
  { id: 'pmagic', rank: 'epic', side: 'pitcher', name: '마구', desc: '변화구 +4, 변화구 잠재력 +11', st: { brk: 4 }, pot: { brk: 11 } },
  { id: 'pedge', rank: 'epic', side: 'pitcher', name: '바늘구멍 제구', desc: '제구 +4, 제구 잠재력 +11', st: { ctl: 4 }, pot: { ctl: 11 } },
  /* 전설 */
  { id: 'gift', rank: 'legend', name: '하늘이 내린 재능', desc: '모든 잠재력 +7, 모든 경험치 +6%', pot: { all: 7 }, xp: { all: 6 } },
  { id: 'phoenix', rank: 'legend', name: '불사조', desc: '부상 위험 -70%, 나이에 따른 하락이 5년 늦게 시작', risk: .3, fade: 5 },
  { id: 'judge', rank: 'legend', name: '승부의 지배자', desc: '대회, 포스트시즌, 국가대표 경기에서 모든 능력 +7, 어디서든 7회부터 +4', big: 7, when: ['late', { all: 4 }] },
  { id: 'hking', rank: 'legend', side: 'hitter', name: '4할의 꿈', desc: '컨택과 선구안 +5, 두 능력 잠재력 +13', st: { con: 5, eye: 5 }, pot: { con: 13, eye: 13 } },
  { id: 'pking', rank: 'legend', side: 'pitcher', name: '난공불락', desc: '제구와 구위 +5, 두 능력 잠재력 +13', st: { ctl: 5, stf: 5 }, pot: { ctl: 13, stf: 13 } },
  /* 약점: 잃는 것이 있지만 얻는 것도 있다 */
  { id: 'glass', rank: 'flaw', name: '유리 몸', desc: '부상 위험 +60%. 대신 모든 잠재력 +3', risk: 1.6, pot: { all: 3 } },
  { id: 'lazy', rank: 'flaw', name: '게으른 천재', desc: '모든 경험치 -15%. 대신 모든 잠재력 +6', xp: { all: -15 }, pot: { all: 6 } },
  { id: 'moody', rank: 'flaw', name: '기분파', desc: '컨디션이 크게 출렁임. 대신 평소 컨디션 +4', swing: 1.8, cond: 4 },
  { id: 'temper', rank: 'flaw', name: '다혈질', desc: '감독 신뢰 -12. 대신 인기 +12', trust: -12, fans: 12 },
  { id: 'fastage', rank: 'flaw', name: '짧고 굵게', desc: '나이에 따른 하락이 2년 빠름. 대신 모든 경험치 +12%', fade: -2, xp: { all: 12 } },
  { id: 'stagefr', rank: 'flaw', name: '무대 울렁증', desc: '대회와 포스트시즌에서 모든 능력 -4. 대신 모든 경험치 +10%', big: -4, xp: { all: 10 } },
  { id: 'hslow', rank: 'flaw', side: 'hitter', name: '무거운 발', desc: '주루 -5, 주루 잠재력 -15. 대신 파워 잠재력 +8', st: { run: -5 }, pot: { run: -15, pow: 8 } },
  { id: 'hstone', rank: 'flaw', side: 'hitter', name: '돌글러브', desc: '수비 -5, 수비 잠재력 -12. 대신 컨택 잠재력 +7', st: { def: -5 }, pot: { def: -12, con: 7 } },
  { id: 'pwild', rank: 'flaw', side: 'pitcher', name: '거친 강속구', desc: '제구 -4, 제구 잠재력 -8. 대신 구속 잠재력 +10', st: { ctl: -4 }, pot: { ctl: -8, vel: 10 } },
  { id: 'pshort', rank: 'flaw', side: 'pitcher', name: '짧은 호흡', desc: '체력 -6, 체력 잠재력 -15. 대신 구위 잠재력 +8', st: { sta: -6 }, pot: { sta: -15, stf: 8 } }
];

OP.trait = (() => {
  const { rng, clamp } = OP.util, MAP = {}, SLOTS = 3, DRAWS = 5, num = v => Number(v) || 0; OP.TRAITS.forEach(t => { MAP[t.id] = t; });
  const RK = Object.keys(OP.RANKS), SUM = RK.reduce((a, k) => a + OP.RANKS[k].p, 0), WAYS = [{ role: 'hitter' }, { role: 'pitcher' }, { role: 'hitter', two: 1 }];
  const fits = (t, p) => !t.side || !!p.two || t.side === p.role;
  /* 뽑기 번호 하나가 가리키는 특성. 등급은 역할과 상관없이 같고, 특성은 그 역할이 쓸 수 있는 것에서 고른다 */
  function of(seed, p) { const r = rng(seed); let u = r() * SUM, k = RK[0]; for (const q of RK) { k = q; if ((u -= OP.RANKS[q].p) < 0) break; } const A = OP.TRAITS.filter(t => t.rank === k && fits(t, p)); return A[Math.floor(r() * A.length)].id; }

  /* ── 뽑기 ── d.ts: 뽑기 번호(여분 한 칸 포함), d.hold: 고정한 칸, d.draws: 남은 횟수 */
  const slots = d => SLOTS + (d.boost && d.boost.slot ? 1 : 0), left = d => num(d.draws) + 2 * num(d.boost && d.boost.draw), drawn = d => Array.isArray(d.ts);
  function mend(d) {
    if (!Number.isFinite(d.draws)) d.draws = DRAWS; if (d.ts && !(Array.isArray(d.ts) && d.ts.length === SLOTS + 1 && d.ts.every(Number.isFinite))) d.ts = null; if (left(d) < 0) d.draws = -2 * num(d.boost && d.boost.draw); if (!drawn(d) || !(d.hold >= 0 && d.hold < slots(d))) delete d.hold;
  }
  function draw(d) {
    if (left(d) <= 0) return false; const keep = drawn(d) && d.hold != null ? d.hold : -1, old = d.ts; let a, n = 0;
    do { a = Array.from({ length: SLOTS + 1 }, (_, i) => i === keep ? old[i] : Math.floor(Math.random() * 4294967295)); } while (n++ < 400 && !WAYS.every(p => new Set(a.map(s => of(s, p))).size === a.length));   // 어느 역할로 바꿔도 겹치지 않게
    d.ts = a; d.draws--; return true;
  }
  const hold = (d, i) => { if (d.hold === i) delete d.hold; else d.hold = i; };
  const ids = d => drawn(d) ? d.ts.slice(0, slots(d)).map(s => of(s, d)) : [];
  const list = p => (Array.isArray(p.traits) ? p.traits : []).map(id => MAP[id]).filter(Boolean);

  /* ── 효과 ── */
  const add = (c, k) => list(c.player).reduce((a, t) => a + num(t[k]), 0), mul = (c, k) => list(c.player).reduce((a, t) => a * (t[k] == null ? 1 : t[k]), 1);
  const both = (o, id) => o ? num(o.all) + num(o[id]) : 0, sumOf = (A, k, id) => A.reduce((a, t) => a + both(t[k], id), 0);
  const learn = (c, id) => 1 + sumOf(list(c.player), 'xp', id) / 100;
  /* 달과 무대에 따라 모든 능력에 더해지는 값 */
  const flat = c => list(c.player).reduce((a, t) => a + (t.month && c.date.month >= t.month[0] && c.date.month <= t.month[1] ? t.month[2] : 0) + (t.far && ['mlb', 'npb'].includes(c.stage) ? t.far : 0), 0);
  const bigGame = (c, cup) => cup ? add(c, 'big') : 0;

  /* 경기 중의 상황. 타석이 시작될 때마다 내 능력치를 다시 맞춘다 */
  const NOW = {
    risp: G => !!(G.bases[1] || G.bases[2]), late: G => G.inn >= 7, early: G => G.inn <= 3, first: (G, m) => m.line.pa === 0,
    lefty: G => { const s = G.sides[0]; return G.half === 1 && s.pitchers[s.pit].hand === 'L'; }, behind: G => { const [a, b] = OP.game.score(G); return b < a; }
  };
  /* 지금 켜진 특성의 이름을 돌려준다 */
  function tune(G) {
    const on = []; for (const [m, side] of [[OP.game.myBat(G), 'hitter'], [OP.game.myPit(G), 'pitcher']]) {
      if (!m || !Array.isArray(m.tr)) continue; const A = m.tr.map(id => MAP[id]).filter(t => t && t.when && (!t.side || t.side === side)); if (!A.length) continue; if (!m.b0) m.b0 = Object.assign({}, m.stats);
      const hot = A.filter(t => NOW[t.when[0]](G, m)); for (const k in m.b0) m.stats[k] = clamp(m.b0[k] + hot.reduce((a, t) => a + both(t.when[1], k), 0), 1, 100); if ((G.half ? 'hitter' : 'pitcher') === side) hot.forEach(t => on.push(t.name));
    } return on;
  }
  /* 입단할 때 한 번 */
  function start(c) { const V = c.life, S = c.hs; V.fans = clamp(V.fans + add(c, 'fans'), 0, 100); S.scout = clamp(S.scout + add(c, 'scout'), 0, 100); V.money += add(c, 'money'); }
  function ensure(p) { if (p.traits == null) return; if (!Array.isArray(p.traits)) { delete p.traits; return; } p.traits = p.traits.filter((id, i, a) => MAP[id] && a.indexOf(id) === i).slice(0, SLOTS + 1); }
  return { MAP, SLOTS, DRAWS, fits, of, slots, left, drawn, mend, draw, hold, ids, list, add, mul, sumOf, learn, flat, bigGame, tune, start, ensure };
})();
