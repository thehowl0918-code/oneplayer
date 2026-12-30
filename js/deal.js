/* deal.js — 계약을 둘러싼 현실: 에이전트, FA 등급과 보상, 경쟁균형세, 옵션 계약, 탬퍼링과 조사, 징계. 화면과 무관하다. */
window.OP = window.OP || {};

OP.AGENTS = [
  { id: 'self', name: '직접 협상', fee: 0, ask: 0, k: 0, fans: 0, desc: '수수료가 없다. 협상에서 얻는 힘도 없다' },
  { id: 'family', name: '가족 에이전트', fee: .01, ask: .05, k: .02, fans: 0, desc: '욕심은 적지만 믿을 수 있다. 수상한 전화를 걸러 준다' },
  { id: 'firm', name: '중견 에이전시', fee: .03, ask: .11, k: .06, fans: 15, desc: '자료를 갖춰 협상한다. 요구가 받아들여질 가능성이 오른다' },
  { id: 'shark', name: '거물 에이전트', fee: .05, ask: .2, k: .13, fans: 40, desc: '가장 큰 계약을 끌어낸다. 대신 다른 구단의 은밀한 연락도 잦다' }
];

OP.deal = (() => {
  const LF = OP.life, P = OP.pro, EV = LF.EV, { say, more, fat, mood, trust, fans, flow, pay, hitter, pro, live, winter, main, power, wise, num } = LF.kit, { clamp, pick, gauss, rng } = OP.util;
  const agent = c => OP.AGENTS.find(a => a.id === (c.life && c.life.agent)) || OP.AGENTS[0];
  const canHire = (c, id) => { const a = OP.AGENTS.find(x => x.id === id); return !!a && !c.life.desk && c.life.fans >= a.fans; };
  function hire(c, id) { if (!canHire(c, id) || agent(c).id === id) return false; c.life.agent = id; LF.note(c, id === 'self' ? '에이전트 없이 직접 협상하기로 했다' : `${LF.josa(agent(c).name, '과', '와')} 손을 잡았다`, true); return true; }
  const seed = (c, s) => { let h = 5; for (const x of c.id + s + c.date.year) h = h * 31 + x.charCodeAt(0) >>> 0; return rng(h); };
  /* 몰래 연락해 온 구단. 같은 해에는 바뀌지 않는다 */
  const suitor = c => { const r = seed(c, 't'), A = OP.CLUBS.filter(t => t.id !== c.team.id); return A[Math.floor(r() * A.length)].id; };
  const nearFA = c => LF.kbo(c) && !!c.contract && (c.life.service + 1 >= c.life.faAt || (c.contract.multi && num(c.contract.left) <= 1));

  /* ── 징계 ── */
  function punish(c, n, fine, why) { const V = c.life; V.ban = num(V.ban) + n; if (fine) { V.money = Math.max(0, num(V.money) - fine); } LF.note(c, `${why}로 ${n}경기 출장 정지${fine ? `와 벌금 ${P.won(fine)}` : ''} 징계`, true); return `${n}경기 출장 정지${fine ? `, 벌금 ${P.won(fine)}` : ''}`; }

  /* ── 겨울 협상 테이블에 현실을 얹는다 ── */
  function option(c, o) {
    const S = c.seasons.filter(s => s && P.PROS.includes(s.kind) && s.total.g > (hitter(c) ? 40 : 10)).slice(-2), avg = (k, alt) => S.length ? S.reduce((a, s) => a + num((alt ? s.alt || {} : s.total)[k]), 0) / S.length : 0, up = (v, step, min) => Math.max(min, Math.ceil(v * 1.08 / step) * step), r = Math.random(), v = Math.max(1000, Math.round(o.pay * .14 / 500) * 500);
    if (hitter(c)) return r < .4 ? { k: 'hr', n: up(avg('hr'), 5, 10), t: '홈런', v } : r < .75 ? { k: 'h', n: up(avg('h'), 10, 110), t: '안타', v } : { k: 'rbi', n: up(avg('rbi'), 10, 60), t: '타점', v };
    return c.player.pos === 'CP' ? { k: 's', n: up(avg('s'), 5, 20), t: '세이브', v } : c.player.pos === 'RP' ? { k: 'g', n: 50, t: '경기 등판', v } : r < .5 ? { k: 'w', n: up(avg('w'), 1, 8), t: '승', v } : { k: 'k', n: up(avg('k'), 10, 100), t: '탈삼진', v };
  }
  const optText = o => o && o.opt ? `옵션: ${o.opt.n}${o.opt.t} 이상이면 해마다 ${P.won(o.opt.v)}` : '';
  function table(c, D, bid) {
    const V = c.life, A = agent(c); if (D.lim) D.lim *= 1 + A.ask; if (D.ext) D.ext.opt = option(c, D.ext);
    if (D.kind === 'fa' && LF.kbo(c)) {
      const n = num(V.faN), base = D.pay0 >= 50000 || D.w >= 4.5 ? 0 : D.pay0 >= 20000 || D.w >= 2.5 ? 1 : 2; D.grade = 'ABC'[c.player.age >= 35 ? 2 : Math.min(2, base + (n ? 1 : 0))];
      const t = V.tam && V.tam.year === c.date.year ? V.tam : null, r = seed(c, 'cap'); D.cap = OP.CLUBS.filter(x => x.id !== c.team.id && !(t && t.club === x.id)).sort(() => r() - .5).slice(0, 2).map(x => x.id);
      D.offers = D.offers.filter((o, i) => o.home || (o.to && o.to !== 'pro') || (!D.cap.includes(o.club) && V.black !== o.club && !(t && t.club === o.club) && (D.grade !== 'A' || Math.random() > .22)));
      if (t) D.offers.splice(1, 0, Object.assign(bid(c, t.club, t.lv > 1 ? 1.32 : 1.14), { tam: t.lv, asked: 1 }));
    }
    for (const o of D.offers) { if (!o.asked || o.tam || o.home) { o.pay = Math.round(o.pay * (1 + A.k) / 100) * 100; o.bonus = Math.round(o.bonus * (1 + A.k) / 1000) * 1000; } if (o.years > 1) o.opt = option(c, o); }
    V.black = null; return D;
  }
  /* 도장을 찍은 뒤: 수수료, 보상 선수, 탬퍼링 조사 */
  function done(c, o, D, move) {
    const V = c.life, A = agent(c), all = num(o.bonus) + num(o.pay) * num(o.years); if (A.fee) { V.fees = num(V.fees) + Math.round(all * A.fee); V.money = Math.max(0, num(V.money) - Math.round(all * A.fee)); }
    if (D.kind !== 'fa' || !LF.kbo(c) && !move) return; V.faN = num(V.faN) + 1; const t = V.tam; if (t) { const same = o.club === t.club, p = (t.lv > 1 ? .55 : .25) * (same ? 1 : .3); if (Math.random() < p) V.probe = { club: t.club, lv: t.lv, same }; V.tam = null; }
  }
  /* 보상 선수: A·B등급을 데려간 구단은 원래 구단에 선수 한 명을 내준다 */
  function compensate(c, from, to, grade) {
    if (!from || from === to || !'AB'.includes(grade || 'C')) return; const L = c.lg, X = L.teams[to], Y = L.teams[from]; if (!X || !Y) return; const k = Math.random() < .5 ? 'H' : 'P', a = X[k].filter(p => !p.rv).sort((x, y) => OP.hs.ovr(x) - OP.hs.ovr(y)), p = a[2 + Math.floor(Math.random() * 3)]; if (!p) return; const i = X[k].indexOf(p), j = Y[k].findIndex(q => q.pos === p.pos && !q.rv); if (j < 0) return; const q = Y[k][j]; Y[k][j] = p; X[k][i] = q; P.ratings(c); LF.note(c, `FA 보상 선수로 ${p.name} 선수가 ${LF.josa(P.club(from).name, '으로', '로')} 옮겼다`, true);
  }
  /* 시즌이 끝나면 옵션을 정산한다 */
  function settleOption(c, S) { const C = c.contract; if (!C || !C.opt || !(C.from <= c.date.year)) return; const o = C.opt, got = Math.max(num(S.total[o.k])); if (got >= o.n) { c.life.earned += o.v; c.life.money += o.v; LF.note(c, `옵션 달성(${o.n}${o.t}), ${P.won(o.v)}을 받았다`, true); } else LF.note(c, `옵션 ${o.n}${o.t}에 미치지 못했다 (${got}${o.t})`); }

  /* ── 사건 ── */
  const kbo = c => LF.kbo(c) && !LF.serving(c), full = id => P.club(id).full;
  Object.assign(EV, {
    agentmeet: { when: c => pro(c) && !c.life.agent && c.player.age >= 20, w: 9, one: 1, title: '명함 한 장', ask: () => '경기가 끝난 주차장에서 에이전시 직원이 명함을 건넸다. “협상은 저희가, 야구는 선수가. 어떻습니까?”', picks: [['중견 에이전시와 계약한다', '협상에 유리, 계약 총액의 3% 수수료', c => { c.life.agent = 'firm'; return '첫 회의에서 두꺼운 기록 자료집을 받았다. 에이전트는 커리어 화면에서 바꿀 수 있다.'; }], ['가족에게 맡긴다', '수수료 1%, 믿을 수 있음', c => { c.life.agent = 'family'; return '식탁이 첫 회의실이 되었다. 에이전트는 커리어 화면에서 바꿀 수 있다.'; }], ['혼자 해 보겠다고 한다', '수수료 없음', c => { c.life.agent = 'self'; return say('명함은 지갑에 넣어 두었다.', mood(c, 4)); }]] },
    tamper: { when: c => kbo(c) && live(c) && !c.life.tam && !c.life.probe && nearFA(c) && P.mineOvr(c) >= 60 && (agent(c).id !== 'family' || Math.random() < .4), w: 16, once: 1, title: '발신자 표시 없는 전화', ask: c => `${full(suitor(c))}의 관계자라는 사람이 낮은 목소리로 말한다. “시즌이 끝나면 저희와 이야기하시죠. 조건은 섭섭지 않게 준비하겠습니다.” 다른 구단 소속 선수와 미리 접촉하는 탬퍼링이다.`, picks: [
      ['규정 위반이라며 전화를 끊는다', '감독 신뢰 상승', c => say('다음 날 아무 일 없었다는 듯 훈련장에 나갔다.', trust(c, 5), mood(c, 4))],
      ['조건만 들어 본다', 'FA 때 그 구단의 제안이 좋아짐. 들키면 조사', c => { c.life.tam = { club: suitor(c), lv: 1, year: c.date.year }; return say('숫자 하나를 듣고 전화를 끊었다. 밤새 잠이 오지 않았다.', mood(c, -6)); }],
      ['몰래 만나 계약을 약속한다', 'FA 때 아주 큰 제안을 보장. 들키면 출장 정지와 벌금', c => { c.life.tam = { club: suitor(c), lv: 2, year: c.date.year }; return say('지하 주차장 끝자리에서 악수를 나눴다. 이제 돌이킬 수 없다.', mood(c, -10)); }],
      ['구단과 리그에 신고한다', '신뢰와 인기 상승. 그 구단은 이번 겨울 협상에서 빠짐', c => { const id = suitor(c); c.life.black = id; LF.note(c, `${full(id)}, 탬퍼링으로 제재금과 지명권 박탈 징계`, true); return say(`리그는 ${P.club(id).name}에 제재금을 물리고 신인 지명권을 빼앗았다.`, trust(c, 10), fans(c, 6)); }]] },
    photo: { when: c => kbo(c) && live(c) && !!c.life.tam, w: 12, once: 1, title: '기자가 가진 사진', ask: c => `한 기자가 ${P.club(c.life.tam.club).name} 관계자와 관련된 사진과 통화 기록을 갖고 있다며 확인을 요청했다.`, picks: [
      ['사실이 아니라고 말한다', '조사 위험이 남음', c => half() ? '기사는 나가지 않았다. 아직은.' : (c.life.probe = { club: c.life.tam.club, lv: c.life.tam.lv, same: false }, say('기사가 나갔고 리그가 사실 확인에 들어갔다.', fans(c, -5)))],
      ['그 구단과의 연락을 끊는다', '약속은 사라지지만 위험도 줄어듦', c => { c.life.tam = null; return say('번호를 지우고 야구장으로 향했다.', mood(c, 10)); }],
      ['구단에 먼저 털어놓는다', '신뢰 하락, 약속과 조사 위험이 사라짐', c => { c.life.tam = null; return say('단장은 한참 말이 없다가, 알려 줘서 고맙다고 했다.', trust(c, -6)); }]] },
    probe: { when: c => pro(c) && !!c.life.probe && c.date.month >= 3 && c.date.month <= 10, w: 400, title: '탬퍼링 조사위원회', ask: c => { const p = c.life.probe; return `리그 조사위원회가 출석을 통보했다. ${full(p.club)}와의 ${p.lv > 1 ? '사전 계약 약속' : '사전 접촉'} 정황이 담긴 자료가 책상 위에 놓여 있다.`; }, picks: [
      ['인정하고 책임진다', '정해진 징계를 받음', c => { const p = c.life.probe, h = p.lv > 1; c.life.probe = null; return say(`“잘못했습니다.” ${punish(c, h ? 25 : 8, h ? 10000 : 2000, '탬퍼링')}. ${P.club(p.club).name}도 제재금을 물었다.`, fans(c, h ? -10 : -4)); }],
      ['끝까지 부인한다', '무혐의가 될 수도, 징계가 두 배가 될 수도 있음', c => { const p = c.life.probe, h = p.lv > 1; c.life.probe = null; return Math.random() < (h ? .35 : .6) ? say('증거가 부족하다는 결론이 났다. 의심의 눈길은 남았다.', fans(c, -3)) : say(`통화 녹음이 나왔다. ${punish(c, h ? 50 : 18, h ? 20000 : 5000, '탬퍼링과 허위 진술')}.`, fans(c, -16), trust(c, -10)); }],
      ['상대 구단의 접근 과정을 밝힌다', '징계가 가벼워지지만 신뢰 하락', c => { const p = c.life.probe, h = p.lv > 1; c.life.probe = null; return say(`녹취와 문자를 모두 제출했다. ${punish(c, h ? 12 : 3, h ? 4000 : 1000, '탬퍼링')}. ${LF.josa(P.club(p.club).name, '은', '는')} 지명권을 잃었다.`, trust(c, p.club === c.team.id ? -20 : -4)); }]] },
    supplement: { when: c => pro(c), w: 3, title: '라벨 없는 보충제', ask: () => '체육관에서 만난 트레이너가 회복에 좋다며 라벨이 뜯긴 통을 건넨다. 다음 주에는 도핑 검사가 있다.', picks: [['성분 확인을 도핑방지 기구에 맡긴다', '신뢰 상승', c => say('결과는 금지 성분 포함. 통은 증거로 넘겨졌다.', trust(c, 4))], ['정중히 돌려준다', '변화 없음', () => '검증된 것만 먹겠다고 답했다.'], ['별일 있겠냐며 먹는다', '회복되지만 적발되면 중징계', c => Math.random() < .3 ? say(`검사에서 금지 성분이 나왔다. ${punish(c, 72, 5000, '금지 약물 검출')}.`, fans(c, -22), trust(c, -15)) : say('몸은 가벼워졌지만 검사 날까지 마음을 졸였다.', fat(c, -20), mood(c, -8))]] },
    broker: { when: c => pro(c) && c.player.age <= 30, w: 2, one: 1, title: '식당 구석의 남자', ask: () => '선배의 지인이라던 남자가 봉투를 밀어 놓으며 속삭였다. “첫 타자 결과만 정해 주면 돼. 아무도 몰라.” 승부조작 제안이다.', picks: [['그 자리에서 신고한다', '신뢰와 인기 상승', c => say('남자는 경찰에 넘겨졌고, 리그는 자진 신고를 공개적으로 칭찬했다.', trust(c, 10), fans(c, 9))], ['봉투를 돌려주고 나온다', '마음이 무거움', c => say('문을 닫고 나왔지만 신고하지 않은 것이 오래 걸렸다.', mood(c, -14))]] },
    brawl: { when: c => pro(c) && live(c) && c.lg.level === 1, w: 3, title: '벤치클리어링', ask: () => '등 뒤로 날아온 공에 동료가 쓰러졌다. 양 팀 선수들이 마운드로 쏟아져 나온다.', picks: [['맨 앞에서 맞선다', '인기와 신뢰 상승, 출장 정지', c => say(`몸싸움이 전국에 중계되었다. ${punish(c, 3, 300, '벤치클리어링 폭력 행위')}.`, fans(c, 6), trust(c, 4))], ['달려가 동료들을 말린다', '신뢰 상승', c => say('엉킨 사람들 사이에서 팔을 벌렸다.', trust(c, 5))], ['벤치에 남는다', '신뢰 하락', c => say('감독의 눈길이 잠시 머물렀다.', trust(c, -6))]] },
    abs: { when: c => pro(c) && live(c), w: 3, title: '기계가 부른 스트라이크', ask: c => hitter(c) ? '자동 볼 판정이 무릎 아래 걸친 공을 삼진으로 선언했다. 더그아웃이 술렁인다.' : '자동 볼 판정이 완벽해 보인 공을 볼로 선언했다. 만루가 되었다.', picks: [['판정 기준을 분석한다', '선구 또는 위기관리 경험치', c => say('존의 끝을 숫자로 외우기 시작했다.', more(c, { [wise(c)]: 460 }))], ['헬멧을 던지며 항의한다', '퇴장, 경기력이 오르거나 내림', c => say(`퇴장당했다. ${punish(c, 1, 100, '거친 항의')}.`, flow(c, half() ? .25 : -.15), fans(c, 2))], ['고개를 끄덕이고 돌아선다', '컨디션 상승', c => say('다음 공만 생각하기로 했다.', mood(c, 8))]] },
    leakdm: { when: c => pro(c) && c.life.fans >= 15, w: 3, title: '비공개 계정', ask: () => '친구들만 보는 계정에 쓴 팬 험담이 캡처되어 퍼지고 있다.', picks: [['바로 사과문을 올린다', '인기 소폭 하락', c => say('자필 사과문이 실렸고 며칠 뒤 잠잠해졌다.', fans(c, -3))], ['해킹당했다고 말한다', '절반의 확률로 크게 번짐', c => half() ? say('의심은 남았지만 넘어갔다.', fans(c, -1)) : say(`거짓말이 드러났다. ${punish(c, 5, 500, '품위 손상')}.`, fans(c, -14))], ['팬을 직접 만나 사과한다', '인기 상승', c => say('당사자가 웃으며 사인을 받아 갔다.', fans(c, 4), fat(c, 4))]] },
    second: { when: c => kbo(c) && winter(c) && c.lg.level === 0 && c.player.age >= 22, w: 14, once: 1, title: '2차 드래프트', ask: () => '구단의 보호 명단에서 이름이 빠졌다. 다른 구단이 지명하면 새 기회를 얻을 수 있다.', picks: [['지명을 기대하고 인사를 다닌다', '지명되면 다른 구단으로 이적', c => { if (Math.random() < .6) { const x = LF.trade(c); if (x) return `${full(x.to)}의 지명을 받았다. 새 유니폼에 이름이 박혔다.`; } return say('끝내 이름은 불리지 않았다.', mood(c, -10), more(c, { [main(c)]: 300 })); }], ['남아서 자리를 되찾겠다고 말한다', '신뢰와 경험치', c => say('운영팀장이 처음으로 웃었다.', trust(c, 6), more(c, { [main(c)]: 260 }), fat(c, 6))]] },
    union: { when: c => pro(c) && c.player.age >= 26 && winter(c), w: 3, one: 1, title: '선수협회의 전화', ask: () => '선수협회가 최저 연봉 인상 협상의 대의원을 맡아 달라고 부탁한다.', picks: [['맡는다', '인기 상승, 피로 증가', c => say('후배들의 최저 연봉이 올랐다.', fans(c, 6), fat(c, 12))], ['기부로 돕는다', '지출, 인기 상승', c => say('은퇴 선수 지원 기금에 이름을 올렸다.', pay(c, -1000), fans(c, 4))], ['훈련에 집중한다', '경험치', c => say('묵묵히 배트와 공을 챙겼다.', more(c, { [power(c)]: 300 }))]] },
    signs: { when: c => pro(c) && live(c) && c.lg.level === 1, w: 2, title: '사인 훔치기 의혹', ask: () => '전력분석원이 상대 포수의 사인을 실시간으로 알려 주겠다고 한다. 명백한 규정 위반이다.', picks: [['거절하고 감독에게 알린다', '신뢰 상승', c => say('다음 날 그 장비는 창고에서 사라졌다.', trust(c, 6))], ['한 번만 써 본다', '경기력 상승, 적발되면 징계', c => Math.random() < .4 ? say(`중계 화면에 잡혔다. ${punish(c, 10, 1000, '사인 훔치기')}.`, fans(c, -10)) : say('이상할 만큼 모든 것이 잘 보였다. 떳떳하지는 않았다.', flow(c, .5), mood(c, -8))], ['듣지 않은 것으로 한다', '변화 없음', () => '귀를 막고 타석과 마운드만 생각했다.']] }
  });
  function half() { return Math.random() < .5; }
  return { agent, canHire, hire, table, done, compensate, settleOption, optText, punish, nearFA, suitor };
})();
