/* hall.js — 은퇴 코인. 선수가 은퇴하면 경력에 따라 코인을 받고, 다음 선수를 만들 때 쓴다. 저장 자리와 관계없이 한곳에 쌓인다. */
window.OP = window.OP || {};

/* cost(n): n번째 단계의 값 */
OP.LEGACY = [
  { id: 'pot',  name: '타고난 재능', max: 8, cost: n => 8 + n * 2, text: n => `모든 능력치의 잠재력 +${n}`, desc: '단계마다 숨겨진 한계가 1씩 높아집니다' },
  { id: 'pt',   name: '일찍 시작한 야구', max: 12, cost: n => 3 + n, text: n => `능력치 포인트 +${n}`, desc: '다음 단계에서 나눠 쓸 포인트가 1씩 늘어납니다' },
  { id: 'gift', name: '천부적인 한 가지', pick: 'stat', cost: () => 25, desc: '고른 능력 하나의 잠재력 +10' },
  { id: 'grow', name: '성장형 고르기', pick: 'grow', cost: () => 20, desc: '언제 전성기를 맞을지 직접 정합니다' },
  { id: 'fame', name: '소문난 유망주', max: 1, cost: () => 12, text: () => '스카우트 관심과 인기 상승', desc: '스카우트 관심 +12, 인기 +8로 시작합니다' },
  { id: 'fund', name: '물려받은 후원금', max: 3, cost: n => 6 + n * 2, text: n => `시작 자금 ${n * 5000 >= 10000 ? `1억${n > 2 ? ' 5,000만' : ''}` : '5,000만'} 원`, desc: '단계마다 5,000만 원을 가지고 시작합니다' },
  { id: 'roll', name: '다시 뽑기 추가', max: 3, cost: n => 3 + n * 2, text: n => `다시 뽑기 +${n * 3}회`, desc: '단계마다 능력치 다시 뽑기가 3회 늘어납니다' },
  { id: 'slot', name: '특성 한 칸 더', max: 1, cost: () => 30, text: () => '특성 4개', desc: '특성을 세 개가 아니라 네 개 가지고 시작합니다' },
  { id: 'draw', name: '특성 뽑기 추가', max: 3, cost: n => 4 + n * 2, text: n => `특성 뽑기 +${n * 2}회`, desc: '단계마다 특성 뽑기가 2회 늘어납니다' }
];

OP.hall = (() => {
  const { clamp } = OP.util, num = v => Number(v) || 0, SV = OP.save;
  function load() { const h = SV.getHall(), o = h && typeof h === 'object' ? h : {}; return { coins: Math.max(0, Math.floor(num(o.coins))), total: Math.max(0, Math.floor(num(o.total))), got: o.got && typeof o.got === 'object' ? o.got : {}, list: Array.isArray(o.list) ? o.list : [] }; }
  const coins = () => load().coins, seen = () => load().total > 0;
  /* 코인 계산. [이유, 개수] */
  function worth(c) {
    const F = OP.life.final(c), A = F.A, p = c.player, peak = {}; F.pot.forEach(x => { peak[x.id] = x.peak; });
    const top = p.two ? Math.max(OP.player.overall('DH', peak), OP.player.overall('SP', peak)) + 3 : OP.player.overall(p.pos, peak), mlb = F.seasons.filter(s => s.kind === 'mlb' && num(s.total.g) + num(s.alt && s.alt.g) > 20).length;
    return [['선수 생활을 마침', 10], ['경력 평가', Math.round(clamp(F.score, 0, 260) * .55)], ['전성기 능력', Math.round(Math.max(0, top - 50) * .9)], ['정규 시즌 MVP', A.mvp * 5], ['골든글러브와 개인 타이틀', Math.min(20, A.glove + A.title)], ['미국 무대', mlb * 2], ['재능을 끝까지 꽃피움', F.reach >= 95 ? 12 : F.reach >= 88 ? 6 : 0], ['영구결번', F.number != null ? 10 : 0], ['명예의 전당', F.hall ? 20 : 0], ['나눔과 기부', OP.shop.coin(c)]].filter(x => x[1] > 0);
  }
  /* 은퇴한 선수의 코인을 받는다. 한 선수는 한 번만. 새로 받았으면 개수, 아니면 0 */
  function claim(c) {
    if (!c || c.stage !== 'retired') return 0; const h = load(); if (h.got[c.id] != null) return 0; const n = worth(c).reduce((a, x) => a + x[1], 0); h.got[c.id] = n; h.coins += n; h.total += n; h.list.push({ name: c.player.name, pos: OP.two.posOf(c.player), tier: OP.life.final(c).name, n }); h.list = h.list.slice(-30); return SV.setHall(h) ? n : 0;
  }
  const paid = c => load().got[c.id];
  /* ── 다음 선수를 위한 준비 ── d.boost = {pot, pt, gift, grow, fame, fund, roll} */
  const item = id => OP.LEGACY.find(x => x.id === id);
  function price(b) { if (!b) return 0; return OP.LEGACY.reduce((a, x) => { if (x.pick) return a + (b[x.id] ? x.cost(1) : 0); for (let i = 1; i <= num(b[x.id]); i++) a += x.cost(i); return a; }, 0); }
  /* 저장된 초안이 규칙이나 가진 코인에 맞지 않으면 비운다 */
  function tidy(d) { const b = d.boost; if (!b) return; const ids = OP.two.stats(d).map(s => s.id); if (b.gift && !ids.includes(b.gift)) delete b.gift; if (b.grow && !OP.GROWTH[b.grow]) delete b.grow; for (const x of OP.LEGACY) if (!x.pick && b[x.id] != null) b[x.id] = clamp(Math.floor(num(b[x.id])), 0, x.max); if (price(b) > coins()) d.boost = {}; if (rolls(d) < 0) d.rerolls = -3 * num(d.boost && d.boost.roll); }
  const rolls = d => d.rerolls + 3 * num(d.boost && d.boost.roll);
  function set(d, id, v) { const b = Object.assign({}, d.boost), x = item(id); if (x.pick) { if (b[id] === v) delete b[id]; else b[id] = v; } else { const n = num(b[id]) + v; if (n < 0 || n > x.max) return false; b[id] = n; } if (price(b) > coins()) return false; if (d.rerolls + 3 * num(b.roll) < 0 || num(d.draws) + 2 * num(b.draw) < 0) return false; d.boost = b; return true; }
  function spend(d) { const n = price(d.boost); if (!n) return true; const h = load(); if (h.coins < n) return false; h.coins -= n; return SV.setHall(h); }
  return { load, coins, seen, worth, claim, paid, price, tidy, rolls, set, spend };
})();
