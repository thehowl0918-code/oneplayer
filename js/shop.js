/* shop.js — 번 돈을 쓰는 곳: 장비, 전담팀, 집과 차, 투자, 나눔. 금액 단위는 만 원. 화면과 무관하다. */
window.OP = window.OP || {};

/* 해마다 비용을 내는 것. tiers: [이름, 연간 비용, 효과, 설명] */
OP.SHOP = {
  bat:   { kind: 'gear', side: 'hitter', name: '맞춤 배트', text: n => `컨택 +${n}, 파워 +${n}`, tiers: [['손에 맞춘 배트', 400, 1], ['장인이 깎은 배트', 5000, 2], ['몸을 측정해 만든 배트', 40000, 3]], stats: ['con', 'pow'] },
  glove: { kind: 'gear', side: 'hitter', name: '글러브', text: n => `수비 +${n}, 송구 +${n}`, tiers: [['길들인 글러브', 300, 1], ['최고급 가죽 글러브', 3500, 2], ['전속 장인의 글러브', 25000, 3]], stats: ['def', 'arm'] },
  shoes: { kind: 'gear', side: 'hitter', name: '스파이크', text: n => `주루 +${n}${n > 1 ? `, 선구안 +${n - 1}` : ''}`, tiers: [['가벼운 스파이크', 300, 1], ['맞춤 스파이크와 고글', 4000, 2], ['연구소 제작 장비', 25000, 3]], stats: ['run'], less: ['eye'] },
  arm:   { kind: 'gear', side: 'pitcher', name: '투구 분석 장비', text: n => `구속 +${n}, 구위 +${n}`, tiers: [['초고속 카메라', 400, 1], ['투구 폼 분석실', 5000, 2], ['전용 동작 연구소', 40000, 3]], stats: ['vel', 'stf'] },
  spin:  { kind: 'gear', side: 'pitcher', name: '회전 측정 장비', text: n => `제구 +${n}, 변화구 +${n}`, tiers: [['회전 측정 공', 400, 1], ['궤적 추적 장비', 4500, 2], ['가상 타석 훈련기', 30000, 3]], stats: ['ctl', 'brk'] },
  coach: { kind: 'team', name: '개인 기술 코치', text: n => `모든 경험치 +${n}%`, tiers: [['은퇴한 선배 코치', 5000, 4], ['이름난 전문 코치', 25000, 8], ['세계적인 코치', 120000, 12]] },
  body:  { kind: 'team', name: '체력 트레이너', text: n => `밤마다 피로 회복 +${n}`, tiers: [['출장 트레이너', 3000, 2], ['전담 트레이너', 15000, 4], ['트레이닝 팀', 70000, 6]] },
  doc:   { kind: 'team', name: '주치의', text: n => `부상 위험 -${n}%, 재활이 빨라짐`, tiers: [['정기 검진', 3000, 15], ['전담 주치의', 18000, 28], ['재활 의료팀', 80000, 40]] },
  chef:  { kind: 'team', name: '식단 관리', text: n => `평소 컨디션 +${n}`, tiers: [['도시락 배달', 1200, 3], ['영양사', 6000, 6], ['전담 요리사', 25000, 10]] }
};
/* 한 번 사면 계속 남는 것. 같은 줄에서는 더 좋은 것으로 옮겨 간다 */
OP.ASSET = {
  car:  { name: '자동차', tiers: [['중고 승용차', 1500, '인기 +1', { fans: 1 }], ['새 세단', 7000, '인기 +3', { fans: 3 }], ['한정판 스포츠카', 45000, '인기 +7', { fans: 7 }]] },
  home: { name: '집', tiers: [['야구장 옆 전셋집', 20000, '밤마다 피로 회복 +1', { rest: 1 }], ['넓은 아파트', 100000, '피로 회복 +2, 컨디션 +2', { rest: 2, cond: 2 }], ['강이 보이는 펜트하우스', 700000, '피로 회복 +3, 컨디션 +4, 인기 +5', { rest: 3, cond: 4, fans: 5 }]] },
  gym:  { name: '개인 훈련장', tiers: [['차고 속 훈련실', 15000, '모든 경험치 +2%', { xp: 2 }], ['실내 훈련장', 150000, '모든 경험치 +4%', { xp: 4 }], ['야구 훈련 단지', 1500000, '모든 경험치 +7%, 은퇴 코인 +15', { xp: 7, coin: 15 }]] }
};
OP.INVEST = {
  bank:  { name: '예금', desc: '해마다 3%씩 늘어난다. 잃을 일이 없다' },
  stock: { name: '주식', desc: '평균 7%쯤 오르지만 크게 잃는 해도 있다' },
  land:  { name: '건물', desc: '해마다 임대료 4%를 받고, 값은 천천히 움직인다' },
  cafe:  { name: '선수 이름을 건 식당', desc: '인기가 높을수록 잘된다. 인기가 없으면 손해를 본다' }
};
OP.ONCE = {
  spa:    { name: '온천 휴가', price: 300, wait: 10, desc: '피로 -35, 컨디션 상승' },
  film:   { name: '전력분석 의뢰', price: 2000, wait: 30, desc: '최근 경기력 상승' },
  camp:   { name: '개인 합숙 훈련', price: 5000, wait: 150, desc: '부족한 능력 두 가지에 큰 경험치, 피로 +20' },
  clinic: { name: '해외 재활 클리닉', price: 8000, wait: 0, desc: '남은 부상 기간을 40% 줄인다. 부상마다 한 번', hurt: 1 },
  gift:   { name: '팬 감사 행사', price: 4000, wait: 90, desc: '인기 +5' },
  school: { name: '모교 야구부에 시설 기증', price: 30000, wait: 365, desc: '인기 +5, 은퇴 코인 +3. 코인은 다섯 번까지', coin: 3, cap: 5 },
  fund:   { name: '야구 장학재단 설립', price: 300000, wait: -1, desc: '인기 +10, 은퇴 코인 +20. 한 번만', coin: 20 },
  museum: { name: '야구 박물관 건립', price: 3000000, wait: -1, desc: '인기 +15, 은퇴 코인 +60. 한 번만', coin: 60 }
};

