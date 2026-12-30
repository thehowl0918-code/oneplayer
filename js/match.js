/* match.js — 3D 경기 화면. 타석(볼카운트까지)과 한 이닝 투구를 직접 조작한다.
   판정은 engine.js, 수비·주루 시간표는 play.js가 정하고 여기서는 입력과 연출을 맡는다. */
window.OP = window.OP || {};

OP.match = (() => {
  const E = OP.engine, PL = OP.play, BD = OP.body, MO = OP.motion, W = OP.world, { clamp, gauss, esc, pick } = OP.util;
  const SPEED = { slow: 2.7, normal: 2.2, fast: 1.75 }, WIND = 1.25, SWING_LAG = 0.1, PERFECT = 0.95;
  const HITS = { '1B': '안타', '2B': '2루타', '3B': '3루타', HR: '홈런' }, OUTS = { ground: '땅볼 아웃', liner: '직선타 아웃', fly: '뜬공 아웃', pop: '내야 뜬공' };
  const SCENES = [
    { inn: '3회말', outs: 0, bases: [0, 0, 0], us: 0, them: 0, text: '첫 타석, 주자 없음' },
    { inn: '6회말', outs: 1, bases: [1, 0, 1], us: 1, them: 2, text: '1사 1·3루, 한 점 뒤진 상황' },
    { inn: '9회말', outs: 2, bases: [0, 1, 0], us: 2, them: 3, text: '9회말 2사 2루, 한 방이면 동점' }
  ];

  function uniformOf(c) { const p = c.player, l = p.look, A = OP.life.serving && OP.life.serving(c) === 'sangmu' && OP.life.ARMY; if (A) return { main: A.main, trim: A.trim, base: A.base, skin: l.skin, hairColor: l.hairColor, pattern: 'plain', eyes: l.eyes, extra: l.extra, number: p.number, name: p.name, mark: A.mark, word: A.word }; if (c.game && c.game.cup && c.game.cup.key === 'nt') return { main: '#1b3f92', trim: '#d0212f', base: '#ffffff', skin: l.skin, hairColor: l.hairColor, pattern: 'plain', eyes: l.eyes, extra: l.extra, number: p.number, name: p.name, mark: 'K', word: '대한민국' }; return { main: l.main, trim: l.trim, base: l.base, skin: l.skin, hairColor: l.hairColor, pattern: l.pattern, eyes: l.eyes, extra: l.extra, number: p.number, name: p.name, mark: c.team.mark, word: c.team.name }; }
  function rivalUniform(c, id) { const o = OP.SCHOOLS.filter(s => s.id !== c.team.id && s.main !== c.player.look.main), s = OP.schoolById(id) || o[(c.player.number + c.team.name.length) % o.length]; return { school: s, main: s.main, trim: s.trim, base: '#c9ced6', pattern: 'plain', mark: s.mark, word: s.name, eyes: 'calm', extra: 'none', hairColor: '#1d1a1c' }; }

  /* G를 주면 9이닝 정식 경기, 없으면 상황 연습(입단 테스트) */
  /* 타석, 마운드, 수비 위치를 오간다. 차례가 바뀔 때마다 그쪽 화면으로 다시 연다. */
  function start(root, career, done, G, save, role) {
    if (!G) return run(root, career, done, G, save, role || career.player.role); let cur; const first = G.role === 'pitcher' || (G.two && G.half === 0 && OP.game.pitcher(G).me) ? 'pitcher' : 'hitter', go = (r, job) => { cur = run(root, career, done, G, save, r, go, !!cur, job); }; go(first);
    return { stop: () => cur.stop(), get state() { return cur.state; } };
  }
  function run(root, career, done, G, save, role, flip, again, job) {
    /* 경기에서는 컨디션과 피로가 반영된 능력치를 쓴다 */
    const p = Object.assign({}, career.player, { stats: G ? OP.game.mine(G, role === 'fielder' ? 'hitter' : role).stats : OP.growth.effective(career) }), set = OP.save.settings, hit = role === 'hitter', glv = role === 'fielder', myK = glv ? OP.game.fieldPos(G) : 'P', slow = hit ? SPEED[set.speed] || SPEED.normal : 1.5;
    const X = OP.game, mine = uniformOf(career), riv = rivalUniform(career, G && G.sides[0].id), skins = OP.LOOK.skin, team = u => (n, i) => Object.assign({}, u, { number: n, name: null, skin: skins[i % 3], eyes: i % 3 ? 'calm' : 'fierce', extra: 'none', hairColor: OP.LOOK.hairColor[0] });
    const defU = team(hit ? riv : Object.assign({}, mine)), offU = team(hit ? Object.assign({}, mine) : riv), high = W.high, tex = high ? 512 : 256;
    let pitHand = hit ? 'R' : p.throws; const rivalName = OP.player.randomName(), rival = { vel: 27 + Math.random() * 9, brk: 36, mix: ['FF', 'FF', 'FF', 'SL', 'CU', 'CH'] };
    const types = p.pitches && role === 'pitcher' ? Object.keys(p.pitches) : [], me = hit ? p.stats : null;
    root.innerHTML = `<div class="match ${hit ? 'bat' : glv ? 'pit fld' : 'pit'}${types.length > 2 ? ' multi' : ''}"><canvas id="ov" tabindex="0" aria-label="경기 화면"></canvas>
      <div class="bug"><b id="mi"></b><div class="sc"><span id="t1"></span><b id="s1"></b><span id="t2"></span><b id="s2"></b></div><svg viewBox="0 0 44 34" aria-label="주자"><g id="mb"><rect x="28" y="15" width="11" height="11"/><rect x="16.5" y="3.5" width="11" height="11"/><rect x="5" y="15" width="11" height="11"/></g></svg><div class="bso" id="mc"></div></div>
      <div class="mtop"><span id="mg"></span>${hit ? '<button class="chip" id="au"></button>' : ''}${G ? `<button class="chip" id="ao">${hit ? '이 타석 자동' : glv ? '이 수비 자동' : '이 이닝 자동'}</button>` : ''}<button class="chip" id="tq">나가기</button></div>
      <div id="tm" class="call" role="status"></div><div id="pi" class="pinfo"></div><div id="ti" class="tip"></div>
      <div class="card me"><small>${hit ? '타자' : glv ? OP.POSITIONS[myK].name : '투수'} No.${p.number}</small><b>${esc(p.name)}</b><span>${hit ? `컨택 ${p.stats.con} · 파워 ${p.stats.pow} · 선구안 ${p.stats.eye}` : glv ? `수비 ${p.stats.def} · 송구 ${p.stats.arm} · 주루 ${p.stats.run}` : `구속 ${p.stats.vel} · 제구 ${p.stats.ctl} · 구위 ${p.stats.stf}`}</span>${hit || glv ? '' : '<i class="en"><u id="te"></u></i>'}</div>
      ${hit || glv ? '' : `<div class="types${types.length > 2 ? ' many' : ''}" role="group" aria-label="구종">${types.map((t, i) => `<button data-t="${t}"><b>${OP.PITCHES[t].short}</b><small>${Math.round(E.topSpeed(p.stats.vel) * OP.PITCHES[t].speed)}km/h</small><i><u style="width:${p.pitches[t]}%"></u></i></button>`).join('')}</div>`}
      <div class="pads">${hit ? '<button id="bz" class="pad small">번트<kbd>Z</kbd></button>' : ''}<button id="bs" class="pad">${hit ? '타격' : glv ? '포구' : '투구'}<kbd>Space</kbd></button></div>
      <div class="gl" id="gl2"><button class="pad" id="fc">포구<kbd>Space</kbd></button></div>
      <div class="thr" id="th" aria-label="송구할 곳">${[[2, '2루'], [3, '3루'], [1, '1루'], [4, '홈']].map(([b, n]) => `<button data-b="${b}">${n}<kbd>${b}</kbd></button>`).join('')}</div>
      ${G ? '<div class="relay" id="rl"><ol id="rt"></ol><div class="rb"><button class="btn" id="fd"></button><button class="btn" id="sl" hidden>도루 시도</button><button class="btn go" id="sk">내 차례까지 넘기기</button></div></div>' : ''}
      <div class="pip" id="pp" hidden><span id="pn"></span></div><div class="hl" id="hl"><p><b id="h1"></b><span id="h2"></span></p></div>
      <div class="load" id="ld"><b>${again ? { hitter: '타석으로', pitcher: '마운드로', fielder: '수비 위치로' }[role] : '경기장 입장 중'}</b></div></div>`;
    const $ = i => root.querySelector('#' + i), ov = $('ov'), g = ov.getContext('2d');
    let alive = true, dpr = 1, all = [], def = {}, runners = [], batter, batR, batL, umpire, ball, scene = 0;
    const st = { phase: 'load', t: 0, B: 0, S: 0, O: 0, bases: [0, 0, 0], us: 0, them: 0, inn: '', cur: { x: 0, y: .78 }, keys: {}, type: types[0], energy: G || hit ? 1 : OP.growth.energy(career), prev: null, list: [], score: hit ? 0 : 60, pitches: 0, stat: { h: 0, hr: 0, rbi: 0, bb: 0, k: 0, runs: 0, far: 0, fast: 0 }, trail: [], bunt: false };

    /* ── 선수 배치 ── */
    const make = o => { const a = BD.create(Object.assign({ high, tex }, o)); a.group.visible = false; W.add(a.group); all.push(a); a.run = 0; return a; };
    const put = (a, x, z, th) => { a.group.position.set(x, 0, -z); a.group.rotation.y = th; a.x = x; a.z = z; a.th = th; };   // z는 중견수 쪽이 +
    const face = (a, x, z) => Math.atan2(x - a.x, -(z - a.z));
    function build() {
      const T = G && G.sides[hit ? 0 : 1], nums = G ? Object.keys(PL.FIELD).map(k => k === 'P' ? T.pitchers[T.pit].num : T.lineup.find(x => x.pos === k).num) : [11, 27, 3, 4, 6, 5, 9, 8, 24];
      Object.keys(PL.FIELD).forEach((k, i) => { def[k] = !hit && k === myK ? make({ uniform: mine, glove: 1, hair: p.look.hair, glasses: p.look.extra === 'glasses', height: p.height, mirror: p.throws === 'L', tex: high ? 1024 : 512 }) : make({ uniform: defU(nums[i] === p.number ? 33 : nums[i], i), head: k === 'C' ? 'mask' : 'cap', glove: 1, height: 174 + i * 7 % 13 }); });
      if (hit) { if (G) setPitcher(); myBat(p.bats === 'S' ? (pitHand === 'R' ? 'L' : 'R') : p.bats); }
      else { batR = make({ uniform: offU(25, 1), head: 'helmet', bat: 1, height: 183 }); batR.side = 'R'; batL = make({ uniform: offU(51, 2), head: 'helmet', bat: 1, height: 177, mirror: true }); batL.side = 'L'; }
      for (let i = 0; i < 3; i++) runners.push(make({ uniform: offU([2, 13, 44][i], i), head: 'helmet', height: 176 + i * 3 }));
      if (high && !hit) umpire = make({ uniform: { main: '#1a1d24', trim: '#1a1d24', base: '#2a3140', pants: '#4a505c', skin: skins[1], pattern: 'plain', mark: '', eyes: 'calm' }, height: 180 });
      ball = BD.ball(); W.add(ball);
    }

    const drop = a => { all = all.filter(x => x !== a); a.dispose(); };
    function myBat(side) { if (batter && batter.side === side) return; if (batter) drop(batter); batter = make({ uniform: mine, head: 'helmet', bat: 1, hair: p.look.hair, glasses: p.look.extra === 'glasses', height: p.height, mirror: side === 'L', tex: high ? 1024 : 512 }); batter.side = side; batter.info = p.stats; }
    /* 상대 투수가 바뀌면 손과 등번호에 맞춰 새로 세운다 */
    function setPitcher() { const q = G.sides[0].pitchers[G.sides[0].pit]; if (def.P && def.P.who === q.name) return; if (def.P) drop(def.P); def.P = make({ uniform: defU(q.num, G.sides[0].pit), glove: 1, height: 178 + G.sides[0].pit * 3, mirror: q.hand === 'L' }); def.P.who = q.name; pitHand = q.hand; }
    const renum = (a, u, n) => { if (a.uniform.number !== n) a.repaint(Object.assign({}, a.uniform, { number: n })); };

    /* ── 화면 표시 ── */
    function hud() {
      $('mi').textContent = st.inn; $('t1').textContent = mine.word; $('t2').textContent = riv.word; $('s1').textContent = st.us; $('s2').textContent = st.them; $('mg').textContent = G ? (hit ? `오늘 ${X.lineText('hitter', X.mine(G, role).line)}` : glv ? OP.POSITIONS[myK].name : `투구 수 ${X.mine(G, role).line.n}`) : hit ? `${Math.min(3, scene + 1)}번째 타석 / 3` : `투구 수 ${st.pitches}`;
      Array.from($('mb').children).forEach((r, i) => r.setAttribute('class', st.bases[i] ? 'on' : ''));
      $('mc').innerHTML = [['B', st.B, 3], ['S', st.S, 2], ['O', st.O, 2]].map(([k, v, n]) => `<span>${k}${Array.from({ length: n }, (_, i) => `<i class="${i < v ? k : ''}"></i>`).join('')}</span>`).join('');
      if (st.phase === 'sim') return W.board({ line: G.sides.map(s => [s.name, s.runs, X.total(s), s.h, s.e]), now: [G.inn, G.half], note: G.over ? '경기 종료' : `${st.inn} ${st.O}사` });
      W.board({ inning: st.inn, score: [[mine.word, st.us], [riv.word, st.them]], count: [st.B, st.S, st.O] });
      if ($('te')) $('te').style.width = Math.round(st.energy * 100) + '%';
    }
    let callT = 0; const call = (s, sub, cls = '', t = 1.5) => { $('tm').innerHTML = s ? `<strong>${esc(s)}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}` : ''; $('tm').className = 'call ' + cls + (s ? ' on' : ''); callT = t; };
    const tip = s => { $('ti').textContent = set.guide && s ? s : ''; }, info = s => { $('pi').textContent = s || ''; }, phase = x => { st.phase = x; st.t = 0; };
    const autoLabel = () => { if ($('au')) { $('au').textContent = set.aim === 'auto' ? '자동 조준 켜짐' : '자동 조준 꺼짐'; $('au').setAttribute('aria-pressed', set.aim === 'auto'); } };
    function view(cut) {
      const k = cut ? 0 : 6;
      if (hit) W.view([0, 1.55, 4.9], [0, .98, 0], 28.5, { k, minW: 2.75 }); else { const s = p.throws === 'R' ? -1 : 1; W.view([2.2 * s * Math.min(1, innerWidth / innerHeight * 1.05 + .02), 3.7, -42], [0, .93, 0], 6.4, { k, minW: 2.7 }); }
      W.light(0, -9, 15);
    }

    /* ── 흐름 ── */
    function newBatter() {
      st.B = st.S = 0; st.prev = null;
      if (G) {
        sync(); st.hot = OP.trait.tune(G); const b = X.batter(G), q = X.pitcher(G), s = X.sideOf(b, q); if (hit) { setPitcher(); myBat(s); batter.name = p.name; } else { batR.group.visible = batL.group.visible = false; batter = s === 'R' ? batR : batL; renum(batter, 0, b.num); batter.name = b.name; batter.info = b.stats; st.energy = q.en; }
        G.bases.forEach((r, i) => { if (r) renum(runners[i], 0, X.off(G).lineup[r.p].num); });
      } else if (!hit) { batter = Math.random() < .62 ? batR : batL; batter.name = OP.player.randomName(); const v = () => 36 + Math.random() * 14; batter.info = { con: v(), pow: v(), eye: v(), run: v() }; batR.group.visible = batL.group.visible = false; }
      place(); hud();
    }
    function place() {
      for (const k in def) { const [x, z] = PL.FIELD[k]; put(def[k], x, k === 'P' ? 18.4 : z, k === 'P' ? 0 : k === 'C' ? Math.PI : Math.atan2(-x, z)); def[k].group.position.y = k === 'P' ? .28 : 0; def[k].group.visible = !(hit && k === 'C'); def[k].goal = null; }
      if (umpire) { put(umpire, .32, -2.55, Math.PI); umpire.group.visible = true; }
      batter.group.visible = true; put(batter, batter.side === 'R' ? -.95 : .95, -.42, Math.PI); batter.bat.visible = true;
      runners.forEach((r, i) => { r.group.visible = !!st.bases[i]; const b = PL.BASES[i + 1], n = PL.BASES[i + 2], u = .11; put(r, b[0] + (n[0] - b[0]) * u, b[1] + (n[1] - b[1]) * u, 0); r.th = r.group.rotation.y = face(r, 0, 0); });
      st.bat = 0; st.swing = null; st.play = null; clearStage(); ball.visible = true; st.trail = [];
    }
    function sync() { const s = X.score(G); Object.assign(st, { inn: X.halfName(G), O: G.outs, bases: G.bases.map(b => b ? 1 : 0), us: s[1], them: s[0] }); }
    const baseText = () => { const b = [1, 2, 3].filter(i => st.bases[i - 1]); return b.length === 3 ? '만루' : b.length ? b.join('·') + '루' : '주자 없음'; };
    const lead = () => { const d = st.us - st.them; return d ? `${Math.abs(d)}점 차로 ${d > 0 ? '앞선' : '뒤진'} 상황` : '동점 상황'; };
    /* 직접 하는 수비: 내 쪽으로 타구가 오면 계산을 멈추고 수비 장면을 연다. 이때 null을 돌려준다 */
    const canField = () => set.field !== 'off' && !!flip && G.half === 0 && !X.isMe(G) && !!X.fieldPos(G);
    const step = o => { const m = X.isMe(G); if (canField() && !o) { const s = X.steal(G); if (s) return s; const v = X.simPA(G, { mine: X.fieldPos(G) }); if (v.kind === 'play' && !v.R.F.hr && v.R.fielder === X.fieldPos(G) && !v.hit.bunt) { if (glv) fieldIn(v); else { stop(); flip('fielder', v); } return null; } return X.apply(G, v); } const e = X.step(G, o); if (m) G.auto = (G.auto || 0) + 1; return e; };
    const myTurn = () => X.isMe(G) && st.auto !== X.halfName(G);
    /* 경기 진행: 내 차례면 직접 조작, 아니면 중계로 넘긴다 */
    function advance(same) {
      call(''); info(''); tip(''); if (save) save(G); if (G.over) { if (st.phase !== 'sim') { relay(true); st.t = .2; } st.closing = true; return; }
      if (!myTurn()) return relay(); if (flip && X.turn(G) !== role) { stop(); return flip(X.turn(G)); } const run = X.steal(G); if (run && (G.over || !myTurn())) return advance(same); ov.focus({ preventScroll: true }); root.firstElementChild.classList.remove('simming');
      if (same && !hit && st.half === X.halfName(G)) { newBatter(); ready(true); if (run) call(run.text, `주자 ${run.who}`, run.good === hit ? 'good' : '', 1.4); return; }
      st.half = X.halfName(G); newBatter(); phase('intro'); const L = hit ? X.mine(G, role).line : {}; call(hit ? `${L.pa + 1}번째 타석` : `${st.inn} 투구`, `${hit ? st.inn + ' ' : ''}${st.O}사 ${baseText()}, ${lead()}${run ? ` · ${run.who} ${run.text}` : ''}`, 'title', 9); tip('화면을 누르면 바로 시작합니다');
      W.view([hit ? 7 : -5, 3.2, 9], [0, 1.2, -6], 42, { minW: 4 }); W.view([hit ? 2 : -2, 2.2, 7.5], [0, 1.1, -10], 34, { k: .9, minW: 3 });
    }
    function relay(keep) { phase('sim'); st.play = null; clearStage(); root.firstElementChild.classList.add('simming'); all.forEach(a => { a.group.visible = false; }); ball.visible = false; sync(); hud(); logs(); const up = { shift: [0, -innerHeight * (innerWidth > 700 ? .2 : .25)] }; W.view([-6, 7, 6], [3, 22, -127], 34, Object.assign({ minW: 60 }, up)); W.view([5, 8, 0], [0, 23, -127], 30, Object.assign({ k: .12, minW: 55 }, up)); buttons(); }
    function buttons() { const out = !X.played(G); $('sk').textContent = G.over ? '경기 종료' : out ? '출전할 때까지 넘기기' : hit || glv ? '내 차례까지 넘기기' : '다음 등판까지 넘기기'; $('fd').hidden = !X.fieldPos(G) || G.over; $('fd').textContent = set.field === 'off' ? '수비: 자동' : '수비: 직접'; $('sl').hidden = !X.canRun(G); }
    function logs() { const n = G.log.slice(-40).reverse(); $('rt').innerHTML = n.map(e => `<li class="${e.my ? 'my' : e.glove ? 'glove' : e.sub ? 'sub' : ''}${e.runs ? ' run' : ''}"><small>${esc(e.inn)}</small><span>${e.who ? `<b>${esc(e.who)}</b> ` : ''}${esc(e.text)}${e.glove ? ' <em>내 수비</em>' : ''}</span>${e.runs ? `<strong>${e.score[1]} : ${e.score[0]}</strong>` : ''}</li>`).join('') || '<li class="sub"><small>1회초</small><span>경기가 시작됩니다</span></li>'; }
    function simTick() {
      if (st.closing) { if (st.t > 1.6) { stop(); done({ G }); } return; }
      if (st.t < (st.hold || .75)) return; st.t = 0; st.hold = 0; if (G.over || myTurn()) return advance(); const h = X.halfName(G), e = step(); if (!e || !alive) return; sync(); logs(); hud(); if (e.runs) { W.cheer(1.5); OP.sound.crowd(); } if (h !== X.halfName(G) && save) save(G); buttons(); if (X.canRun(G)) st.hold = 2.4; if (G.over || myTurn()) st.hold = 1.3; if (G.over) advance();
    }
    function skip() { if (st.phase !== 'sim' || st.closing) return; let n = 0; while (!G.over && !myTurn() && n++ < 600) if (!step()) return; sync(); logs(); hud(); advance(); if (G.over) st.t = 0; }
    /* 자동 진행: 타자는 이 타석, 투수는 이번 이닝을 계산에 맡긴다. 볼카운트는 이어받는다. */
    function autoPlay() {
      if (st.fd || st.phase === 'fwait') return fieldAuto();
      if (!['intro', 'ready', 'aim', 'after'].includes(st.phase) || (st.phase === 'after' && st.abEnd)) return; const o = { B: st.B, S: st.S }; if (!hit) st.auto = X.halfName(G); step(o); relay(); st.hold = 1.2;
      if (save) save(G);
    }
    function intro() {
      if (job) return fieldIn(job); if (G) return advance();
      if (hit) { const s = SCENES[scene]; Object.assign(st, { inn: s.inn, O: s.outs, bases: s.bases.slice(), us: s.us, them: s.them }); } else Object.assign(st, { inn: '9회초', O: 0, bases: [0, 0, 0], us: 3, them: 2 });
      newBatter(); st.prev = null; phase('intro'); call(hit ? `${scene + 1}번째 타석` : '1이닝 등판', hit ? SCENES[scene].text : '9회초 한 점 차 리드, 아웃카운트 세 개를 잡으세요', 'title', 9); tip('화면을 누르면 바로 시작합니다'); info('');
      W.view([hit ? 7 : -5, 3.2, 9], [0, 1.2, -6], 42, { minW: 4 }); W.view([hit ? 2 : -2, 2.2, 7.5], [0, 1.1, -10], 34, { k: .9, minW: 3 });
    }
    function ready(cut) {
      place(); hud(); view(cut); st.pitch = null; st.sim = null; st.release = 'none'; st.hint = ''; if (st.bunt) bunt(false);
      if (hit) { phase('ready'); st.err = { x: gauss() * (.07 - me.con * .0005), y: gauss() * (.06 - me.con * .0004) }; tip(scene === 0 && st.pitches === 0 ? (set.aim === 'auto' ? '빨간 원이 겹치는 순간 타격을 누르세요' : '화면을 끌어 노란 원을 공이 올 곳에 맞추고, 빨간 원이 겹칠 때 타격을 누르세요') : ''); }
      else { phase('aim'); tip(st.pitches === 0 ? '구종을 고르고 화면을 끌어 코스를 정한 뒤 투구를 누르세요' : st.bases[1] || st.bases[2] ? '득점권 위기입니다. 위기관리 능력이 제구에 영향을 줍니다' : ''); info(`${batter.name} · ${batter.side === 'R' ? '우타' : '좌타'}${hotText()}`); }
      if (G && hit) { const q = X.pitcher(G); info(`상대 투수 ${q.name} · ${q.hand === 'R' ? '우완' : '좌완'} · 최고 ${Math.round(E.topSpeed(q.stats.vel))}km/h${hotText()}`); if (X.mine(G, role).line.pa) tip(''); }
    }
    const hotText = () => st.hot && st.hot.length ? `\n특성 발동: ${st.hot.join(', ')}` : '';
    const crisis = () => !!(st.bases[1] || st.bases[2]);
    function release() {
      const P = def.P, h = P.hand(P.mirror ? 'L' : 'R', new THREE.Vector3()), from = { x: h.x, y: h.y, z: -h.z }, side = pitHand === 'R' ? -1 : 1;
      if (G && hit) {
        const q = X.pitcher(G), pl = X.plan(q, st.B, st.S); st.pitch = E.makePitch({ type: pl.type, vel: q.stats.vel, brk: q.stats.brk, comp: q.pitches[pl.type], target: pl.target, side, from, energy: q.en, sigma: E.pitchSigma({ ctl: q.stats.ctl, clt: q.stats.clt, type: pl.type, release: 'good', energy: q.en, crisis: crisis() }) }); X.thrown(G);
      } else if (hit) {
        const type = pick(rival.mix), zone = Math.random() < (st.B > 2 ? .8 : st.S > 1 ? .5 : .62), tg = zone ? { x: (Math.random() - .5) * .42, y: .56 + Math.random() * .43 } : pick([{ x: -.4, y: .7 }, { x: .4, y: .66 }, { x: .05, y: .3 }, { x: .1, y: 1.22 }]);
        st.pitch = E.makePitch({ type, vel: rival.vel, brk: rival.brk, comp: 42, target: tg, side, from, sigma: .05 });
      } else {
        const sg = E.pitchSigma({ ctl: p.stats.ctl, clt: p.stats.clt, type: st.type, release: st.release, energy: st.energy, crisis: crisis() });
        st.pitch = E.makePitch({ type: st.type, vel: p.stats.vel, brk: p.stats.brk, comp: p.pitches[st.type], target: st.cur, side, from, energy: st.energy, sigma: sg });
        E.league(G && G.pro); st.sim = E.npcSwing({ pitch: st.pitch, bat: batter.info, side: batter.side === 'R' ? 1 : -1, stf: p.stats.stf - (1 - st.energy) * 26, prev: st.prev, release: st.release, strikes: st.S }); if (G) { X.thrown(G); st.energy = X.pitcher(G).en; } else st.energy = Math.max(.25, st.energy - E.drain(p.stats.sta));
      }
      st.pitches++; st.prev = st.pitch; st.stat.fast = Math.max(st.stat.fast, Math.round(st.pitch.speed)); st.dur = E.flightTime(st.pitch.speed) * slow * (hit ? E.feel(st.pitch.speed) : 1); st.trail = []; phase('flight'); hud(); OP.sound.throwBall();
    }
    function judge() {
      const b = st.pitch, s = st.swing;
      if (!hit) return st.sim.swing ? st.sim.hit : { kind: st.sim.zone ? 'strike' : 'ball' };
      if (!s && !st.bunt) return { kind: E.inZone(b) ? 'strike' : 'ball' };
      const dt = st.bunt ? 0 : (s.t + SWING_LAG - st.dur) / (slow * .6), o = (E.league(G && G.pro), E.contact)({ dt, dx: b.x - st.cur.x, dy: b.y - st.cur.y, speed: b.speed, bat: me, side: batter.side === 'R' ? 1 : -1, bunt: st.bunt, pit: G ? { vel: X.pitcher(G).stats.vel, stf: X.pitcher(G).stats.stf, brk: b.brk } : { vel: b.vel, stf: 32, brk: b.brk } }), tw = E.timing(me.con), a = Math.abs(dt);
      o.hint = st.bunt ? '' : a <= tw * .8 ? '타이밍 PERFECT' : a <= tw * 1.7 ? (dt < 0 ? '조금 빠름' : '조금 늦음') : dt < 0 ? '타이밍 빠름' : '타이밍 늦음'; if (o.kind === 'whiff' && a <= tw * 3.2) o.hint = '타격 위치가 벗어남'; return o;
    }
    function decide() {
      const o = judge(), b = st.pitch; st.out = o; info(`${OP.PITCHES[b.type].short} ${Math.round(b.speed)}km/h${o.hint ? ' · ' + o.hint : ''}`); tip('');
      if (o.kind === 'inplay') return launch(o);
      if (o.kind === 'foul') { OP.sound.foul(); st.F = PL.flight(o); if (st.S < 2) st.S++; else if (o.bunt) st.S = 3; call(st.S > 2 ? '스리번트 아웃' : '파울'); }
      else { OP.sound.mitt(); if (o.kind === 'ball') { st.B++; call(st.B > 3 ? '볼넷' : '볼', '', st.B > 3 === hit ? 'good' : ''); } else { st.S++; const k = st.S > 2; call(k ? '삼진' : o.kind === 'whiff' ? '헛스윙' : '스트라이크', k && !hit ? '타자를 돌려세웠습니다' : '', !hit ? 'good' : ''); if (o.kind === 'whiff') OP.sound.swing(); } }
      const S = st.S, B = st.B; hud(); phase('after');
      if (S > 2) { st.stat.k++; endAB({ label: '삼진', pt: hit ? 3 : 9, good: !hit }, 1, 0, { kind: 'K' }); } else if (B > 3) { const w = PL.walk(st.bases); st.stat.bb++; if (!G) st.bases = w.bases; endAB({ label: '볼넷', pt: hit ? 20 : -9, good: hit }, 0, w.runs, { kind: 'BB' }); }
    }
    function launch(o) {
      const bi = batter.info, R = PL.resolve(o, { bat: bi, side: batter.side === 'R' ? 1 : -1, bases: G ? G.bases : st.bases, outs: st.O, def: 45, defs: G ? X.defs(G) : null }); if (role === 'pitcher' && G && set.field !== 'off' && R.fielder === 'P' && !R.F.hr && !o.bunt && R.tF > .44) return fieldGo(R, o); st.play = R; st.swingAt = hit && st.swing ? st.dur + st.t * 0 - st.swing.t : SWING_LAG; phase('play');
      OP.sound.hit(o.q); const good = !!HITS[R.result]; if (R.F.hr || (o.q > .75 && o.la > 15 && o.la < 45)) W.cheer(1.2);
      if (R.F.hr) call('', ''); st.shown = false; st.stat.far = Math.max(st.stat.far, Math.round(R.F.dist)); st.good = good; for (const k in def) def[k].group.visible = true;
      stage(R);
    }
    /* ── 타구 장면 준비 ── 카메라 구도, 수비 이동, 받는 사람, 슬라이딩을 시간표에서 미리 정한다 */
    const tall = () => innerHeight > innerWidth, pipRect = () => { const w = tall() ? innerWidth - 16 : clamp(innerWidth * .33, 270, 480), h = Math.round(w * (tall() ? .52 : .6)); return [tall() ? 8 : 12, innerHeight - h - 12, Math.round(w), h]; };
    const pipOn = () => set.pip !== false && !W.lite;
    const smooth = u => u * u * (3 - 2 * u);
    function frameField(pts, tilt, k) {
      const [, , , h] = pipRect(), T = tall(), pip = pipOn(), use = T && pip ? 1 - (h + 20) / innerHeight : .94, top = T ? 0 : 0, c = W.fit(pts, { tilt, fov: T ? 50 : 40, use: use * (T ? .86 : 1), wide: .95, cut: k < 2 ? 4 : 9 }); st.far = c.far; if (!hit && k > 2) W.view(c.p.map((v, i) => v + (c.l[i] - v) * .35), c.l, c.f, { near: 1.2 }); W.view(c.p, c.l, c.f, { k, near: c.near, shift: T && pip ? [0, -(h + 20) / 2 + 34] : [0, top] });
    }
    const DIAMOND = [[-21, 0, -19.4], [21, 0, -19.4], [0, 2, -40], [2.5, 0, 3.6], [-2.5, 0, 3.6]], PARK = DIAMOND.concat([[-37, 3, -73], [37, 3, -73], [0, 4, -88]]);
    function stage(R) {
      const B = PL.BASES, pts = PARK.slice(), last = R.F.hr ? R.F.P.length - 1 : Math.min(R.F.P.length - 1, Math.round(R.tF * 60));
      for (let i = 0; i <= last; i += 8) { const q = R.F.P[i], d = Math.hypot(q[0], q[2]); if (d < 118) pts.push([q[0], Math.min(q[1], tall() ? 15 : 20), -q[2]]); } if (R.pos) { pts.push([R.pos[0] - 4, 0, -R.pos[2] - 4], [R.pos[0] + 4, 3, -R.pos[2] - 4]); }
      st.pts = pts; st.tilt = tall() ? 40 : 29; frameField(pts, st.tilt, 4.2); st.bigTo = tall() ? 2.6 : 2; st.big = 1; W.light(0, -32, 60); root.firstElementChild.classList.add('live');
      /* 받는 사람과 슬라이딩 */
      for (const k in def) { const a = def[k]; a.vis = null; a.v = 0; a.goal = null; a.job = null; a.done = 0; } batter.vis = null; runners.forEach(r => { r.vis = null; }); assign(R);
      const at0 = k => { const a = def[k], q = a.goal; return q ? [q.x, q.z] : [a.x, a.z]; };
      R.throws.forEach((h, n) => { const from = n ? R.throws[n - 1].who : R.fielder; h.who = Object.keys(def).filter(k => k !== from).sort((p, q) => Math.hypot(at0(p)[0] - h.to[0], at0(p)[1] - h.to[1]) - Math.hypot(at0(q)[0] - h.to[0], at0(q)[1] - h.to[1]))[0]; h.by = from; });
      R.moves.forEach(m => { const n = m.to - m.from, h = R.throws.find(h => h.base === m.to && Math.abs(h.t1 - m.t) < 1.4); m.slide = !R.F.hr && n > 0 && m.to >= 2 && (m.out || !!h || (n > 1 && m.to < 4)); });
      plot(R); st.pip = null; if (pipOn()) { const [x, y, w, h] = pipRect(), e = $('pp'); e.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; e.hidden = false; }
    }
    /* ── 직접 하는 수비 ── 움직이고, 때를 맞춰 잡고, 던질 곳을 고른다 */
    const FN = b => ['', '1루', '2루', '3루', '홈'][b];
    function fieldIn(v) {
      root.firstElementChild.classList.remove('simming'); root.firstElementChild.classList.add('fielding'); call(''); newBatter(); st.job = v; phase('fwait'); tip(''); info('');
      const a = def[myK]; view(true); fieldView(a, v.R, true); call(`${OP.POSITIONS[myK].name} 앞으로!`, `${v.R.type === 'ground' ? '땅볼' : v.R.type === 'liner' ? '강한 직선 타구' : '뜬공'}입니다. ${st.O}사 ${baseText()}`, 'title', 1.2); OP.sound.tap();
    }
    /* 홈 쪽 위에서 수비수를 내려다본다 */
    function fieldView(a, R, cut) {
      const q = R.pos || [a.x, 0, a.z], T = tall(), wt = T ? .4 : 1.2, mx = (a.x * wt + q[0]) / (1 + wt), mz = (a.z * wt + q[2]) / (1 + wt), sep = Math.hypot(a.x - q[0], a.z - q[2]), n = Math.hypot(mx, mz) || 1, far = (PL.isIn(myK) ? 8.5 : 10.5) + sep * .62 + (T ? 4 : 0), h = far * .62, hx = mx / n, hz = mz / n; W.view([mx - hx * far, h, -(mz - hz * far)], [mx, .6, -mz], T ? 50 : 42, { k: cut ? 0 : 4, near: 1 }); W.light(mx, -mz, 34); st.up = [hx, hz];
    }
    function fieldGo(R0, o) {
      const K = role === 'pitcher' ? 'P' : myK, a = def[K], S = p.stats, bi = batter.info, inn = PL.isIn(K), ctx = { bat: bi, side: batter.side === 'R' ? 1 : -1, bases: G.bases.map(b => b ? 1 : 0), outs: st.O, defs: X.defs(G) }, R = Object.assign({}, R0, { moves: R0.moves.map(q => Object.assign({}, q, { out: false, t: q.from ? q.t : Math.max(q.t, 4.3) })), throws: [], tF: 1e9, end: 1e9, great: '', hl: null });
      st.out = o; st.sim = { swing: true }; if (!st.pitch) st.pitch = { x: 0, y: .8, type: 'FF', speed: 140 }; st.shown = false; st.good = false; st.pip = null; for (const k in def) def[k].group.visible = true; call(''); phase('play'); OP.sound.hit(o.q);
      root.firstElementChild.classList.add('fielding'); root.firstElementChild.classList.remove('simming'); st.big = 1; st.bigTo = 1.5; for (const k in def) { const q = def[k]; q.vis = null; q.v = 0; q.goal = null; q.job = null; q.done = 0; } batter.vis = null; runners.forEach(q => { q.vis = null; });
      st.play = R; assign(Object.assign(R, { tF: R0.tF })); R.tF = 1e9; R.great = ''; a.goal = null; a.after = null; slides(R); fieldView(a, R0, role === 'pitcher');
      const sp = PL.speedOf(S.def) * (1 + (S.run - 60) * .001), Rn = 1.05 + S.def * .005, Rd = Rn + 1.35 + S.def * .009, win = .28 + S.def * .0036, seeAt = Math.max(.05, .8 - S.def * .0085), goal = [R0.pos[0], R0.pos[2]], tA = R0.tF;
      st.wideAt = 0; const f = st.fd = { a, K, R0, seeAt, goal, tA, Rn, Rd, win, press0: -9, quality: '', v: 0, over: false, held: false, tip: 1, tough: K === 'P' || !(R0.tough >= .2) ? 0 : R0.tough,
        pace: t => f.over ? 1 : f.held ? .5 : inn || t > tA - 1.5 ? (K === "P" ? .36 : .6) : 1,
        press: () => { const t = st.t; if (f.held) return; if (t - f.press0 < win + .12) return; f.press0 = t; OP.sound.tap(); if (f.wait != null) grab('late'); },
        toss: b => { if (!f.held || f.over) return; fling(b); }, grab, miss };
      if (scene === 0 && !st.seenF) { st.seenF = 1; tip(matchMedia('(pointer:coarse)').matches ? '화면을 끌면 움직입니다. 원이 겹칠 때 포구를 누르세요' : '방향키로 움직이고, 원이 겹칠 때 스페이스를 누르세요'); }
      function grab(q) {   // 공에 닿았다
        const t = st.t, P0 = PL.at(R.F, t), air = R.F.land == null || t * 60 < R.F.land, dive = f.dive, good = q === 'perfect', odds = dive ? diveOdds(f.gap, good) : 0, drop = dive ? Math.random() >= odds : !good && Math.random() < (q === 'late' ? .5 : .055 - S.def * .0006), off = 40 - S.def, late = q === 'late' || drop;
        if (drop && dive) { const l = Math.hypot(f.dx, f.dz) || 1, ux = f.dx / l, uz = f.dz / l; miss(true, odds); a.tr = { t: t + .13, x0: a.x, z0: a.z, x: a.x + ux * .6, z: a.z + uz * .6, ux, uz, d: .6, th: Math.atan2(ux, -uz), y: P0[1] }; return; } const caught = air && !late, base = inn ? (good ? .52 : .72) : (good ? .95 : 1.2), ready = t + base - (S.def - 60) * .0035 + (dive ? .7 : 0) + (late ? .85 : 0), routine = R0.outs > 0;
        const N = PL.hold(o, R.F, ctx, { k: K, t, p: [P0[0], Math.max(.05, P0[1]), P0[2]], air: caught, arm: S.arm, err: late && routine && !dive && air }); f.quality = q; f.held = true; f.ready = ready; f.late = late; f.t = t;
        a.act = dive ? 'dive' : P0[1] > 1.6 ? 'high' : P0[1] < .75 ? 'low' : 'mid'; N.cy = Math.max(.3, Math.min(P0[1], 2.4)); const th = Math.atan2(P0[0] - a.x, -(P0[2] - a.z)); a.goal = { x: a.x, z: a.z, x0: a.x, z0: a.z, t0: 0, t1: t, d: 1, th, ux: Math.sin(th), uz: -Math.cos(th) }; a.gd = [.1, .2, 1.2]; a.done = 1; a.y0 = null; N.hl = null; st.play = N; slides(N);
        call(late ? '공을 떨어뜨렸다!' : dive ? '호수비!' : good ? 'PERFECT 포구' : caught ? '잡았다!' : '포구', dive ? `성공 확률 ${Math.round(odds * 100)}%를 해냈습니다` : '', late ? '' : 'good', 1); if (dive && !late) { W.cheer(3); OP.sound.crowd(); }
        tip(''); const run = N.moves.some(m => m.to > m.from && !m.out); if (!run) { f.over = true; root.firstElementChild.classList.remove('fielding'); return later(N, dive ? 1 : 0); }
        root.firstElementChild.classList.add('throwing'); tip(''); later(N, dive ? .42 : 0); lamp(N);
      }
      function lamp(N) { root.querySelectorAll('[data-b]').forEach(b => { const m = N.moves.find(m => m.to === +b.dataset.b && m.to > m.from && !m.out), n = +b.dataset.b, d = PL.dist([a.x, a.z], PL.BASES[n]), ta = Math.max(f.ready, st.t + .1) + d / PL.handOf(S.arm, inn); b.className = !m ? 'off' : ta < m.t - (m.tag ? .12 : 0) ? 'ok' : 'no'; }); }
      f.lamp = lamp;
      function fling(b) {   // b루로 던진다
        const N = st.play, t = st.t, t0 = Math.max(f.ready, t + .1), d = PL.dist([a.x, a.z], PL.BASES[b]), step = (K === '1B' && b === 1 && d < 9) || d < 3.2, wild = !step && Math.random() < clamp(.012 + Math.max(0, 62 - S.arm) * .0018 - Math.max(0, S.arm - 62) * .0003 + (d > 42 ? .035 : 0) + (f.dive ? .04 : 0) + (f.late ? .04 : 0) - (f.quality === 'perfect' ? .012 : 0), .003, .2);
        PL.toss(N, b, t0, { hand: PL.handOf(S.arm, inn), wild, step }); f.over = true; const at = k => { const q = def[k], z = q.goal; return z && k !== K ? [z.x, z.z] : [q.x, q.z]; };
        N.throws.forEach((h, n) => { const from = n ? N.throws[n - 1].who : K; h.who = Object.keys(def).filter(k => k !== from).sort((x, y) => Math.hypot(at(x)[0] - h.to[0], at(x)[1] - h.to[1]) - Math.hypot(at(y)[0] - h.to[0], at(y)[1] - h.to[1]))[0]; h.by = from; });
        if (step) a.after = { x: PL.BASES[b][0], z: PL.BASES[b][1], t0, t1: t0 + d / 6.6 }; slides(N); root.firstElementChild.classList.remove('throwing', 'fielding'); if (wild) setTimeout(() => { if (alive) call('송구가 빗나갔다!', '', '', 1.6); }, 500); OP.sound.throwBall();
      }
      /* 몸을 날렸을 때 잡을 확률. 거리가 멀수록 낮고, 수비 능력과 타이밍이 좋을수록 높다 */
      function diveOdds(gap, good) { return clamp(PL.divePct(S.def, Math.max(f.tough, gap > 0 ? .9 + gap * .35 : 0)) + (S.def - 60) * .004 - .06 + (good ? .16 : 0), .08, .96); }
      f.odds = diveOdds;
      function miss(touched, odds) {   // 놓쳤다. 다른 수비수가 쫓아간다
        const t = st.t, N = PL.resolve(o, Object.assign({}, ctx, { skip: { k: K, now: t + .12 } })); f.over = f.held = true; f.missed = true; N.hl = null; if (R0.outs > 0 && !f.dive && (touched || f.near)) { if (N.result === '1B') { N.result = 'E'; N.error = true; } }
        N.fielderE = K; st.play = N; assign(N, t); N.great = ''; const at = k => { const q = def[k], z = q.goal; return z ? [z.x, z.z] : [q.x, q.z]; }; N.throws.forEach((h, n) => { const from = n ? N.throws[n - 1].who : N.fielder; h.who = Object.keys(def).filter(k => k !== from).sort((x, y) => Math.hypot(at(x)[0] - h.to[0], at(x)[1] - h.to[1]) - Math.hypot(at(y)[0] - h.to[0], at(y)[1] - h.to[1]))[0]; h.by = from; }); slides(N); if (N.fielder !== K) a.goal = null; root.firstElementChild.classList.remove('fielding'); tip(''); call(N.result === 'E' ? '놓쳤다!' : odds ? '아깝다!' : '빠져나갔다', odds ? `몸을 날렸지만 닿지 않았습니다. 성공 확률 ${Math.round(odds * 100)}%` : '', '', 1.4); later(N, odds ? .6 : 0);
      }
    }
    /* 몸을 날린 순간에는 그 선수를 잠깐 비춘 뒤 경기장 전체로 물러난다 */
    const later = (N, s) => { if (s > 0 && set.zoom !== false) { st.wideAt = st.t + s; const a = st.fd.a, T = tall(), n = Math.hypot(a.x, a.z) || 1, d = T ? 9 : 7.5; W.view([a.x - a.x / n * d, 3.6, -(a.z - a.z / n * d)], [a.x, .7, -a.z], T ? 48 : 40, { k: 7, near: 1 }); } else { st.wideAt = 0; wideView(N); } };
    const wideView = N => { const T = tall(); st.bigTo = T ? 2.5 : 2; const pts = DIAMOND.concat([[N.pos[0], 0, -N.pos[2]]]); st.pts = pts; st.tilt = T ? 40 : 30; const c = W.fit(pts, { tilt: st.tilt, fov: T ? 50 : 40, use: T ? .95 : .86, wide: .97, cut: 9 }); W.view(c.p, c.l, c.f, { k: 4.5, near: c.near, shift: [0, T ? innerHeight * .07 : 0] }); W.light(0, -32, 60); };
    function slides(R) { R.moves.forEach(m => { const n = m.to - m.from, h = R.throws.find(h => h.base === m.to && Math.abs(h.t1 - m.t) < 1.4); m.slide = !R.F.hr && n > 0 && m.to >= 2 && (m.out || !!h || (n > 1 && m.to < 4)); }); }
    /* 이 수비를 자동에 맡긴다 */
    function fieldAuto() { if (st.phase === 'fwait') { const v = st.job; st.fd = null; root.firstElementChild.classList.remove('fielding'); const b0 = X.batter(G); v.R = PL.resolve(v.hit, { bat: b0.stats, side: batter.side === 'R' ? 1 : -1, bases: G.bases, outs: G.outs, defs: X.defs(G) }); X.apply(G, v); G.auto = (G.auto || 0) + 1; if (save) save(G); st.job = null; relay(); st.hold = 1.1; } else if (st.fd && !st.fd.held) st.fd.auto = 1; else if (st.fd && !st.fd.over) { const b = [4, 2, 1, 3].find(n => root.querySelector(`[data-b="${n}"]`).className === 'ok') || 1; st.fd.toss(b); } }
    /* 내 선수의 움직임: 끌거나 방향키로 달리고, 손을 떼고 있으면 스스로 공을 쫓는다 */
    function fieldMe(R, t, dt) {
      const f = st.fd, a = f.a, S = p.stats, sp = PL.speedOf(S.def), k = st.keys, P0 = PL.at(R.F, t), P1 = PL.at(R.F, t + .05); let dx = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), dy = (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0), w = 1;
      if (drag && drag.stick) { const x = drag.x - drag.x0, y = drag.y0 - drag.y, l = Math.hypot(x, y); if (l > 8) { dx = x / l; dy = y / l; w = clamp(l / 46, .35, 1); f.moved = 1; } } else if (dx || dy) { const l = Math.hypot(dx, dy); dx /= l; dy /= l; f.moved = 1; }
      let vx = 0, vz = 0; if (f.dv > 0) { f.dv -= dt; vx = f.dx * 7.4; vz = f.dz * 7.4; } else if (dx || dy) { const [ux, uz] = st.up, rx = uz, rz = -ux; vx = (rx * dx + ux * dy) * sp * w; vz = (rz * dx + uz * dy) * sp * w; } else if (set.assist !== false || f.auto) { const wait = PL.isIn(f.K) ? .3 : .66; if (t > wait) { const gx = f.goal[0] - a.x, gz = f.goal[1] - a.z, d = Math.hypot(gx, gz); if (d > .12) { const v = Math.min(sp * 1.04, d * 6); vx = gx / d * v; vz = gz / d * v; } } }
      const e = 1 - Math.exp(-dt * 9); f.vx = (f.vx || 0) + (vx - (f.vx || 0)) * (f.dv > 0 ? 1 : e); f.vz = (f.vz || 0) + (vz - (f.vz || 0)) * (f.dv > 0 ? 1 : e); let x = a.x + f.vx * dt, z = a.z + f.vz * dt; const lim = E.fence(clamp(Math.atan2(x, z) * 57.3, -50, 50)) - 1.2, rr = Math.hypot(x, z); if (rr > lim) { x *= lim / rr; z *= lim / rr; }
      const dh = Math.hypot(P0[0] - x, P0[2] - z), dn = Math.hypot(P1[0] - x, P1[2] - z), low = P0[1] < 2.55, slowBall = Math.hypot(P1[0] - P0[0], P1[2] - P0[2]) / .05 < 9 && P0[1] < .6 && t > f.tA - .3, lead = t - f.press0, armed = lead <= f.win, G0 = reach(loc(a, P0[0], Math.max(.1, P0[1]), P0[2])); f.near = f.near || (low && dh < f.Rn + .7);
      if (f.auto && f.press0 < 0 && low && dh < 3.4) f.press0 = t;
      if (f.wait != null) { if (t > f.wait) { f.wait = null; if (!f.held) { put(a, x, z, a.th); return f.miss(false); } } }
      else if (low && dh <= f.Rn && (dn >= dh || dh < .5)) { put(a, x, z, a.th); if (f.tough && armed && !slowBall && !f.dive && t < f.tA + .2) { f.dive = 1; f.gap = 0; f.dx = (P0[0] - x) / (dh || 1); f.dz = (P0[2] - z) / (dh || 1); a.group.rotation.y = a.th = Math.atan2(f.dx, -f.dz); } if (armed || slowBall || f.dv > 0) return f.grab(slowBall && !armed ? 'good' : lead <= .2 ? 'perfect' : 'good'); f.wait = t + .13; }
      else if (low && armed && !f.dv && !f.dive && dh > f.Rn && dh <= f.Rd && dn >= dh - .35 && P0[1] < 1.9) { f.dive = 1; f.gap = dh - f.Rn; f.dv = .3; f.dx = (P0[0] - x) / dh; f.dz = (P0[2] - z) / dh; put(a, x, z, Math.atan2(f.dx, -f.dz)); a.group.rotation.y = a.th; if (dh <= f.Rd) { put(a, x + f.dx * Math.max(0, dh - f.Rn), z + f.dz * Math.max(0, dh - f.Rn), a.th); return f.grab(lead <= .2 ? 'perfect' : 'good'); } }
      else if (t > f.tA + .55 && (dh > f.Rd || t > f.tA + 1.2)) { put(a, x, z, a.th); return f.miss(false); }
      const v = Math.hypot(f.vx, f.vz); if (armed && low && dh < 5) { put(a, x, z, a.th); turn(a, face(a, P0[0], P0[2]), dt * 16); a.run += v * dt * 2.2 / st.big; return show(a, P0[1] > 1.6 ? MO.high(G0) : P0[1] < .7 ? MO.low(G0) : MO.mid(G0), dt, 22); }
      if (v > .8) return runTo(a, x, z, dt, {}); put(a, x, z, a.th); turn(a, face(a, P0[0], P0[2]), dt * 10); show(a, R.type === 'fly' || R.type === 'pop' ? BD.blend(BD.READY, BD.STAND, .5) : BD.READY, dt, 12);
    }
    /* 땅 위의 안내: 내 위치, 공이 올 곳, 조여드는 원, 공 그림자, 조이스틱 */
    function fieldDraw(t) {
      const f = st.fd; if (!f || f.missed) return; const el = (x, z, r, c, w, fill) => { g.beginPath(); for (let i = 0; i <= 28; i++) { const u = i / 28 * Math.PI * 2, q = W.project(x + Math.cos(u) * r, .06, -(z + Math.sin(u) * r)); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } if (fill) { g.fillStyle = c; g.fill(); } else { g.strokeStyle = c; g.lineWidth = w; g.stroke(); } };
      if (f.held) { if (!f.over) { f.lamp(st.play); el(f.a.x, f.a.z, 1.3, '#ffd640', 4); st.play.moves.forEach(m => { if (m.to > m.from && !m.out) { const b = PL.BASES[m.to]; el(b[0], b[1], 1.5, 'rgba(255,90,72,.9)', 4); } }); } return; }
      const P0 = PL.at(st.play.F, t); el(P0[0], P0[2], .32 + P0[1] * .02, 'rgba(0,0,0,.5)', 1, 1); el(f.a.x, f.a.z, f.Rn, '#ffd640', 4); if (t - f.press0 < f.win) el(f.a.x, f.a.z, f.Rn, 'rgba(255,214,64,.4)', 1, 1);
      if (t > f.seeAt) { const [x, z] = f.goal, left = Math.max(0, f.tA - t); el(x, z, f.Rn, 'rgba(255,90,72,.38)', 1, 1); el(x, z, f.Rn + left * 3.2, '#ff5a48', 4);
        const need = Math.hypot(x - f.a.x, z - f.a.z) - PL.speedOf(p.stats.def) * left - f.Rn; if ((need > .12 || f.tough) && left > .02) { const q = W.project(x, .1, -z), o = Math.round(f.odds(need, false) * 100); g.font = '700 17px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = 'rgba(6,18,15,.85)'; g.fillStyle = '#fff'; const T = `다이빙 ${o}%`; g.strokeText(T, q.x, q.y + 6); g.fillText(T, q.x, q.y + 6); } }
      if (drag && drag.stick) { const l = Math.hypot(drag.x - drag.x0, drag.y - drag.y0), k = Math.min(1, 46 / (l || 1)); g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 3; g.beginPath(); g.arc(drag.x0, drag.y0, 52, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(drag.x0 + (drag.x - drag.x0) * k, drag.y0 + (drag.y - drag.y0) * k, 22, 0, 7); g.fill(); }
    }
    /* ── 하이라이트 ── 호수비와 홈런의 순간에 그 선수에게 다가간다 */
    const NM = { P: '투수', C: '포수', '1B': '1루수', '2B': '2루수', SS: '유격수', '3B': '3루수', LF: '좌익수', CF: '중견수', RF: '우익수' };
    function plot(R) {
      R.hl = null; if (set.zoom === false) return; const f = def[R.fielder];
      if (R.F.hr) { const t0 = Math.max(2.3, R.F.P.length / 60 + .15), t1 = t0 + 1.9; R.end = Math.max(R.end, t1 + .7); R.hl = { t0, t1, hr: 1, title: '홈런!', text: `${batter.name || (hit ? p.name : '타자')} · ${Math.round(R.F.dist)}m` }; return; }
      if (!R.great || !f) return; const th = R.throws.find(h => h.by === R.fielder), who = G && X.dfn(G).lineup.find(x => x.pos === R.fielder); R.end = Math.max(R.end, R.tF + 1.5); R.hl = { t0: Math.max(.2, R.tF - .55), t1: Math.min(th ? Math.max(R.tF + .3, th.t0 - .08) : R.tF + 1.15, R.end - .35), title: '호수비!', text: `${NM[R.fielder]}${who ? ' ' + who.name : ''} · ${{ dive: '다이빙 캐치', jump: '점프 캐치', run: '전력 질주 캐치' }[R.great]}` };
      if (R.great === 'dive' && R.type === 'ground') R.hl.text = R.hl.text.replace('다이빙 캐치', '몸을 날린 수비');
    }
    const hid = []; function hlOff() { hid.splice(0).forEach(o => { o.group.visible = true; }); st.hl = null; const e = $('hl'); if (e) e.classList.remove('on'); if (root.firstElementChild) root.firstElementChild.classList.remove('zoom'); }
    function zoomIn(R, t, dt, bs) {   // 다가가 있는 동안 true
      const h = R.hl; if (!h || t < h.t0 || t > h.t1 || st.phase !== 'play') { if (st.hl) { hlOff(); if (!R.F.hr) frameField(st.pts, st.tilt, 5); if (pipOn()) $('pp').hidden = false; } return false; }
      const a = h.hr ? batter : def[R.fielder], S = st.big, x = a.x, z = a.z, y = a.group.position.y, bd = Math.hypot(bp.x - x, bp.z + z);
      if (!st.hl) { st.hl = h; root.firstElementChild.classList.add('zoom'); W.pip = null; $('pp').hidden = true; if (h.hr) h.dir = [Math.sin(a.th) * .9 + Math.cos(a.th) * .45, Math.cos(a.th) * .9 - Math.sin(a.th) * .45]; else { const q = a.goal, th = q && q.d > .6 ? q.th : face(a, 0, 0), rx = Math.cos(th), rz = -Math.sin(th), s = rx * -x + rz * z >= 0 ? 1 : -1; h.dir = [rx * s + Math.sin(th) * .55, rz * s + Math.cos(th) * .55]; } }
      if (!h.said && (h.hr || t > R.tF)) { h.said = 1; $('h1').textContent = h.title; $('h2').textContent = h.text; $('hl').classList.add('on'); $('hl').classList.toggle('bad', !h.hr && hit); if (!h.hr) { W.cheer(4); OP.sound.crowd(); } }
      const n = Math.hypot(...h.dir) || 1, wide = tall() ? 1.55 : 1, far = (h.hr ? 4.6 : 4.4 + Math.max(0, R.tF - t) * 3.4) * S * wide, near = h.hr ? 0 : clamp(1 - bd / 9, 0, 1) * .3, low = a.act === 'dive' ? .72 : a.act === 'jump' ? 1.35 : 1;
      W.view([x + h.dir[0] / n * far, y + (h.hr ? 1.5 : low + .55) * S, -z + h.dir[1] / n * far], [x + (bp.x - x) * near, y + low * S + (bp.y - low * S) * near * .5, -z + (bp.z + z) * near], 36, { k: t < h.t0 + .1 ? 9 : 7 }); ball.scale.setScalar(Math.min(bs, 1.9));
      const cam = W.camera.position, vx = x - cam.x, vz = -z - cam.z, vl = Math.hypot(vx, vz) || 1;   // 화면을 가리는 다른 선수는 잠시 비켜 둔다
      all.forEach(o => { if (o === a) return; const ox = o.x - cam.x, oz = -o.z - cam.z, al = (ox * vx + oz * vz) / vl, off = Math.abs(ox * vz - oz * vx) / vl, bad = al < vl - .3 && al > -S && off < 1.15 * S && Math.hypot(ox, oz) < vl + S; if (bad && o.group.visible) { o.group.visible = false; hid.push(o); } }); return true;
    }
    function clearStage(end) { W.pip = null; hlOff(); if (prop) { W.remove(prop.m); prop = null; } dust.forEach(d => { d.m.visible = false; d.life = 0; if (end) W.remove(d.m); }); all.forEach(a => { a.group.scale.setScalar(a.k); a.vis = null; if (a.bat) a.bat.visible = true; }); if ($('pp')) { $('pp').hidden = true; root.firstElementChild.classList.remove('live'); } }
    /* 치는 순간의 짧은 멈춤과 호수비의 느린 화면 */
    function pace(t) { if (st.fd) return st.fd.pace(t); const R = st.play, a = R && !R.F.hr && def[R.fielder]; if (t < .045) return .3; if (st.hl && !R.F.hr) return t < R.tF + .22 ? .36 : .62; if (st.hl) return .8; return a && (a.act === 'dive' || a.act === 'jump') && t > R.tF - .3 && t < R.tF + .12 ? .5 : 1; }
    function assign(R, now = 0) {
      const s = st.out.spray, go = (k, x, z, sp = 6) => { if (k !== R.fielder) def[k].goal = { x, z, sp }; }, B = PL.BASES, S = st.bigTo;
      if (R.F.hr) { const e = R.F.P[R.F.P.length - 1], k = s < -14 ? 'LF' : s > 14 ? 'RF' : 'CF', a = Math.atan2(e[0], e[2]), r = E.fence(a * 180 / Math.PI) - 3; def[k].goal = { x: Math.sin(a) * r, z: Math.cos(a) * r, sp: 7.2, wall: 1 }; for (const q of ['LF', 'CF', 'RF']) if (q !== k) { const [x, z] = PL.FIELD[q]; def[q].goal = { x: x * .8 + e[0] * .1, z: z + 6, sp: 4 }; } return; }
      for (const k in def) def[k].tr = null; (R.tried || []).forEach(q => { const o = def[q.k]; if (q.k === R.fielder || !o || q.t < now) return; const ex = q.p[0] - o.x, ez = q.p[2] - o.z, l = Math.hypot(ex, ez) || .01, mv = Math.max(0, l - 1.5 * S); o.tr = { t: q.t, x0: o.x, z0: o.z, x: o.x + ex / l * mv, z: o.z + ez / l * mv, ux: ex / l, uz: ez / l, d: mv, th: Math.atan2(ex, -ez), y: q.p[1] }; });
      const f = def[R.fielder], dx = R.pos[0] - f.x, dz = R.pos[2] - f.z, d = Math.hypot(dx, dz) || .01, y = R.pos[1], T = R.tF, inn = PL.isIn(R.fielder);
      const air = R.type !== 'ground' && R.outs > 0 && R.moves.some(m => m.from === 0 && m.out && m.t === T), need = (d - .8) / Math.max(.2, T - (inn ? .3 : .6)), body = R.fielder !== 'P' && R.fielder !== 'C';
      f.act = body && T > .5 && ((air && need > (inn ? 4 : 5)) || (!air && inn && y < .8 && need > 4.4)) ? 'dive' : air && inn && R.type === 'liner' && y > 2 ? 'jump' : y > 1.3 ? 'high' : y < .75 ? 'low' : 'mid';
      R.great = !R.outs || !body ? '' : f.act === 'dive' ? (need > (!air ? 4.75 : inn ? 4.9 : 5.45) ? 'dive' : '') : f.act === 'jump' ? (y > 2.4 ? 'jump' : '') : air && !inn && need > 4.8 ? 'run' : '';   // 가장 어려운 타구만 가까이서 보여 준다
      R.cy = f.act === 'dive' ? .32 * S : y * S;   // 선수를 크게 그린 만큼 잡는 높이도 맞춘다
      const gap = { jump: .12, high: .1, dive: 1.3, low: .52, mid: .5 }[f.act] * S, m = Math.max(0, d - gap); f.goal = { x: f.x + dx / d * m, z: f.z + dz / d * m, x0: f.x, z0: f.z, t0: now + .16, t1: Math.max(.3, T - (f.act === 'dive' ? .02 : .1)), d: m, th: Math.atan2(dx, -dz), ux: dx / d, uz: dz / d };
      if (R.fielder === '1B' && !R.throws.length && R.type === 'ground' && R.outs) f.after = { x: B[1][0], z: B[1][1], t0: T + .3, t1: Math.max(T + .5, R.moves.find(m => m.from === 0).t) }; else f.after = null;
      go(R.fielder === '1B' ? 'P' : '1B', B[1][0] - .5, B[1][1] + .2, 7); go(s < 0 ? '2B' : 'SS', .1, B[2][1] - .3, 7); go('3B', B[3][0] + .4, B[3][1] + .1, 6.5); go('C', 0, .35, 3);
      if (R.fielder !== '1B') go('P', R.type === 'ground' ? 5 * Math.sign(s || 1) : 0, R.runs ? -5 : 14, 4.5);
      for (const k of ['LF', 'CF', 'RF']) if (k !== R.fielder) { const [x, z] = PL.FIELD[k]; go(k, x + (R.pos[0] - x) * .35, z + (R.pos[2] - z) * .25, 6); } if (!inn) { const c = R.pos[0] < 0 ? 'SS' : '2B'; if (def[c].goal && Math.abs(def[c].goal.x) > 1 || !def[c].goal) def[c].goal = { x: R.pos[0] * .45, z: Math.min(52, R.pos[2] * .62), sp: 6.5 }; }
    }
    const label = R => { const o = st.out; return R.tagOut ? '주자까지 아웃' : R.mine && R.result !== 'E' && R.moves.some(m => m.from && m.out) && !['DP', 'FC'].includes(R.result) ? '송구 아웃' : R.result === 'DP' ? '병살타' : R.result === 'FC' ? '선행주자 아웃' : R.result === 'E' ? '실책 출루' : R.result === 'out' ? (R.sac ? '희생플라이' : o.bunt ? '번트 아웃' : OUTS[R.type]) : o.bunt ? '번트 안타' : HITS[R.result]; };
    function playDone() {
      const R = st.play, h = !!HITS[R.result], l = label(R), third = st.O + R.outs >= 3, force = third && ['out', 'DP', 'FC'].includes(R.result) && !R.sac, runs = force ? 0 : R.runs;
      if (h) { st.stat.h++; if (R.result === 'HR') st.stat.hr++; } st.bases = PL.after(R.moves);
      let pt; if (hit) { pt = { HR: 35, '3B': 32, '2B': 30, '1B': 25, E: 12, FC: 7, DP: 2 }[R.result]; if (pt == null) pt = R.sac ? 18 : st.out.q > .72 ? 12 : 7; } else pt = h ? -9 : R.outs > 1 ? 14 : R.outs ? 5 : -3;
      if (st.fd) { const f = G.fd || (G.fd = { n: 0, ok: 0, e: 0 }); f.n++; if (R.outs) f.ok++; if (R.error) f.e++; st.fd = null; root.firstElementChild.classList.remove('fielding', 'throwing'); }
      endAB({ label: l, pt, good: h === hit && R.result !== 'E', ev: Math.round(st.out.ev), dist: Math.round(R.F.dist) }, R.outs, runs, { kind: 'play', R, hit: st.out });
    }
    /* 한 타석 마무리 */
    function endAB(r, outs, runs, ev) {
      if (G) {
        G.mine = (G.mine || 0) + 1; const h = X.halfName(G), e = X.apply(G, ev), s = X.score(G); st.O += outs; st.us = s[1]; st.them = s[0]; if (h === X.halfName(G) && !G.over) st.bases = G.bases.map(b => b ? 1 : 0); st.abEnd = true; st.wait = 1.9; if (st.phase === 'play') phase('after'); hud(); if (save) save(G);
        if (hit && e.runs) { W.cheer(3); OP.sound.good(); } if (G.over) { call(G.end === '끝내기' ? '끝내기' : '경기 종료', `${st.us} : ${st.them}`, st.us > st.them ? 'good' : '', 3); st.wait = 2.6; } else if (h !== X.halfName(G)) { if (!hit) call('이닝 종료', '', 'good', 2); } else if (role === 'pitcher' && !X.pitcher(G).me) call('투수 교체', '감독이 마운드에 올라왔습니다', '', 2.4); else if (e.runs) call(r.label, `${e.runs}점 ${hit ? '타점' : '실점'}, ${st.us} : ${st.them}`, hit ? 'good' : '', 2);
        return;
      }
      if (hit) { st.us += runs; st.stat.rbi += runs; r.pt += runs * 5; } else { st.them += runs; st.stat.runs += runs; r.pt -= runs * 12; }
      r.runs = runs; r.pitch = `${OP.PITCHES[st.pitch.type].short} ${Math.round(st.pitch.speed)}km/h`; r.who = hit ? SCENES[scene].inn : batter.name; st.list.push(r); st.score += r.pt; st.O += outs; st.abEnd = true; if (st.phase === 'play') phase('after'); if (runs && hit) { W.cheer(3); OP.sound.good(); } st.wait = 1.9; hud();
      if (st.O >= 3 && !hit) call('이닝 종료', runs ? '' : st.stat.runs ? '' : '무실점으로 막았습니다', 'good', 3);
    }
    function next() {
      call(''); info('');
      if (!st.abEnd) return ready(true);
      st.abEnd = false; if (G) return advance(true); scene++;
      if (hit ? scene > 2 : st.O > 2 || st.them > 5 || st.list.length > 9) {
        if (!hit && !st.stat.runs) st.score += 5; if (!hit && st.pitches <= 12 && st.O > 2) st.score += 5; const s = clamp(Math.round(st.score), 0, 100), r = { score: s, grade: E.testGrade(s), list: st.list, stat: st.stat, pitches: st.pitches, at: Date.now() }; stop(); return done(r);
      }
      if (hit) intro(); else { newBatter(); ready(true); }
    }

    /* ── 입력 ── */
    function press() {
      if (st.phase === 'fwait') return; if (st.fd && st.phase === 'play') { if (!st.fd.over) return st.fd.press(); }
      if (st.phase === 'sim') return;
      if (st.phase === 'intro') { if (st.t > .4) { call(''); ready(true); } return; }
      if (st.phase === 'after') { if (st.t > .7) next(); return; }
      if (st.phase === 'play') { if (st.play.end - st.t > .5 && st.t > 1.5) st.t = Math.max(st.t, st.play.end - .5); return; }
      if (hit) { if (st.phase === 'flight' && !st.swing && !st.bunt && st.t < st.dur) { st.swing = { t: st.t }; OP.sound.swing(); } return; }
      if (st.phase === 'aim') { phase('wind'); tip('원이 노란 테두리와 겹칠 때 한 번 더 누르세요'); OP.sound.tap(); }
      else if (st.phase === 'wind' && st.release === 'none' && st.t > .25) { const e = Math.abs(st.t - PERFECT); st.release = e < .05 ? 'perfect' : e < .13 ? 'good' : 'bad'; st.relT = st.t; tip({ perfect: 'PERFECT 릴리스', good: '좋은 릴리스', bad: '릴리스가 흔들렸습니다' }[st.release]); OP.sound.tap(); }
    }
    function bunt(v) { st.bunt = v; $('bz') && $('bz').setAttribute('aria-pressed', v); }
    function setType(t) { if ((st.phase !== 'aim' && st.phase !== 'load' && st.phase !== 'intro') || !t) return; st.type = t; root.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t)); }
    const aimable = () => hit ? !st.swing && ['ready', 'wind', 'flight'].includes(st.phase) && set.aim !== 'auto' : st.phase === 'aim';
    function basis() { const a = W.project(0, .78, 0), b = W.project(.5, .78, 0), c = W.project(0, 1.28, 0); return { x: a.x, y: a.y, sx: (b.x - a.x) / .5, sy: (a.y - c.y) / .5 }; }
    const setCur = (x, y) => { st.cur.x = clamp(x, -.5, .5); st.cur.y = clamp(y, .22, 1.38); };
    let drag = null;
    ov.addEventListener('pointerdown', e => { e.preventDefault(); OP.sound.unlock(); ov.focus({ preventScroll: true }); if (st.fd && !st.fd.over) { drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, stick: 1, t: performance.now() }; return; } if (['intro', 'after', 'play'].includes(st.phase)) return press(); if (e.pointerType === 'mouse') { if (hit) press(); else if (st.phase === 'aim') { mouse(e); drag = { id: e.pointerId, mouse: 1 }; st.fixed = true; } else press(); return; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), phase: st.phase }; });
    const mouse = e => { const b = basis(); setCur((e.clientX - b.x) / b.sx, .78 + (b.y - e.clientY) / b.sy); };
    ov.addEventListener('pointermove', e => { if (drag && drag.stick && drag.id === e.pointerId) { drag.x = e.clientX; drag.y = e.clientY; return; } if (!aimable()) return; if (e.pointerType === 'mouse') { if (hit || !st.fixed || drag) mouse(e); return; } if (!drag || drag.id !== e.pointerId) return; const b = basis(), k = 1.35; setCur(st.cur.x + (e.clientX - drag.x) / b.sx * k, st.cur.y - (e.clientY - drag.y) / b.sy * k); drag.x = e.clientX; drag.y = e.clientY; });
    const up = e => { if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null; if (d.stick) return; if (!d.mouse && e.type === 'pointerup' && performance.now() - d.t < 220 && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 9 && (hit || d.phase === 'wind')) press(); };
    const kd = e => { if (document.querySelector('.modal')) return; if (/^Arrow/.test(e.key)) { st.keys[e.key] = 1; st.fixed = true; e.preventDefault(); return; } if (st.fd && !st.fd.over) { const w = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' }[e.code]; if (w) { st.keys[w] = 1; e.preventDefault(); return; } if (/^(Digit|Numpad)[1-4]$/.test(e.code)) { st.fd.toss(+e.code.slice(-1)); return; } } if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) press(); return; } if (e.repeat) return; if (hit && e.code === 'KeyZ') { if (!st.swing) bunt(!st.bunt); } else if (hit && e.code === 'KeyX') bunt(false); else if (!hit && (e.code === 'KeyQ' || e.code === 'KeyE')) { const n = types.length; setType(types[(types.indexOf(st.type) + (e.code === 'KeyE' ? 1 : n - 1)) % n]); } };
    const ku = e => { delete st.keys[e.key]; const w = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' }[e.code]; if (w) delete st.keys[w]; };
    const size = () => { dpr = Math.min(2, devicePixelRatio || 1); ov.width = innerWidth * dpr; ov.height = innerHeight * dpr; };
    addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('resize', size);
    const tap = (i, fn) => { const b = $(i); if (!b) return; b.addEventListener('pointerdown', e => { e.preventDefault(); OP.sound.unlock(); fn(); }); b.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); fn(); } }); };
    tap('bs', press); tap('fc', press); root.querySelectorAll('[data-b]').forEach(b => { const go = e => { e.preventDefault(); e.stopPropagation(); if (st.fd) st.fd.toss(+b.dataset.b); }; b.addEventListener('pointerdown', go); }); $('fd') && $('fd').addEventListener('click', () => { set.field = set.field === 'off' ? 'on' : 'off'; OP.save.saveSettings(); buttons(); OP.sound.tap(); }); tap('bz', () => { if (!st.swing && st.phase !== 'after' && st.phase !== 'play') bunt(!st.bunt); });
    root.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { setType(b.dataset.t); OP.sound.tap(); }));
    $('tq').addEventListener('click', () => { if (G && save) save(G); stop(); done(null); }); if (G) { $('ao').addEventListener('click', autoPlay); $('sk').addEventListener('click', skip); $('sl').addEventListener('click', () => { if (st.phase !== 'sim' || st.closing || !X.canRun(G)) return; const e = X.steal(G, true); if (!e) return; sync(); logs(); hud(); buttons(); if (e.good) { OP.sound.good(); W.cheer(1.2); } if (save) save(G); st.t = 0; st.hold = 1.6; if (G.over) advance(); }); } if ($('au')) $('au').addEventListener('click', () => { set.aim = set.aim === 'auto' ? 'manual' : 'auto'; OP.save.saveSettings(); autoLabel(); });

    /* ── 매 프레임 ── */
    function frame(dt) {
      if (!alive || st.phase === 'load') return; if (st.phase === 'play') dt *= pace(st.t); st.t += dt; if (callT > 0 && (callT -= dt) <= 0) $('tm').className = 'call';
      const k = st.keys, v = 1.1 * dt, dx = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), dy = (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0);
      if (aimable() && (dx || dy)) setCur(st.cur.x + dx * v * (hit ? 1 : -1), st.cur.y + dy * v);
      const ph = st.phase;
      if (ph === 'sim') { simTick(); if (alive) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ov.width, ov.height); } return; }
      if (ph === 'fwait') { if (st.t > .95) fieldGo(st.job.R, st.job.hit); else { animate(dt); draw(); } return; }
      if (ph === 'intro' && st.t > 3) { call(''); ready(true); }
      else if (ph === 'ready' && st.t > .7) phase('wind');
      else if (ph === 'wind' && st.t >= WIND) { animate(dt); release(); }
      else if (ph === 'flight') {
        const q = st.t / st.dur; if (hit && set.aim === 'auto' && !st.swing && q > .25) { const e = 1 - Math.exp(-dt * 9); st.cur.x += (st.pitch.x + st.err.x - st.cur.x) * e; st.cur.y += (st.pitch.y + st.err.y - st.cur.y) * e; }
        if (hit) { if (st.swing ? st.t >= Math.max(st.dur, st.swing.t + SWING_LAG) : st.bunt ? st.t >= st.dur : st.t >= st.dur + .1) decide(); } else if (st.t >= st.dur) decide();
      } else if (ph === 'play') {
        const R = st.play; if (!st.shown && !(st.fd && !st.fd.over) && !(R.mine && st.t < (R.throws.length ? R.throws[R.throws.length - 1].t1 : R.tF + .7)) && !(R.hl && !R.F.hr && st.t < R.hl.t1) && st.t > (R.F.hr ? 2.1 : ['out', 'DP', 'FC'].includes(R.result) && R.moves.some(m => m.out) ? Math.max(.6, ...R.moves.filter(m => m.out).map(m => m.t)) : Math.max(1, R.tF * .8))) { st.shown = true; const l = label(R), o = st.out; call(l, `타구 ${Math.round(o.ev)}km/h · ${Math.round(R.F.dist)}m`, (st.good === hit ? 'good ' : '') + (R.F.hr ? 'hr' : ''), 3); if (R.F.hr) { W.cheer(5); if (hit) OP.sound.homer(); OP.sound.crowd(); } else if (st.good) OP.sound.crowd(); }
        if (st.t > R.end) playDone();
      } else if (ph === 'after' && st.t > (st.abEnd ? st.wait || 1.9 : 1.25)) return next();
      if (!alive) return; animate(dt); draw();
    }
    const tv = new THREE.Vector3();
    function animate(dt) {
      const ph = st.phase, T = W.time, P = def.P, R = st.play, live = ph === 'play', tP = live ? st.t : R ? R.end + st.t : 0, inPlay = !!R;
      /* 투수 */
      if (!inPlay) { const t = ph === 'wind' ? st.t / WIND : ph === 'flight' ? 1 + st.t * .75 : ph === 'after' && st.pitch ? 1.9 : 0; BD.apply(P, BD.sample(BD.PITCH, t)); if (ph === 'after' && st.t < .7) BD.apply(P, BD.sample(BD.PITCH, 1 + Math.min(1.2, (st.dur + st.t) * .75))); }
      /* 타자 */
      const wx = st.pitch ? (hit ? st.cur.x : st.pitch.x) : 0, wy = st.pitch ? (hit ? st.cur.y : st.pitch.y + (st.out && st.out.kind === 'whiff' ? .15 : 0)) : .8;
      const swung = hit ? st.swing : st.sim && st.sim.swing, since = !swung ? -1 : ph === 'flight' ? (hit ? st.t - st.swing.t : st.t - st.dur + SWING_LAG) : (hit ? Math.max(st.dur, st.swing.t + SWING_LAG) - st.swing.t : SWING_LAG) + st.t;
      if (!inPlay || tP < .55) {
        let K; if (hit && st.bunt) { K = BD.BUNT; K = Object.assign({}, K, { g: local(wx, wy, K.d, .45, 0) }); }
        else if (since > 0) { const t = since < SWING_LAG ? .5 + since / SWING_LAG * .5 : 1 + (since - SWING_LAG) * 2.3; K = BD.sample(BD.SWING, t); const w = clamp(1 - Math.abs(t - 1) / .22, 0, 1); if (w > 0) { const L = local(wx, wy, K.d, .7, 0); K.g = K.g.map((q, i) => q + (L[i] - q) * w * (i === 2 ? .5 : 1)); } }
        else { const t = ph === 'wind' ? clamp((st.t - .45) / .6, 0, 1) * .3 : ph === 'flight' ? .3 + clamp(st.t / st.dur * 1.6, 0, 1) * .2 : 0; K = BD.sample(BD.SWING, t); K = Object.assign({}, K, { d: [K.d[0] + Math.sin(T * 2.6) * .05, K.d[1], K.d[2] + Math.cos(T * 2.1) * .06] }); }
        BD.apply(batter, K); batter.last = K; }
      function local(x, y, d, len, z) { const m = batter.mirror ? -1 : 1, n = Math.hypot(...d), k = batter.k, lx = -(x - batter.x) / k * m, lz = (z - batter.z) / k; return [clamp(lx - d[0] / n * len, -.62, -.05), clamp(y / k - d[1] / n * len, .55, 1.4), clamp(lz - d[2] / n * len, .1, .6)]; }
      /* 포수·심판 */
      if (!inPlay && def.C.group.visible) { const q = st.pitch && (ph === 'after' || st.t / st.dur > .45) ? st.pitch : st.cur, S = Object.assign({}, BD.SQUAT); S.l = [clamp(-q.x, -.5, .55), clamp(q.y + .02, .2, 1.3), .5]; BD.apply(def.C, S); }
      if (umpire) BD.apply(umpire, Object.assign({}, BD.READY, { l: [.2, .66, .32], r: [-.2, .66, .32], c: [0, 34, 0], gl: null }));
      if (inPlay) return playFrame(R, tP, dt);
      /* 야수: 투구에 맞춰 자세를 낮춘다 */
      const set1 = ph === 'wind' ? clamp(st.t / WIND, 0, 1) : ph === 'flight' || ph === 'after' ? 1 : 0;
      for (const k in def) { const a = def[k]; if (k === 'P' || k === 'C') continue; const b = Math.sin(T * 2.2 + a.x), K = BD.blend(BD.READY, BD.STAND, (1 - set1) * (.45 + b * .04)); K.p = [b * .02, K.p[1] + (ph === 'flight' ? Math.abs(Math.sin(st.t * 9)) * .05 * clamp(1 - st.t * 1.5, 0, 1) : 0), K.p[2]]; BD.apply(a, K); }
      runners.forEach((r, i) => { if (r.group.visible) BD.apply(r, MO.lead(Math.sin(T * 5 + i))); });
      /* 공 */
      let b = null; const hand = P.mirror ? 'L' : 'R';
      if (ph === 'flight') { const q = E.ballAt(st.pitch, Math.min(1.06, st.t / st.dur)); b = tv.set(q.x, q.y, -q.z); if (hit || st.t / st.dur < .97) st.trail.push([q.x, q.y, -q.z]); }
      else if (!inPlay && ph === 'after' && st.out) { if (st.out.kind === 'foul') { const f = PL.at(st.F, st.t); b = tv.set(f[0], f[1], -f[2]); } else b = tv.set(st.pitch.x, st.pitch.y, hit ? .9 : .92); }
      else b = P.hand(hand, tv);
      if (ph === 'after' && hit && !inPlay && st.out.kind !== 'foul') ball.visible = st.t < .06; ball.position.copy(b); ball.rotation.x += dt * 22; ball.rotation.y += dt * 6; ball.scale.setScalar(ph === 'flight' && hit ? 1.12 : 1);
    }
    /* ── 타구 장면 매 프레임 ── */
    let prop = null; const dust = [];
    const show = (a, K, dt, rate = 17) => { const o = a.vis; if (o) { const N = BD.blend(o, K, 1 - Math.exp(-rate * dt)); for (const k in N) if (!(k in K) || K[k] == null) delete N[k]; a.vis = N; } else a.vis = Object.assign({}, K); BD.apply(a, a.vis); };
    const lv = new THREE.Vector3(), loc = (a, x, y, z) => { a.group.updateMatrixWorld(); a.group.worldToLocal(lv.set(x, y, -z)); return [lv.x * (a.mirror ? -1 : 1), lv.y, lv.z]; };
    const reach = (g, max = .62) => { const s = [.18, 1.35, .05], v = g.map((q, i) => q - s[i]), l = Math.hypot(...v); return l > max * 1.7 ? v.map((q, i) => s[i] + q / l * max * 1.7) : g; };
    const lay = g => [clamp(g[0], -.12, .42), clamp(g[1], .08, .8), clamp(g[2], .85, 1.28)];   // 엎드려 뻗은 팔이 닿는 자리
    let puff = null;
    function smoke(x, z, n = 3, size = .7) {
      if (!puff) { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(214,170,130,.75)'); r.addColorStop(.5, 'rgba(196,146,104,.35)'); r.addColorStop(1, 'rgba(196,146,104,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); puff = new THREE.CanvasTexture(c); }
      while (n--) { let d = dust.find(d => d.life <= 0); if (!d) { if (dust.length > 25) return; d = { m: new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false })), life: 0 }; W.add(d.m); dust.push(d); } d.life = d.max = .5 + Math.random() * .4; d.size = size * (.7 + Math.random() * .7); d.v = [(Math.random() - .5) * 1.6, .5 + Math.random() * .9, (Math.random() - .5) * 1.6]; d.m.position.set(x + (Math.random() - .5) * .4, .15, -z + (Math.random() - .5) * .4); d.m.visible = true; }
    }
    const isDirt = (x, z) => { const d = Math.hypot(x, z - 18.4); return d < 29 && !(Math.abs(x) + Math.abs(z - 19.4) < 17.5 && Math.hypot(x, z - 18.4) > 2.8); };
    const turn = (a, th, k) => { let d = th - a.th; d = Math.atan2(Math.sin(d), Math.cos(d)); a.th += d * Math.min(1, k); a.group.rotation.y = a.th; };
    const throwPose = t => { const K = BD.sample(BD.THROW, 1 + (t < 0 ? t * .85 : t * 1.5)), z = K.p[2] * .75; const s = a => a && [a[0], a[1], a[2] - z].concat(a.slice(3)); return Object.assign({}, K, { p: [K.p[0], K.p[1], K.p[2] - z], l: s(K.l), r: s(K.r), L: s(K.L), R: s(K.R) }); };
    const hv = new THREE.Vector3(), glove = a => a.hand(a.mirror ? 'R' : 'L', hv), bare = a => a.hand(a.mirror ? 'L' : 'R', hv);
    /* 공의 위치. 손에 있으면 손을 따라가고, 던지는 순간 손에서 이어져 나간다 */
    function ballPos(R, t, out) {
      if (R.F.hr || t < R.tF) { const q = PL.at(R.F, t), w = R.F.hr ? 0 : smooth(clamp((t - R.tF + .8) / .8, 0, 1)), y1 = R.F.hr ? 1 : Math.max(.05, R.pos[1]); return out.set(q[0], R.F.hr ? q[1] : q[1] * (1 + (R.cy / y1 - 1) * w), -q[2]); }
      const h = R.throws.find(h => t >= h.t0 && t < h.t1);
      if (h) { const u = (t - h.t0) / (h.t1 - h.t0), d = Math.hypot(h.to[0] - h.from[0], h.to[1] - h.from[1]), S = st.big, w = def[h.who]; if (!h.off) { const q = bare(def[h.by]); h.off = [q.x - h.from[0], q.y - 1.7, q.z + h.from[1]]; } const k = Math.pow(1 - u, 2), e = u > .6 ? smooth((u - .6) / .4) : 0, g = e && w ? glove(w) : null; out.set(h.from[0] + (h.to[0] - h.from[0]) * u + h.off[0] * k, 1.7 + (1.25 * S - 1.7) * u + 4 * u * (1 - u) * d * .035 + h.off[1] * k, -(h.from[1] + (h.to[1] - h.from[1]) * u) + h.off[2] * k); if (g) out.lerp(g, e); return out; }
      const done1 = R.throws.filter(h => t >= h.t1).pop(), next = R.throws.find(h => t < h.t0), a = def[done1 ? done1.who : R.fielder]; if (next && next.by === (done1 ? done1.who : R.fielder) && t > next.t0 - .34) { const g = glove(a).clone(); return out.copy(g).lerp(bare(a), smooth(clamp((t - next.t0 + .34) / .12, 0, 1))); } return out.copy(glove(a));
    }
    const bp = new THREE.Vector3();
    /* 달리는 동작: 실제로 움직인 거리만큼 다리가 돈다 */
    function runTo(a, x, z, dt, o) { const mv = Math.hypot(x - a.x, z - a.z), v = mv / Math.max(dt, .001); a.v += (v - a.v) * Math.min(1, dt * 7); const acc = clamp((v - a.v) / 4, 0, 1); if (mv > .002) turn(a, Math.atan2(x - a.x, -(z - a.z)), dt * 13); put(a, x, z, a.th); a.run += mv * 2.05 / st.big; if (a.v > 4 && Math.floor(a.run / Math.PI) !== a.st && isDirt(a.x, a.z)) { a.st = Math.floor(a.run / Math.PI); smoke(a.x, a.z, 1, .45); } show(a, MO.sprint(a.run, clamp(v / 6.4, .4, 1.08), acc, o), dt, 34); }
    /* 몸을 날렸지만 놓친 수비수 */
    function tryPlay(a, t, dt) {
      const q = a.tr, u = clamp((t - .16) / Math.max(.1, q.t - .18), 0, 1), e = t - q.t; if (t < .16) return show(a, BD.READY, dt);
      if (e < -.28) { const w = u < .3 ? u * u / .51 : (.09 + .6 * (u - .3)) / .51; return runTo(a, q.x0 + (q.x - q.x0) * w, q.z0 + (q.z - q.z0) * w, dt, {}); }
      const G = [.1, clamp(q.y / st.big, .15, .7), 1.24]; turn(a, q.th, dt * 18); if (e < 0) { const w = 1 + e / .28; put(a, a.x + (q.x - a.x) * Math.min(1, dt * 9), a.z + (q.z - a.z) * Math.min(1, dt * 9), a.th); return show(a, MO.dive(G, w), dt, 26); }
      if (!q.s) { q.s = 1; smoke(a.x, a.z, isDirt(a.x, a.z) ? 7 : 2, 1); } if (e < .4) { const k = Math.exp(-5 * e) * 5 * dt; put(a, a.x + q.ux * k, a.z + q.uz * k, a.th); return show(a, MO.dive([.1, .16, 1.24], 1), dt, 18); } show(a, MO.kneel, dt, 10);
    }
    function mainPlay(a, R, t, dt) {
      const g = a.goal, T = R.tF, act = a.act, win = { low: .36, mid: .28, high: .6, jump: .34, dive: .3 }[act], th = R.throws.find(h => h.by === R.fielder), e = t - T, B = [R.pos[0], R.cy, R.pos[2]];
      if (t < T) {
        const u = clamp((t - g.t0) / (g.t1 - g.t0), 0, 1), q = u < .3 ? u * u / .51 : (.09 + .6 * (u - .3)) / .51, x = g.x0 + (g.x - g.x0) * q, z = g.z0 + (g.z - g.z0) * q, near = T - t < win; if (t < g.t0) return show(a, BD.READY, dt);
        if (!near && g.d > .6) return runTo(a, x, z, dt, act === 'high' && T - t < 1 ? { l: [.2, 1.62, .34], gl: [0, 1, .3] } : {});
        const mv = Math.hypot(x - a.x, z - a.z); put(a, x, z, a.th); a.run += mv * 2.4 / st.big; turn(a, act === 'high' || act === 'jump' ? face(a, 0, 0) : g.d > .4 ? g.th : face(a, B[0], B[2]), dt * 14); const G = reach(loc(a, B[0], B[1], B[2])), w = clamp(1 - (T - t) / win, 0, 1);
        if (act === 'dive') { if (w > .5 && !a.done) { a.done = 1; } a.gd = lay(loc(a, B[0], B[1], B[2])); return show(a, MO.dive(a.gd, w), dt, 26); }
        if (act === 'jump') { const h = Math.sin(w * Math.PI / 2) * .42; return show(a, MO.jump(reach(loc(a, B[0], B[1], B[2])), h), dt, 28); }
        const K = act === 'low' ? MO.low(G) : act === 'high' ? MO.high(G) : MO.mid(G); if (mv > .03 && w < .7) { const s = MO.brake(a.run); K.L = s.L; K.R = s.R; } return show(a, K, dt, act === 'high' ? 12 : 20);
      }
      if (a.done < 2) { a.done = 2; OP.sound.mitt(); st.pop = { t: 0, x: B[0], y: B[1], z: B[2] }; if (act === 'low' || act === 'dive') smoke(a.x, a.z, !isDirt(a.x, a.z) ? 1 : act === 'dive' ? 8 : 3, act === 'dive' ? 1.2 : .7); }
      if (th && t > th.t0 - .46 && t < th.t0 + .55) { turn(a, face(a, th.to[0], th.to[1]), dt * 15); return show(a, throwPose(t - th.t0), dt, 30); }
      if (act === 'dive' && e < .62) { const k = Math.exp(-5 * e) * 5 * dt; put(a, a.x + g.ux * k, a.z + g.uz * k, a.th); return show(a, e < .24 ? MO.dive([(a.gd || [.1])[0], .16, 1.24], 1) : e < (th ? .3 : .62) ? MO.show : MO.kneel, dt, 14); }
      if (act === 'dive' && e < .86) return show(a, MO.kneel, dt, 12);
      if (act === 'jump' && e < .3) return show(a, MO.jump([.16, 1.75 + .42 * Math.cos(e / .3 * 1.57), .1], .42 * Math.cos(e / .3 * 1.57)), dt, 26);
      if (e < .14 && act !== 'jump') { const G = loc(a, B[0], B[1], B[2]); G[1] += act === 'low' ? .1 : -.14; G[2] -= .1; return show(a, act === 'low' ? MO.low(reach(G)) : act === 'high' ? MO.high(reach(G)) : MO.mid(reach(G)), dt, 26); }
      if (a.after && t > a.after.t0) { const q = a.after, u = clamp((t - q.t0) / (q.t1 - q.t0), 0, 1); if (q.x0 == null) { q.x0 = a.x; q.z0 = a.z; } if (u < 1) return runTo(a, q.x0 + (q.x - q.x0) * u, q.z0 + (q.z - q.z0) * u, dt, { l: [.05, 1.15, .4] }); return show(a, MO.pop, dt, 10); }
      if (th && t < th.t0) { turn(a, face(a, th.to[0], th.to[1]), dt * 9); const h = Math.abs(Math.sin(e * 9)) * .09; const k = PL.isIn(R.fielder) ? .8 : 2.4, v = Math.sin(clamp(e / 1.2, 0, 1) * 3.14) * k * dt; put(a, a.x + (th.to[0] - a.x) / 40 * v, a.z + (th.to[1] - a.z) / 40 * v, a.th); return show(a, MO.tuck(h), dt, 14); }
      show(a, th ? BD.READY : e < 1.3 && R.outs ? MO.pop : BD.STAND, dt, 8);
    }
    function playFrame(R, t, dt) {
      if (st.wideAt && t >= st.wideAt) { st.wideAt = 0; wideView(R); }
      st.big += (st.bigTo - st.big) * Math.min(1, dt * 4); const S = st.big, live = st.phase === 'play'; all.forEach(a => a.group.scale.setScalar(a.k * S)); ballPos(R, t, bp); const bx = bp.x, by = bp.y, bz = -bp.z;
      for (const k in def) {
        const a = def[k]; if (a.y0 == null) a.y0 = a.group.position.y; const mound = Math.hypot(a.x, a.z - 18.4); a.group.position.y = mound < 2.6 ? .26 * clamp(1.6 - mound / 1.7, 0, 1) : 0;
        if (st.fd && a === st.fd.a && !st.fd.held) { fieldMe(R, t, dt); continue; }
        if (!R.F.hr && k === R.fielder) { if (a.tr && st.fd && a === st.fd.a && t < Math.min(a.tr.t + .6, R.tF - .3)) { tryPlay(a, t, dt); a.goal.x0 = a.x; a.goal.z0 = a.z; a.goal.t0 = t; continue; } mainPlay(a, R, t, dt); continue; }
        if (a.tr && t < a.tr.t + .95) { tryPlay(a, t, dt); continue; }
        const inn = R.throws.find(h => h.who === k), out = R.throws.find(h => h.by === k);
        if (out && t > out.t0 - .34 && t < out.t0 + .5) { turn(a, face(a, out.to[0], out.to[1]), dt * 22); const K = throwPose(t - out.t0), h = Math.sin(clamp((t - out.t0 + .3) / .6, 0, 1) * 3.14) * .22; K.p = [K.p[0], K.p[1] + h, K.p[2]]; K.L = K.L.slice(); K.R = K.R.slice(); K.L[1] += h; K.R[1] += h; show(a, K, dt, 32); continue; }
        if (inn && t > inn.t0 - .25 && t < inn.t1 + .7 && Math.hypot(a.x - inn.to[0], a.z - inn.to[1]) < 3.4) {
          turn(a, face(a, inn.from[0], inn.from[1]), dt * 12); const u = smooth(clamp((t - inn.t1 + .45) / .4, 0, 1)), e = t - inn.t1; if (e >= 0 && !inn.got) { inn.got = 1; OP.sound.mitt(); st.pop = { t: 0, x: bx, y: by, z: bz }; }
          const m = R.moves.find(m => m.to === inn.base && m.slide && Math.abs(m.t - inn.t1) < 1.2); if (e > .1 && m && !out) { show(a, MO.tag(clamp((e - .1) / .15, 0, 1)), dt, 22); continue; }
          const g = loc(a, bx, by, bz), dd = Math.hypot(...g.map((v, i) => v - [.2, 1.3, .2][i])), G = e < 0 && dd > 1.1 ? [.16, 1.36, .5 + .34 * u] : reach(g); show(a, e > .25 ? MO.tuck() : MO.stretch(G, inn.base === 1 ? u : u * .45), dt, 22); continue;
        }
        const q = a.goal; if (q && t > .28) { const gx = q.x - a.x, gz = q.z - a.z, d = Math.hypot(gx, gz); if (d > .15) { const v = Math.min(q.sp, (t - .28) * 11, d * 4 + .6), m = Math.min(1, v * dt / d); runTo(a, a.x + gx * m, a.z + gz * m, dt); continue; } }
        turn(a, face(a, bx, bz), dt * 7); show(a, R.F.hr && t > 2.6 ? MO.slump : BD.blend(BD.READY, BD.STAND, t > R.end - .8 || !live ? .8 : .1), dt, 9);
      }
      /* 타자와 주자 */
      if (t >= .5) { if (!prop) dropBat(); const m = R.moves.find(m => m.from === 0) || { from: 0, to: 1, t: 4.5 }; moveRunner(batter, m, 0, t, dt, .5, R); }
      runners.forEach((r, i) => { if (!r.group.visible) return; const m = R.moves.find(m => m.from === i + 1); if (m) moveRunner(r, m, i + 1, t, dt, .12, R); else show(r, MO.lead(Math.sin(t * 5)), dt); });
      if (prop) { const q = prop; if (q.m.position.y > .05 || q.v[1] > 0) { q.v[1] -= 9.8 * dt; q.m.position.x += q.v[0] * dt; q.m.position.y = Math.max(.05, q.m.position.y + q.v[1] * dt); q.m.position.z += q.v[2] * dt; q.m.rotateOnWorldAxis(q.ax, q.w * dt); if (q.m.position.y <= .05 && q.v[1] < -1.5) { q.v = q.v.map((v, i) => i === 1 ? -v * .3 : v * .5); q.w *= .5; } else if (q.m.position.y <= .05) q.m.rotation.set(Math.PI / 2, 0, .7); } }
      dust.forEach(d => { if (d.life <= 0) return; d.life -= dt; const u = 1 - d.life / d.max; d.m.position.x += d.v[0] * dt; d.m.position.y += d.v[1] * dt * (1 - u); d.m.position.z += d.v[2] * dt; d.m.scale.setScalar(d.size * (.6 + u * 1.7)); d.m.material.opacity = (1 - u) * .8; if (d.life <= 0) d.m.visible = false; });
      if (!R.F.hr && t < R.tF && R.F.land != null) { const i = Math.floor(t * 60), y = PL.at(R.F, t)[1]; if (y < .1 && st.bn !== Math.floor(i / 9) && isDirt(bx, bz)) { st.bn = Math.floor(i / 9); smoke(bx, bz, 2, .5); } }
      /* 공 */
      ballPos(R, t, bp); ball.position.copy(bp); ball.rotation.x += dt * 22; ball.rotation.y += dt * 6; ball.visible = !(R.F.hr && t > R.F.P.length / 60); const bs = clamp(W.camera.position.distanceTo(bp) / 20, 1, 4.2); ball.scale.setScalar(bs);
      const zoomed = zoomIn(R, t, dt, bs); if (R.F.hr && t > (R.hl ? R.hl.t1 : 3.6) && !st.trot) { st.trot = 1; frameField(DIAMOND, tall() ? 34 : 24, 1.6); }
      if (st.pop) { st.pop.t += dt; if (st.pop.t > .4) st.pop = null; }
      if (!zoomed && !st.fd) closeUp(R, t, dt, bs);
    }
    function dropBat() { batter.group.updateMatrixWorld(); const m = BD.bat(), hr = st.play.F.hr; batter.bat.matrixWorld.decompose(m.position, m.quaternion, m.scale); batter.bat.visible = false; W.add(m); const s = batter.side === 'R' ? -1 : 1; prop = { m, v: [s * 1.6, hr ? 4.6 : 2.2, hr ? -.6 : .8], ax: new THREE.Vector3(.3, .2, 1).normalize(), w: hr ? 13 : 8 }; const K = batter.last; batter.vis = K && K.g ? Object.assign({}, K, { l: K.g, r: [K.g[0], K.g[1] + .08, K.g[2]], g: null, d: null }) : null; st.trot = 0; }
    /* 멀리 달려가는 야수는 옆에서 비춘다 */
    function wayOut(a, R, t, tg) { const q = a.goal; if (tg || !q || !(q.d > 5) || R.fielder == null || a !== def[R.fielder]) return null; const th = q.th, rx = Math.cos(th), rz = -Math.sin(th), s = rx * -a.x + rz * a.z >= 0 ? 1 : -1; return [rx * s + Math.sin(th) * .25, rz * s + Math.cos(th) * .25]; }
    /* 확대 화면: 잡을 사람 → 받을 베이스 → 홈런이면 타자 */
    function closeUp(R, t, dt, bs) {
      if (!pipOn()) { W.pip = null; $('pp').hidden = true; return; } let a, name, tg = null; const h = R.throws.filter(h => t > h.t0 + .12).pop(), nm = { P: '투수', C: '포수', '1B': '1루수', '2B': '2루수', SS: '유격수', '3B': '3루수', LF: '좌익수', CF: '중견수', RF: '우익수' };
      if (R.F.hr || (t < R.tF - 1.6 && t < 1.1)) { a = batter; name = batter.name || '타자'; } else if (h) { a = def[h.who]; name = `${['', '1루', '2루', '3루', '홈'][h.base]} ${R.moves.some(m => m.to === h.base && Math.abs(m.t - h.t1) < 1.6) ? '승부' : '송구'}`; tg = h.to; } else { a = def[R.fielder]; name = nm[R.fielder]; }
      const S = st.big, x = tg ? (a.x + tg[0]) / 2 : a.x, z = tg ? (a.z + tg[1]) / 2 : a.z, y = a.group.position.y, d0 = Math.hypot(x, z) || 1, far = (tg ? 6 : 4.7) * S, side = x >= 0 ? -1 : 1, dir = a === batter ? [Math.sin(a.th) * .85 + Math.cos(a.th) * .55, Math.cos(a.th) * .85 - Math.sin(a.th) * .55] : wayOut(a, R, t, tg) || [(-x / d0) * .8 + side * .45, (z / d0) * .8 + .12], n = Math.hypot(...dir), bd = Math.hypot(bp.x - x, bp.z + z), near = !tg && a !== batter && bd < 6 ? clamp(1 - bd / 6, 0, 1) * .25 : 0;
      const p = [x + dir[0] / n * far, y + 1.75 * S, -z + dir[1] / n * far], l = [x + (bp.x - x) * near, y + .95 * S + (bp.y - S) * near * .8, -z + (bp.z + z) * near]; let q = st.pip; if (!q || q.a !== a) q = st.pip = { a, p, l }; else { const k = 1 - Math.exp(-9 * dt); q.p = q.p.map((v, i) => v + (p[i] - v) * k); q.l = q.l.map((v, i) => v + (l[i] - v) * k); }
      if ($('pn').textContent !== name) $('pn').textContent = name; W.pip = { p: q.p, l: q.l, f: 36, rect: pipRect(), before: () => ball.scale.setScalar(1.7), after: () => ball.scale.setScalar(bs) };
    }
    const R0 = () => st.play && ['fly', 'liner', 'pop'].includes(st.play.type) && st.play.result === 'out';
    function moveRunner(r, m, i, t, dt, t0, R) {
      const B = PL.BASES, n = Math.max(0, m.to - i); if (r.v == null) r.v = 0; if (!n) { turn(r, face(r, 0, 18), dt * 6); return show(r, MO.lead(0), dt); }
      const caught = m.from === 0 && m.out && R0(), T = caught ? 4.6 : m.t, te = caught && t > m.t ? m.t + (1 - Math.exp(-(t - m.t) * 1.7)) / 1.7 : t, ac = .9, tau = clamp(te - t0, 0, T - t0), W0 = Math.max(.2, T - t0), sd = tau < ac ? tau * tau / (2 * ac) : tau - ac / 2, u = clamp(sd / Math.max(.1, W0 - ac / 2), 0, 1);   // 0.9초 동안 속도를 붙인다
      const S = st.big, s = u * n, a = Math.min(n - 1, Math.floor(s)), f = s - a, A = a === 0 ? (i ? [B[i][0] + (B[i + 1][0] - B[i][0]) * .11, B[i][1] + (B[i + 1][1] - B[i][1]) * .11] : [batter.side === 'R' ? -.95 : .95, -.42]) : B[i + a], C = B[i + a + 1], bow = Math.sin(f * Math.PI) * (n > 1 ? 2 : 0), dx = C[0] - A[0], dz = C[1] - A[1], l = Math.hypot(dx, dz) || 1; let x = A[0] + dx * f + dz / l * bow, z = A[1] + dz * f - dx / l * bow;
      if (m.to === 4 && t > m.t + .9 && r !== batter) { r.group.visible = false; return; }
      if (m.slide) {   // 마지막 0.45초는 발부터 미끄러진다
        const e = t - (T - .45), end = a === n - 1; if (end && e > 0) { const k = .75 * S * clamp(e / .45, 0, 1); x -= dx / l * k; z -= dz / l * k; if (e < .5 && Math.random() < dt * 26) smoke(x, z, 2, 1); put(r, x, z, r.th); turn(r, Math.atan2(dx, -dz), dt * 14); return show(r, e < 1.05 ? MO.slide(clamp(e / .22, 0, 1)) : m.out ? MO.slump : MO.pop, dt, e < 1.05 ? 20 : 7); }
      }
      const over = m.from === 0 && m.to === 1 && t > T && !caught ? 5.2 * (1 - Math.exp(-(t - T) * 1.35)) : 0; x += dx / l * over; z += dz / l * over; const mv = Math.hypot(x - r.x, z - r.z), v = mv / Math.max(dt, .001);
      if (v > 1.1) { const hr = R.F.hr && r === batter && t > 2.3 && t < 4.4; return runTo(r, x, z, dt, hr ? { r: [-.24, 2.0 + Math.sin(t * 9) * .06, .12] } : {}); }
      put(r, x, z, r.th); show(r, m.out ? MO.slump : MO.pop, dt, 7);
    }

    /* 조작 안내 그림: 존, 타격 원, 타이밍 원 */
    function draw() {
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); const ph = st.phase; if (ph === 'intro' || st.play) { if (st.play && ph === 'play') { if (st.fd) fieldDraw(st.t); tail(st.t); burst(); } return; } if (ph === 'fwait') return;
      const b = basis(), X = x => b.x + x * b.sx, Y = y => b.y - (y - .78) * b.sy, S = Math.abs(b.sx), z = E.ZONE, x0 = Math.min(X(-z.x), X(z.x)), x1 = Math.max(X(-z.x), X(z.x)), y0 = Y(z.hi), y1 = Y(z.lo);
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.beginPath(); for (const k of [1 / 3, 2 / 3]) { g.moveTo(x0 + (x1 - x0) * k, y0); g.lineTo(x0 + (x1 - x0) * k, y1); g.moveTo(x0, y0 + (y1 - y0) * k); g.lineTo(x1, y0 + (y1 - y0) * k); } g.stroke();
      const ring = (x, y, r, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, Math.max(1, r), 0, 7); g.stroke(); }, disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      if (st.trail.length > 2 && (ph === 'flight' || ph === 'after')) { const n = st.trail.length, from = ph === 'after' ? 0 : Math.max(0, n - 14), hot = st.pitch ? clamp((st.pitch.speed - 146) / 14, 0, 1) : 0; for (let i = from; i < n; i += ph === 'after' ? 2 : 1) { const q = W.project(...st.trail[i]), a = ph === 'after' ? .3 : (i - from) / (n - from) * .4; disc(q.x, q.y, hit ? Math.max(1.5, .07 * S * 2.6 / (4.9 - st.trail[i][2])) : 3, hot && ph !== 'after' ? `rgba(255,${Math.round(255 - hot * 120)},${Math.round(255 - hot * 200)},${Math.min(.9, a * (1 + hot))})` : `rgba(255,255,255,${a})`); } }
      const cx = X(st.cur.x), cy = Y(st.cur.y);
      if (hit) {
        const R = E.reach(me.con) * S, s = E.sweet(me.con) * S, q = st.pitch && st.t / st.dur; if (ph !== 'after') { disc(cx, cy, R, 'rgba(255,214,64,.16)'); ring(cx, cy, R, 'rgba(255,255,255,.7)', 1.5); ring(cx, cy, s, '#ffd640', 3); disc(cx, cy, 3, '#ffd640'); }
        if (ph === 'flight') { const r0 = E.readAt(me.eye), end = (st.dur - SWING_LAG) / st.dur; if (q > r0) { const u = clamp((q - r0) / (end - r0), 0, 1), px = X(st.pitch.x), py = Y(st.pitch.y); const seen = me.eye >= 58 && u > clamp((92 - me.eye) / 42, .08, .8), ballOut = seen && !E.inZone(st.pitch); disc(px, py, .037 * S, ballOut ? `rgba(80,170,255,${.45 + u * .5})` : `rgba(255,90,72,${.35 + u * .5})`); ring(px, py, .06 * S + (1 - u) * .26 * S, ballOut ? `rgba(80,170,255,${Math.min(1, .3 + u)})` : `rgba(255,90,72,${Math.min(1, .3 + u)})`, 3.5); } }
      } else if (ph === 'aim' || ph === 'wind') {
        const sg = E.pitchSigma({ ctl: p.stats.ctl, clt: p.stats.clt, type: st.type, release: st.release === 'none' ? 'good' : st.release, energy: st.energy, crisis: crisis() }) * S * 1.5; disc(cx, cy, sg, 'rgba(255,214,64,.2)'); ring(cx, cy, 26, '#ffd640', 4); disc(cx, cy, 5, '#ff5a48');
        const pd = OP.PITCHES[st.type], sd = (p.throws === 'R' ? -1 : 1), k = .6, tx = cx - pd.bx * sd * b.sx * k, ty = cy + pd.by * b.sy * k; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo((tx + cx) / 2, (ty * 1.6 + cy * .4) / 2, cx, cy); g.stroke(); g.setLineDash([]);
        if (ph === 'wind') { const t = st.release === 'none' ? st.t : st.relT, r = 26 + (PERFECT - t) * 105; ring(cx, cy, Math.max(4, r), st.release === 'perfect' ? '#5fd08b' : st.release === 'bad' ? '#ff5a48' : '#ffffff', 5); }
      }
      if (ph === 'after' && st.pitch && !st.play) { const x = X(st.pitch.x), y = Y(st.pitch.y); disc(x, y, Math.max(6, .037 * S), st.out.kind === 'ball' ? '#5fd08b' : '#ffd640'); ring(x, y, Math.max(6, .037 * S), '#0c1f1a', 2); }
    }
    /* 잡는 순간 글러브 자리에 퍼지는 원 */
    function burst() { const q = st.pop; if (!q) return; const s = W.project(q.x, q.y, -q.z), u = q.t / .4; g.strokeStyle = `rgba(255,224,90,${1 - u})`; g.lineWidth = 5 * (1 - u) + 1; g.beginPath(); g.arc(s.x, s.y, 8 + u * 34, 0, 7); g.stroke(); g.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .3, r0 = 12 + u * 26, r1 = r0 + 12 * (1 - u); g.beginPath(); g.moveTo(s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0); g.lineTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1); g.stroke(); } }
    const tp = new THREE.Vector3();
    function tail(t) { if (t > (st.play.F.hr ? 5 : st.play.tF)) return; g.lineCap = 'round'; let a = null; for (let i = 0; i < 14; i++) { const q = ballPos(st.play, Math.max(0, t - i * .03), tp), s = W.project(q.x, q.y, q.z); if (a && s.ok) { g.strokeStyle = `rgba(255,255,255,${.5 * (1 - i / 14)})`; g.lineWidth = 5 * (1 - i / 14) + 1; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(s.x, s.y); g.stroke(); } a = s; } }

    function stop() { alive = false; W.onFrame = null; clearStage(true); all.forEach(a => a.dispose()); if (ball) W.remove(ball); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('resize', size); W.board({ title: career.team.name, sub: `${p.name} No.${p.number}` }); }
    size(); autoLabel(); if (!hit) setType(types[0]); setTimeout(() => { if (!alive) return; build(); $('ld').remove(); W.onFrame = frame; intro(); }, 60);
    return { stop, state: st };
  }
  return { start, uniformOf };
})();
