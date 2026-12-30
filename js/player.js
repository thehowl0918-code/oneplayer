/* player.js — 선수 생성 규칙과 능력치 계산. 화면과 무관한 순수 함수만 둔다. */
window.OP = window.OP || {};

OP.util = {
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  pick: (a, r = Math.random) => a[Math.floor(r() * a.length)],
  esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  /* 씨앗값이 같으면 항상 같은 결과가 나오는 난수 */
  rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },
  mix(a, b, t) { const h = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), x = h(a), y = h(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); },
  lum(c) { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; },
  gauss(r = Math.random) {
    return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  }
};

OP.player = (() => {
  const { clamp, rng, gauss, pick } = OP.util;
  const newSeed = () => Math.floor(Math.random() * 4294967295);

  function newDraft() {
    const s = pick(OP.SCHOOLS);
    return {
      step: 0, role: 'hitter', pos: 'SS', style: 'contact', name: '', age: 16, height: 178, hands: 'RR', number: 7,
      school: s.id, second: 'SL', alloc: {}, seed: newSeed(), rerolls: OP.CREATE.rerolls,
      look: { skin: OP.LOOK.skin[1], hair: 'short', hairColor: OP.LOOK.hairColor[0], eyes: 'calm', extra: 'none', pattern: 'plain', main: s.main, trim: s.trim, base: s.base }
    };
  }

  const stylesOf = d => OP.STYLES[d.two ? 'two' : d.role], points = d => (d.two ? OP.CREATE.points2 : OP.CREATE.points) + (d.boost && d.boost.pt || 0);
  const styleOf = d => stylesOf(d).find(s => s.id === d.style) || stylesOf(d)[0];
  const handsOf = d => OP.HANDS.find(h => h.id === d.hands) || OP.HANDS[0];
  const schoolOf = d => OP.SCHOOLS.find(s => s.id === d.school) || OP.SCHOOLS[0];

  /* 왼손으로 던지는 선수는 송구 동작 때문에 일부 내야 자리에서 불리하다 */
  function handNote(d) {
    if (handsOf(d).t !== 'L') return null;
    if (['C', '2B', '3B', 'SS'].includes(d.pos)) return { mod: { def: -4, arm: -2 }, text: `왼손으로 던지는 ${OP.POSITIONS[d.pos].name}는 송구 동작이 불리합니다. 수비 -4, 송구 -2` };
    if (d.pos === '1B') return { mod: { def: 2 }, text: '왼손 1루수는 2루 송구가 편합니다. 수비 +2' };
    return null;
  }

  /* 초기 능력치와 잠재력. 같은 초안이면 항상 같은 값이 나온다. */
  function build(d) {
    const r = rng(d.seed), h = (d.height - 180) / 10, st = styleOf(d), pos = d.two ? { mod: Object.assign({}, OP.POSITIONS.DH.mod, OP.POSITIONS.SP.mod) } : OP.POSITIONS[d.pos];
    const tall = { pow: 2 * h, run: -1.5 * h, con: -0.7 * h, def: -0.5 * h, vel: 2 * h, ctl: -1.2 * h };
    const hand = handNote(d), ageStat = { 15: -1, 16: 0, 17: 2 }[d.age] || 0, agePot = { 15: 2, 16: 0, 17: -3 }[d.age] || 0;
    const T = OP.trait.ids(d).map(id => OP.trait.MAP[id]), more = (k, id) => OP.trait.sumOf(T, k, id), talent = 69 + gauss(r) * 6, stats = {}, pot = {}, base = {};
    for (const { id } of OP.two.stats(d)) {
      const luck = Math.round(gauss(r) * 2), roll = gauss(r) * 8;
      base[id] = clamp(Math.round(31 + luck + (pos.mod[id] || 0) + (st.mod[id] || 0) + (tall[id] || 0) + ageStat + (hand && hand.mod[id] || 0)), OP.CREATE.min, OP.CREATE.max - OP.CREATE.maxPer) + more('st', id);
      stats[id] = base[id] + (d.alloc[id] || 0);
      pot[id] = Math.round(clamp(talent + roll + agePot + (st.key.includes(id) ? 8 : 0), Math.max(50, stats[id] + 10), 99));
    }
    /* 은퇴 코인으로 준비한 재능 */
    const B = d.boost || {}; for (const id in pot) pot[id] = clamp(pot[id] + (B.pot || 0) + (B.gift === id ? 10 : 0) + more('pot', id), stats[id] + 5, 99);
    const g = r(), growth = B.grow || g < 0.28 && 'early' || (g < 0.74 ? 'steady' : 'late');
    return { base, stats, pot, growth };
  }

  const grade = v => v >= 90 ? 'S' : v >= 80 ? 'A' : v >= 70 ? 'B' : v >= 60 ? 'C' : 'D';

  function overall(pos, stats) {
    const w = OP.POSITIONS[pos].w;
    let s = 0, t = 0;
    for (const k in w) { s += w[k] * stats[k]; t += w[k]; }
    return Math.round(s / t);
  }

  function validateName(n) {
    const v = n.trim();
    if (!v) return '선수 이름을 입력해 주세요.';
    if (v.length > 8) return '이름은 8자까지 쓸 수 있습니다.';
    return '';
  }

  const allocUsed = d => Object.values(d.alloc).reduce((a, b) => a + b, 0);

  /* 초안 → 저장되는 커리어. 이후 단계에서 쓸 자리도 이 구조 안에 미리 마련한다. */
  function createCareer(d) {
    const b = build(d), hands = handsOf(d), sc = schoolOf(d);
    const zero = {}; Object.keys(b.stats).forEach(k => zero[k] = 0);
    const pitches = d.role === 'pitcher' || d.two ? { FF: Math.round(b.stats.brk * 0.4 + b.stats.stf * 0.6), [d.second]: Math.round(b.stats.brk * 0.85) } : null;
    const made = OP.growth.mend({
      v: OP.save.VERSION, id: Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
      createdAt: Date.now(), updatedAt: Date.now(),
      player: {
        name: d.name.trim(), age: d.age, height: d.height, throws: hands.t, bats: hands.b, hands: d.hands, number: d.number,
        role: d.role, pos: d.pos, style: d.style, look: Object.assign({}, d.look),
        stats: b.stats, start: Object.assign({}, b.stats), pot: b.pot, xp: zero, growth: b.growth, pitches, ...(d.two ? { two: 1 } : {}), traits: OP.trait.ids(d)
      },
      team: { id: sc.id, name: sc.name, mark: sc.mark, level: 'high' },
      date: { year: 1, month: 3, day: 2 },
      coach: { trust: 0 },
      tryout: { official: null, best: null, plays: 0 },
      seasons: [], awards: [],
      log: [{ at: '1학년 3월', text: `${sc.name} 야구부에 ${d.two ? '투타겸업 선수' : OP.POSITIONS[d.pos].name}로 입단` }]
    });
    OP.trait.start(made); const B = d.boost; if (B && OP.hall && OP.hall.price(B)) {
      made.legacy = Object.assign({}, B); if (B.fame) { made.hs.scout = clamp(made.hs.scout + 12, 0, 100); made.life.fans = clamp(made.life.fans + 8, 0, 100); } if (B.fund) made.life.money += B.fund * 5000;
    }
    return made;
  }

  /* 감독의 눈: 잠재력에 오차를 섞은 인상. 선수마다 고정이라 다시 열어도 말이 바뀌지 않는다.
     sd를 줄이면 더 정확해지므로 이후 단계의 스카우트·코치 평가에도 쓸 수 있다. */
  function scout(c, sd = [8, 5.5, 3.5][Math.min(2, c.date.year - 1)]) {
    let h = 2166136261; for (const ch of c.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const r = rng(h), p = c.player, seen = OP.two.stats(p).map(s => ({ name: s.name, est: p.pot[s.id] + gauss(r) * sd })).sort((a, b) => b.est - a.est);
    const say = v => OP.SCOUT.find(x => v >= x[0])[1];
    return (c.date.year > 1 ? seen : [seen[0], seen[1], seen[seen.length - 1]]).map(x => ({ name: x.name, text: say(x.est) }));
  }

  const randomName = () => pick(OP.NAMES.last) + pick(OP.NAMES.first);

  return { stylesOf, points, newDraft, newSeed, build, grade, overall, handNote, styleOf, handsOf, schoolOf, validateName, allocUsed, createCareer, scout, randomName };
})();