OP.shop = (() => {
  const { clamp, gauss } = OP.util, num = v => Number(v) || 0, LF = OP.life, won = v => OP.pro.won(v);
  const box = c => { const V = c.life; return V.shop || (V.shop = { y: {}, a: {}, inv: {}, used: {}, spent: 0, coin: 0, year: c.date.year }); };
  const S = c => (c.life && c.life.shop) || null, tier = (c, k) => { const s = S(c), n = s ? num(s.y[k]) : 0; return n ? OP.SHOP[k].tiers[n - 1] : null; }, own = (c, k) => { const s = S(c), n = s ? num(s.a[k]) : 0; return n ? OP.ASSET[k].tiers[n - 1] : null; };
  const val = (c, k) => { const t = tier(c, k); return t ? t[2] : 0; }, perk = (c, p) => Object.keys(OP.ASSET).reduce((a, k) => { const t = own(c, k); return a + (t ? num(t[3][p]) : 0); }, 0);
  const suits = (c, k) => { const g = OP.SHOP[k]; return !g.side || c.player.two || g.side === c.player.role; };

  /* ── 다른 규칙들이 가져다 쓰는 효과 ── */
  function gear(c) { const o = {}; if (!S(c)) return o; for (const k in OP.SHOP) { const g = OP.SHOP[k], n = g.kind === 'gear' && suits(c, k) ? val(c, k) : 0; if (n) { g.stats.forEach(s => { o[s] = n; }); (g.less || []).forEach(s => { if (n > 1) o[s] = n - 1; }); } } return o; }
  const learn = c => S(c) ? 1 + (val(c, 'coach') + perk(c, 'xp')) / 100 : 1, rest = c => S(c) ? val(c, 'body') + perk(c, 'rest') : 0, cond = c => S(c) ? val(c, 'chef') + perk(c, 'cond') : 0, risk = c => S(c) ? 1 - val(c, 'doc') / 100 : 1, coin = c => S(c) ? num(S(c).coin) + perk(c, 'coin') : 0;

  /* ── 사고팔기 ── */
  const serial = c => { const d = c.date; return Math.round(Date.UTC(2026 + d.year + (d.month < 3 ? 1 : 0), d.month - 1, d.day) / 864e5); };
  function pay(c, v, text) { if (!(c.life.money >= v)) return false; c.life.money -= v; box(c).spent += v; if (text) LF.note(c, text, true); return true; }
  function hire(c, k, n) {   // n이 0이면 다음 해부터 그만두기, 다시 누르면 취소. 올해 낸 비용만큼은 빼고 받는다
    const s = box(c), was = num(s.y[k]), T = OP.SHOP[k].tiers; if (!suits(c, k) || n === was || n < 0 || n > T.length) return false; if (n < was) { if (n) return false; const o = s.off || (s.off = {}); if (o[k]) delete o[k]; else o[k] = 1; return true; }
    const cost = T[n - 1][1] - (was ? T[was - 1][1] : 0); if (!pay(c, cost)) return false; s.y[k] = n; if (s.off) delete s.off[k]; return true;
  }
  const hireCost = (c, k, n) => { const s = S(c), was = s ? num(s.y[k]) : 0, T = OP.SHOP[k].tiers; return T[n - 1][1] - (was && was < n ? T[was - 1][1] : 0); };
  /* 새것을 사면 쓰던 것은 절반 값에 넘긴다 */
  const buyCost = (c, k, n) => { const s = S(c), was = s ? num(s.a[k]) : 0, T = OP.ASSET[k].tiers; return T[n - 1][1] - (was ? Math.round(T[was - 1][1] / 2) : 0); };
  function buy(c, k, n) { const s = box(c), was = num(s.a[k]), T = OP.ASSET[k].tiers; if (n <= was || n > T.length || !pay(c, buyCost(c, k, n), `${LF.josa(T[n - 1][0], '을', '를')} 마련했다`)) return false; const f = num(T[n - 1][3].fans) - (was ? num(T[was - 1][3].fans) : 0); if (f > 0) c.life.fans = clamp(c.life.fans + f, 0, 100); s.a[k] = n; return true; }
  function put(c, k, v) { v = Math.floor(v); const s = box(c); if (!(v >= 100) || !(c.life.money >= v)) return false; c.life.money -= v; s.inv[k] = num(s.inv[k]) + v; return true; }
  function take(c, k) { const s = box(c), v = Math.round(num(s.inv[k])); if (!v) return 0; delete s.inv[k]; c.life.money += v; return v; }
  /* 지금 쓸 수 없으면 그 이유를 돌려준다 */
  function blocked(c, k) { const o = OP.ONCE[k], s = S(c), u = s && s.used[k], I = c.life.inj; if (o.hurt) { if (!I) return '부상 중에만 쓸 수 있습니다'; if (I.clinic) return '이번 부상에는 이미 다녀왔습니다'; } if (o.wait < 0 && u) return '이미 이루었습니다'; if (o.wait > 0 && u) { const left = u + o.wait - serial(c); if (left > 0) return `${left}일 뒤에 다시 할 수 있습니다`; } if (k === 'film' && !(c.lg || c.stage === 'high')) return '지금은 할 수 없습니다'; if (LF.serving(c) === 'active') return '복무 중에는 할 수 없습니다'; return c.life.money < o.price ? '돈이 모자랍니다' : ''; }
  function use(c, k) {
    if (blocked(c, k)) return ''; const o = OP.ONCE[k], s = box(c), K = LF.kit, p = c.player; if (!pay(c, o.price)) return ''; s.used[k] = serial(c) || 1; const cnt = s.cnt || (s.cnt = {}), got = o.coin && !(o.cap && num(cnt[k]) >= o.cap) ? o.coin : 0; cnt[k] = num(cnt[k]) + 1; s.coin = num(s.coin) + got;
    if (k === 'spa') return K.say('뜨거운 물에 몸을 담그니 시즌의 소음이 멀어졌다.', K.fat(c, -35), K.mood(c, 15));
    if (k === 'film') return K.say('상대의 버릇이 빼곡히 적힌 자료집을 받았다.', K.flow(c, .35));
    if (k === 'camp') { const A = OP.two.stats(p).map(x => x.id).sort((a, b) => (p.stats[a] - p.pot[a]) - (p.stats[b] - p.pot[b])).slice(0, 2); return K.say('아침부터 밤까지 부족한 것만 파고들었다.', K.more(c, { [A[0]]: 500, [A[1]]: 350 }), K.fat(c, 20)); }
    if (k === 'clinic') { const I = c.life.inj, d = Math.max(1, Math.round(I.left * .4)); I.left = Math.max(1, I.left - d); I.clinic = 1; return `최신 재활 치료로 복귀가 ${d}일 당겨졌다.`; }
    if (k === 'gift') return K.say('줄이 경기장을 한 바퀴 감쌌다. 한 명도 빼놓지 않고 사인했다.', K.fans(c, 5), K.fat(c, 5));
    const f = { school: ['후배들이 새 훈련장에서 첫 공을 던졌다.', 5], fund: ['형편이 어려운 아이들에게 글러브와 장학금이 전해졌다.', 10], museum: ['한 시대의 야구가 한 건물 안에 모였다. 입구에 이름이 새겨졌다.', 15] }[k]; LF.note(c, o.name, true); return K.say(f[0], K.fans(c, f[1]), ...(got ? [`은퇴 코인 +${got}`] : []));
  }

  /* ── 해가 바뀔 때 ── 계약을 이어 가고 투자 결과를 정산한다 */
  function spring(c) {
    const s = S(c); if (!s || s.year === c.date.year) return; s.year = c.date.year; const out = [], V = c.life; let cost = 0;
    for (const k of Object.keys(s.y)) { const t = tier(c, k); if (!t || !suits(c, k) || (s.off && s.off[k])) { delete s.y[k]; continue; } if (V.money >= t[1]) { V.money -= t[1]; s.spent += t[1]; cost += t[1]; } else { delete s.y[k]; out.push(`${t[0]} 계약 종료(돈 부족)`); } }
    s.off = {}; if (cost) out.unshift(`장비와 전담팀 비용 ${won(cost)}`);
    for (const k in s.inv) {
      const v = num(s.inv[k]); if (v <= 0) { delete s.inv[k]; continue; } let r = 0, rent = 0; if (k === 'bank') r = .03; else if (k === 'stock') r = clamp(.07 + gauss() * .22, -.55, .8); else if (k === 'land') { r = clamp(.015 + gauss() * .07, -.2, .22); rent = Math.round(v * .04); } else r = clamp((V.fans - 38) * .0055 + gauss() * .1, -.5, .45);
      s.inv[k] = Math.max(0, Math.round(v * (1 + r))); V.money += rent; const d = s.inv[k] - v; out.push(`${OP.INVEST[k].name} ${d >= 0 ? '+' : '-'}${won(Math.abs(d))}${rent ? `, 임대료 ${won(rent)}` : ''}`);
    }
    if (out.length) { s.last = out; LF.note(c, `새해 정산: ${out.join(' / ')}`); } else s.last = null;
  }
  const wealth = c => { const s = S(c); return num(c.life.money) + (s ? Object.values(s.inv).reduce((a, v) => a + num(v), 0) : 0); };
  function ensure(c) {
    const V = c.life; if (!V || V.shop == null) return; const s = V.shop; if (typeof s !== 'object') { delete V.shop; return; } for (const k of ['y', 'a', 'inv', 'used', 'off', 'cnt']) if (!s[k] || typeof s[k] !== 'object') s[k] = {}; for (const k of ['spent', 'coin']) s[k] = Math.max(0, num(s[k]));
    for (const [m, D] of [['y', OP.SHOP], ['a', OP.ASSET]]) for (const k in s[m]) if (!D[k] || !D[k].tiers[s[m][k] - 1]) delete s[m][k]; for (const k in s.inv) if (!OP.INVEST[k] || !(s.inv[k] >= 0)) delete s.inv[k]; for (const k in s.used) if (!OP.ONCE[k]) delete s.used[k];
  }
  return { S, tier, own, suits, gear, learn, rest, cond, risk, coin, hire, hireCost, buy, buyCost, put, take, blocked, use, spring, wealth, ensure };
})();
