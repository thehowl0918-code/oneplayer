/* two.js — 투타겸업. 두 능력치를 함께 가진 선수의 공통 규칙과, 하나에 집중하기로 했을 때의 변환.
   겸업 선수는 타자(지명타자)를 기본 역할로 두고, 투수 기록을 alt에 나란히 쌓는다. */
window.OP = window.OP || {};

OP.two = (() => {
  const { clamp } = OP.util, other = r => r === 'hitter' ? 'pitcher' : 'hitter';
  const is = c => !!c.player.two;
  const stats = p => p.two ? OP.STATS.hitter.concat(OP.STATS.pitcher) : OP.STATS[p.role];
  const roles = p => p.two ? ['hitter', 'pitcher'] : [p.role];
  /* 이 선수가 할 수 있는 훈련인가 */
  const fits = (p, t) => p.two ? true : t.roles.includes(p.role);
  const ovr = p => ({ bat: OP.player.overall('DH', p.stats), pit: OP.player.overall('SP', p.stats) });
  /* 선수 한 사람의 값어치. 두 쪽이 고를수록 더해진다. */
  function value(p) { const o = ovr(p), b = o.bat - 3, hi = Math.max(b, o.pit), lo = Math.min(b, o.pit);   /* 수비를 하지 않는 타자는 그만큼 깎아 본다 */ return hi + Math.round(clamp((lo - hi + 14) * .35, 0, 5)); }
  const posOf = p => p.two ? '투타겸업' : OP.POSITIONS[p.pos].name;
  /* 뒤처진 쪽과 그 차이 */
  function gap(c) { const o = ovr(c.player); return { best: o.bat >= o.pit ? 'hitter' : 'pitcher', d: Math.abs(o.bat - o.pit), bat: o.bat, pit: o.pit }; }
  /* 하나에 집중한다. 지금까지의 기록은 모두 남고, 고른 쪽이 주 기록이 된다. */
  function focus(c, role) {
    const p = c.player; if (!p.two) return; const drop = OP.STATS[other(role)].map(s => s.id), swap = s => { if (!s || !s.total) return; if (role === 'pitcher') { const t = s.total; s.total = s.alt || OP.game.blank('pitcher'); s.alt = t; } };
    c.seasons.forEach(s => { if (s) { swap(s); swap(s.minor); swap(s.post); } }); swap(c.practice); if (c.life) { swap(c.life.nt); c.life.nts.forEach(swap); }
    if (c.hs && c.hs.cups) for (const k in c.hs.cups) { const C = c.hs.cups[k]; if (role === 'pitcher' && C && C.line) { const t = C.line; C.line = C.alt || OP.game.blank('pitcher'); C.alt = t; } }
    for (const id of drop) for (const k of ['stats', 'pot', 'xp', 'start']) if (p[k]) delete p[k][id];
    delete p.two; p.was2 = 1; p.role = role; p.pos = role === 'pitcher' ? 'SP' : 'DH'; if (role === 'hitter') { p.pitches = null; delete p.pxp; delete p.learn; } if (c.life && c.life.peak) drop.forEach(id => delete c.life.peak[id]);
    p.style = OP.STYLES[role][0].id; if (c.plan) c.plan = { slots: [], pick: '' }; if (c.lg) { c.lg.focus = ''; delete c.lg.rb; delete c.lg.rp; } if (c.hs) { delete c.hs.rb; delete c.hs.rp; } if (c.life) c.life.rival = c.life.rival && role === 'pitcher' ? null : c.life.rival;
    c.log.push({ at: OP.growth.label(c), text: `투타겸업을 접고 ${role === 'pitcher' ? '투수' : '타자'}에 전념하기로 함` }); if (OP.growth.high(c)) OP.hs.review(c, true); else if (c.lg && c.lg.teams) OP.pro.review(c, true);
  }
  return { is, stats, roles, fits, ovr, value, posOf, gap, focus, other };
})();
