/* ui.js — 화면 그리기와 화면 이동 */
window.OP = window.OP || {};

OP.ui = (() => {
  const { esc, clamp } = OP.util, PL = OP.player, SV = OP.save, X = OP.game, Y = OP.growth, H = OP.hs, PR = OP.pro, LF = OP.life, E = OP.engine, W = OP.world, BD = OP.body;
  const app = document.getElementById('app');
  let draft = null, slot = null, career = null, game = null, backView = false;
  const high = c => Y.high(c), yearText = c => high(c) ? `${c.date.year}학년` : PR.label(c), teamFull = c => c.team.full || c.team.name, ageText = p => p.age ? `${p.age}세` : `${p.grade}학년`;
  const DL = OP.deal, SH = OP.shop, HL = OP.hall;
  const posName = p => OP.POSITIONS[p].name, TW = OP.two, posOf = p => TW.posOf(p), ROLE = { hitter: '타자', pitcher: '투수' };
  /* 종합 능력. 겸업 선수는 타석과 마운드를 따로 보여 준다 */
  const ovrText = (p, tag = '종합 ') => p.two ? (o => `타자 ${o.bat} · 투수 ${o.pit}`)(TW.ovr(p)) : `${tag}${PL.overall(p.pos, p.stats)}`;
  /* ── 3D 무대: 메뉴와 선수 화면 뒤에 서 있는 선수 ── */
  const asCareer = d => { const s = PL.schoolOf(d), h = PL.handsOf(d); return { player: { name: d.name.trim(), number: d.number, height: d.height, role: d.role, pos: d.pos, two: d.two, throws: h.t, bats: h.b, look: d.look }, team: { name: s.name, mark: s.mark } }; };
  const actorOf = (c, tex) => { const p = c.player, pit = p.role === 'pitcher'; return BD.create({ uniform: OP.match.uniformOf(c), head: 'cap', glove: pit, bat: !pit, hair: p.look.hair, glasses: p.look.extra === 'glasses', height: p.height, mirror: pit ? p.throws === 'L' : p.bats === 'L', high: W.high, tex }); };
  const stage = { actor: null, key: '', sig: '', c: null, el: null, spin: 0, turn: 0, zoom: false, moves: null };
  /* 훈련 화면에서 보여 주는 동작 */
  const MOVES = {
    bat: t => { const u = t % 2.5; return BD.sample(BD.SWING, u < 1.1 ? Math.max(0, u - .7) * .75 : .5 + (u - 1.1) * (u < 1.24 ? 3.5 : 1.35)); },
    pitch: t => { const K = BD.sample(BD.PITCH, Math.min(1.9, t % 2.9 * .95)), s = v => v && [v[0], v[1], v[2] - .6].concat(v.slice(3)); return Object.assign({}, K, { p: s(K.p), l: s(K.l), r: s(K.r), L: s(K.L), R: s(K.R) }); },
    run: t => BD.runPose(t * 13, 1.05), jog: t => BD.runPose(t * 9, .7),
    field: t => { const u = t % 2.6, B = BD.blend, e = x => Math.max(0, Math.min(1, x)); return u < .9 ? B(BD.READY, BD.SCOOP, e((u - .3) / .4)) : u < 1.5 ? B(BD.SCOOP, BD.READY, e((u - .9) / .4)) : B(BD.READY, BD.CATCH, Math.sin(e((u - 1.5) / 1.1) * Math.PI)); },
    weight: t => { const u = (1 - Math.cos(t * 2.6)) / 2, S = { p: [0, .56, -.16], y: [0, 14, 0], c: [0, 30, 0], h: [0, -14], l: [.3, 1.18, .1], r: [-.3, 1.18, .1], le: [1, -1, -.3], re: [-1, -1, -.3], L: [.2, 0, 0, 16, 0], R: [-.2, 0, 0, -16, 0] }, U = Object.assign({}, S, { p: [0, .94, 0], y: [0, 0, 0], c: [0, 2, 0], h: [0, 0], l: [.28, 1.5, .06], r: [-.28, 1.5, .06] }); return BD.blend(U, S, u); },
    rest: t => { const s = Math.sin(t * 1.3); return Object.assign({}, BD.STAND, { l: [.34 - .3 * Math.max(0, s), .95 + .95 * Math.max(0, s), .05], r: [-.34 + .3 * Math.max(0, s), .95 + .95 * Math.max(0, s), .05], c: [0, -4 * Math.max(0, s), 0] }); }
  };
  function pose(a, c, t) {
    const mv = stage.moves && stage.moves.length ? stage.moves[Math.floor(t / 5) % stage.moves.length] : null; if (a.bat) a.bat.visible = !mv || mv === 'bat'; if (c.player.role === 'hitter') { a.mirror = mv && mv !== 'bat' ? c.player.throws === 'L' : c.player.bats === 'L'; a.wear(mv === 'field' || mv === 'pitch'); }
    if (mv) return BD.apply(a, MOVES[mv](t % 5));
    const K = BD.HERO[c.player.role], b = Math.sin(t * 1.7); BD.apply(a, Object.assign({}, K, { p: [K.p[0], K.p[1] - .003 + b * .003, 0], c: [K.c[0], K.c[1] + b * .8, K.c[2]], h: [K.h[0] + Math.sin(t * .6) * 5, K.h[1], 0] }));
  }
  function hero(c, el, zoom) {
    if (!W.ok) return; stage.moves = null; stage.el = el; stage.c = c; stage.zoom = !!zoom;
    if (!c) { if (stage.actor) { stage.actor.dispose(); stage.actor = null; stage.key = ''; } W.onFrame = null; W.view([-8, 6, 11], [4, 5, -50], 44, { minW: 30 }); W.light(0, -8, 14); return; }
    const p = c.player, key = [p.role, p.look.hair, p.look.extra === 'glasses', p.height, p.role === 'pitcher' ? p.throws : p.bats === 'L'].join(), sig = JSON.stringify(OP.match.uniformOf(c));
    if (key !== stage.key) { if (stage.actor) stage.actor.dispose(); stage.actor = actorOf(c, W.high ? 1024 : 512); W.add(stage.actor.group); stage.key = key; stage.sig = sig; }
    else if (sig !== stage.sig) { stage.actor.repaint(OP.match.uniformOf(c)); stage.sig = sig; }
    W.light(0, 0, 4); W.onFrame = dt => {
      if (!stage.el || !stage.el.isConnected) return; const r = stage.el.getBoundingClientRect(), H = stage.zoom ? .98 : 2.16, y = stage.zoom ? 1.52 : 1.0, f = 24, d = Math.max(H * innerHeight / r.height, (stage.zoom ? .8 : 1.55) * innerHeight / r.width) / 2 / Math.tan(f / 2 * Math.PI / 180);
      stage.turn += ((backView ? Math.PI : 0) + stage.spin - stage.turn) * Math.min(1, dt * 9); stage.actor.group.rotation.y = stage.turn - .12; stage.actor.group.position.set(0, .06, 0); pose(stage.actor, c, W.time);
      const D = Math.min(15.5, d);   // 작은 칸에서는 더 물러날 수 없으니 화각을 넓힌다
      W.view([0, y + .22, D], [0, y, 0], D < d ? 2 * Math.atan(Math.tan(f / 2 * Math.PI / 180) * d / D) * 180 / Math.PI : f, { shift: [r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2] });
    };
    if (!el.dataset.spin) { el.dataset.spin = 1; let x = null; el.addEventListener('pointerdown', e => { x = e.clientX; el.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', e => { if (x != null) { stage.spin += (e.clientX - x) * .012; x = e.clientX; } }); ['pointerup', 'pointercancel'].forEach(n => el.addEventListener(n, () => { x = null; })); }
  }
  /* 목록에 쓰는 작은 사진 */
  const shots = {};
  function photo(c, bust) {
    if (!W.ok) return ''; const k = JSON.stringify([OP.match.uniformOf(c), c.player.height, c.player.look.hair, c.player.role, bust]);
    if (!shots[k]) { stage.moves = null; const v = stage.actor && stage.actor.group; if (v) v.visible = false; const a = actorOf(c, 512); a.group.position.set(0, .06, 0); a.group.rotation.y = .12; pose(a, c, 0); W.add(a.group); W.light(0, 0, 4); shots[k] = bust ? W.snapshot(260, 300, [0, 1.66, 3.3], [0, 1.48, 0], 18) : W.snapshot(400, 520, [0, 1.3, 6.6], [0, 1.0, 0], 19); a.dispose(); if (v) v.visible = true; }
    return `<img src="${shots[k]}" alt="${esc(c.player.name)} 선수">`;
  }
  const day = t => { const d = new Date(t); return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const $ = s => app.querySelector(s), $$ = s => Array.from(app.querySelectorAll(s));
  const on = (s, fn, ev = 'click') => $$(s).forEach(e => e.addEventListener(ev, x => fn(e, x)));

  function show(html, cls) {
    if (game) { game.stop(); game = null; }
    app.className = cls; app.innerHTML = html; window.scrollTo(0, 0);
  }
  function toast(msg) {
    document.querySelectorAll('.toast').forEach(e => e.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
  }
  function modal(title, body, buttons, mount) {
    const back = document.activeElement, m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${body}<div class="acts">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.text)}</button>`).join('')}</div></div>`;
    const close = () => { m.remove(); document.removeEventListener('keydown', key); if (back && back.isConnected) back.focus(); };
    const key = e => {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { const f = Array.from(m.querySelectorAll('button,textarea')), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
    };
    m.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => { const r = buttons[b.dataset.i]; if (!r.fn || r.fn(m) !== false) close(); }));
    document.addEventListener('keydown', key); document.body.appendChild(m); if (mount) mount(m); m.querySelector('.acts .btn').focus();
  }
  function persist() { if (slot != null && career && !SV.write(slot, career)) toast('저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.'); }

  /* ── 메인 화면 ── */
  function latest() { return SV.all().filter(s => s.career).sort((a, b) => b.career.updatedAt - a.career.updatedAt)[0]; }
  let demo = null;
  function home() {
    SV.all().forEach(s => { if (s.career) HL.claim(s.career); }); const L = latest(); if (!demo) { demo = PL.newDraft(); demo.number = 1; } backView = false; stage.spin = 0;
    show(`<div class="homewho" id="hw"></div><div class="board">
      <h1>ONE PLAYER</h1><p>한 명의 선수, 한 번의 커리어${HL.seen() ? `<b class="coin">은퇴 코인 ${HL.coins().toLocaleString()}</b>` : ''}</p>
      <nav><button id="h1">새 게임<span>${SV.getDraft() ? '만들던 선수가 있습니다' : '고교 신입 선수 만들기'}</span></button>
      <button id="h2" ${L ? '' : 'disabled'}>이어하기<span>${L ? `${esc(L.career.player.name)} · ${esc(L.career.team.name)} ${posOf(L.career.player)}` : '저장된 선수가 없습니다'}</span></button>
      <button id="h3" ${L ? '' : 'disabled'}>선수 기록<span>${L ? '저장된 선수들의 기록' : '첫 선수를 만들면 열립니다'}</span></button>
      <button id="h4">설정<span>그래픽, 조작, 소리, 저장 관리</span></button></nav></div>`, 'home');
    hero(L ? L.career : asCareer(demo), $('#hw')); W.board && W.ok && W.board({ title: 'ONE PLAYER', sub: '한 명의 선수, 한 번의 커리어' });
    on('#h1', () => { draft = SV.getDraft() || PL.newDraft(); if (!OP.POSITIONS[draft.pos] || !draft.look) draft = PL.newDraft(); create(); });
    on('#h2', () => slots('load')); on('#h3', records); on('#h4', settings);
    if (!W.ok) toast('이 브라우저는 3D(WebGL)를 지원하지 않아 경기를 할 수 없습니다.'); else if (!SV.available) toast('이 브라우저에서는 저장이 막혀 있어, 창을 닫으면 진행이 사라집니다.');
  }

  const head = (title, back = '메인으로') => `<header class="top"><button class="btn small" id="bk">${back}</button><h1>${title}</h1></header>`;

  /* ── 저장 슬롯 ── */
  function slots(mode, onPick) {
    const list = SV.all(); hero(null);
    show(`${head(mode === 'load' ? '이어하기' : '저장할 자리 선택', mode === 'load' ? '메인으로' : '돌아가기')}<main class="wrap"><ul class="slots">${list.map(s => {
      const c = s.career;
      if (!c) return `<li class="empty"><div><h2>저장 ${s.slot + 1}</h2><p>${s.state === 'broken' ? '저장 데이터가 손상되어 읽을 수 없습니다. 백업 코드가 있으면 설정에서 복원할 수 있습니다.' : '비어 있음'}</p></div>${mode === 'new' ? `<button class="btn go" data-s="${s.slot}">여기에 저장</button>` : s.state === 'broken' ? `<button class="btn" data-d="${s.slot}">비우기</button>` : ''}</li>`;
      const p = c.player;
      return `<li><div class="mini">${photo(c, true)}</div><div><h2>${esc(p.name)}</h2><p>${esc(teamFull(c))} ${yearText(c)} · ${posOf(p)} · ${ovrText(p)}</p><p class="dim">마지막 저장 ${day(c.updatedAt)}${s.state === 'recovered' ? ' · 백업에서 복구됨' : ''}</p></div><div class="acts"><button class="btn go" data-s="${s.slot}">${mode === 'load' ? '이어하기' : '덮어쓰기'}</button>${mode === 'load' ? `<button class="btn" data-d="${s.slot}">삭제</button>` : ''}</div></li>`;
    }).join('')}</ul></main>`, 'page');
    on('#bk', () => mode === 'load' ? home() : create());
    on('[data-s]', b => {
      const i = +b.dataset.s, c = list[i].career;
      if (mode === 'load') { slot = i; career = c; dash(); return; }
      if (!c) return onPick(i);
      modal('덮어쓸까요?', `<p>${esc(c.player.name)} 선수의 커리어가 사라지고 되돌릴 수 없습니다.</p>`, [{ text: '취소' }, { text: '덮어쓰기', cls: 'danger', fn: () => onPick(i) }]);
    });
    on('[data-d]', b => { const i = +b.dataset.d, c = list[i].career; modal('저장을 지울까요?', `<p>${c ? esc(c.player.name) + ' 선수의 커리어가' : '손상된 저장이'} 사라지고 되돌릴 수 없습니다.</p>`, [{ text: '취소' }, { text: '삭제', cls: 'danger', fn: () => { SV.remove(i); if (slot === i) { slot = null; career = null; } SV.all().some(s => s.state !== 'empty') ? slots('load') : home(); } }]); });
  }

  /* ── 선수 생성 ── */
  const STEPS = ['포지션', '프로필', '외형', '은퇴 코인', '특성', '능력치'];
  const opts = (arr, cur, key) => `<div class="opts" role="group">${arr.map(([v, t, s]) => `<button class="opt" data-k="${key}" data-v="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${t}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>`;
  const swatches = (arr, cur, key, name) => `<div class="sw" role="group" aria-label="${name}">${arr.map((c, i) => `<button data-k="${key}" data-v="${c}" aria-pressed="${c === cur}" aria-label="${name} ${i + 1}" style="background:${c}"></button>`).join('')}</div>`;

  function stepPos(d) {
    const pitch = d.role === 'pitcher', two = !!d.two;
    const map = `<div class="diamond"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 96L3 38Q50 -22 97 38Z" fill="#5c9c45"/><path d="M50 96L18 57Q50 14 82 57Z" fill="#c9713f"/><path d="M50 86L30 61L50 38L70 61Z" fill="#69a84f"/><path d="M50 92L4 37M50 92L96 37" stroke="#fff6ea" stroke-width=".8"/><circle cx="50" cy="63" r="4.5" fill="#d98a58"/><path d="M48.5 90h3v2l-1.5 1.5-1.5-1.5z" fill="#fff"/></svg>${Object.keys(OP.POSITIONS).filter(k => OP.POSITIONS[k].role === 'hitter').map(k => `<button class="dot" data-k="pos" data-v="${k}" aria-pressed="${k === d.pos}" style="left:${OP.POSITIONS[k].x}%;top:${OP.POSITIONS[k].y}%">${posName(k)}</button>`).join('')}</div>`;
    const pens = opts(['SP', 'RP', 'CP'].map(k => [k, posName(k), OP.POSITIONS[k].desc]), d.pos, 'pos');
    return `<h3>어떤 선수가 될까요?</h3>${opts([['hitter', '타자', '직접 치고, 수비와 주루로 기여'], ['pitcher', '투수', '구종과 코스를 정해 직접 투구'], ['two', '투타겸업', '던지고 치는 두 몫. 성장이 더디고 더 지칩니다']], two ? 'two' : d.role, 'role')}
      ${two ? '<h3>겸업 선수의 하루</h3><ul class="way2"><li><b>등판일</b>선발투수로 던지면서 타석에도 섭니다. 둘 다 직접 조작합니다.</li><li><b>그 밖의 날</b>지명타자로 나서거나, 원하면 1루나 외야 수비를 맡습니다.</li><li><b>훈련</b>하루 세 번의 훈련을 타격과 투구에 나눠 씁니다. 한쪽만 키우면 다른 쪽이 뒤처집니다.</li><li><b>갈림길</b>차이가 크게 벌어지면 감독이 하나에 집중하자고 권할 수 있습니다. 결정은 직접 합니다.</li></ul>' : '<h3>주 포지션</h3>'}${two ? '' : pitch ? pens : map + `<p class="note"><b>${posName(d.pos)}</b> ${OP.POSITIONS[d.pos].desc}</p>`}
      ${pitch || two ? `<h3>두 번째 구종</h3><p class="dim">포심 패스트볼은 모두가 던집니다. 함께 익힌 공 하나를 고르세요.</p>${opts(Object.keys(OP.PITCHES).filter(k => k !== 'FF').map(k => [k, OP.PITCHES[k].name, OP.PITCHES[k].desc]), d.second, 'second')}` : ''}`;
  }
  function stepInfo(d) {
    return `<h3><label for="nm">이름</label></h3><div class="row"><input id="nm" maxlength="8" value="${esc(d.name)}" placeholder="8자까지" autocomplete="off"><button class="btn" id="rn">무작위 이름</button></div><p class="err" id="nmerr"></p>
      <h3>나이</h3>${opts([[15, '만 15세', '지금은 조금 부족, 성장할 시간이 많음'], [16, '만 16세', '기준'], [17, '만 17세', '지금 앞서 있음, 성장할 시간이 적음']], d.age, 'age')}
      <h3><label for="ht">키 <output id="hto">${d.height}cm</output></label></h3><input type="range" id="ht" min="163" max="198" value="${d.height}"><p class="dim">${d.two ? '클수록 파워와 구속이, 작을수록 컨택과 제구가 좋아집니다.' : d.role === 'hitter' ? '클수록 파워가, 작을수록 주루와 컨택이 좋아집니다.' : '클수록 구속이, 작을수록 제구가 좋아집니다.'}</p>
      <h3>투타</h3>${opts(OP.HANDS.map(h => [h.id, h.name]), d.hands, 'hands')}<p class="note" id="hn">${(PL.handNote(d) || {}).text || ''}</p>
      <h3><label for="no">등번호</label></h3><div class="row num"><button class="btn" data-n="-1" aria-label="하나 줄이기">−</button><input id="no" inputmode="numeric" maxlength="2" value="${d.number}"><button class="btn" data-n="1" aria-label="하나 늘리기">+</button></div>
      <h3>입학할 학교</h3>${opts(OP.SCHOOLS.map(s => [s.id, `<i style="background:${s.main}"></i>${s.name}`, s.motto]), d.school, 'school')}`;
  }
  function stepLook(d) {
    const l = d.look, L = OP.LOOK;
    return `<h3>피부</h3>${swatches(L.skin, l.skin, 'look.skin', '피부색')}<h3>머리</h3>${opts(L.hair, l.hair, 'look.hair')}${swatches(L.hairColor, l.hairColor, 'look.hairColor', '머리색')}
      <h3>눈매</h3>${opts(L.eyes, l.eyes, 'look.eyes')}<h3>얼굴 장식</h3>${opts(L.extra, l.extra, 'look.extra')}
      <h3>유니폼 무늬</h3>${opts(L.pattern, l.pattern, 'look.pattern')}<h3>주 색상</h3>${swatches(L.color, l.main, 'look.main', '주 색상')}<h3>보조 색상</h3>${swatches(L.color, l.trim, 'look.trim', '보조 색상')}<h3>바탕 색상</h3>${swatches(L.base, l.base, 'look.base', '바탕 색상')}`;
  }
  const facts = (role, s) => role === 'hitter'
    ? [['정타 반경', (E.sweet(s.con) * 100).toFixed(1) + 'cm'], ['최대 타구 속도', Math.round(E.maxEv(s.pow)) + 'km/h'], ['최대 비거리', Math.round(E.carry(E.maxEv(s.pow), 32)) + 'm'], ['공이 보이는 시점', '도착 ' + Math.round((1 - E.readAt(s.eye)) * 100) + '% 전'], ['1루까지', (4.95 - s.run * .0115).toFixed(2) + '초'], ['수비 속도 / 송구', OP.play.speedOf(s.def).toFixed(1) + 'm/s / ' + Math.round(OP.play.handOf(s.arm, true) * 3.6) + 'km/h']]
    : [['최고 구속', Math.round(E.topSpeed(s.vel)) + 'km/h'], ['포심 제구 오차', '±' + Math.round(E.pitchSigma({ ctl: s.ctl, type: 'FF', release: 'good' }) * 100) + 'cm'], ['한 구당 체력 소모', (E.drain(s.sta) * 100).toFixed(1) + '%'], ['변화구 꺾임', Math.round((.35 + s.brk / 100 * .95) / .92 * 100) + '%'], ['위기에서 제구', '±' + Math.round((1.3 - s.clt * .006) * 100) + '%']];
  const factList = (role, s) => `<dl class="facts">${facts(role, s).map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join('')}</dl>`;

  function stepStats(d) {
    const b = PL.build(d), left = PL.points(d) - PL.allocUsed(d);
    const list = role => `<ul class="stats edit">${OP.STATS[role].map(s => `<li><span class="nm">${s.name}<small>${s.desc}</small></span><span class="bar"><i style="width:${b.stats[s.id]}%"></i></span><b>${b.stats[s.id]}</b><span class="pm"><button data-p="${s.id}" data-d="-1" aria-label="${s.name} 줄이기" ${d.alloc[s.id] ? '' : 'disabled'}>−</button><button data-p="${s.id}" data-d="1" aria-label="${s.name} 올리기" ${left > 0 && (d.alloc[s.id] || 0) < OP.CREATE.maxPer ? '' : 'disabled'}>+</button></span></li>`).join('')}</ul>`;
    return `<h3>플레이 성향</h3>${opts(PL.stylesOf(d).map(s => [s.id, s.name, s.desc]), d.style, 'style')}
      <div class="split"><h3>능력치</h3><p class="pts">남은 포인트 <b>${left}</b></p></div>
      ${d.two ? `<h4>타자 능력</h4>${list('hitter')}<h4>투수 능력</h4>${list('pitcher')}` : list(d.role)}
      <p class="dim">어디까지 자랄 수 있는지는 선수마다 다르며, 정확한 값은 끝까지 공개되지 않습니다. 입단 테스트를 마치면 감독의 말로 짐작할 수 있습니다.</p>${TW.roles(d).map(q => factList(q, b.stats)).join('')}
      <div class="talent"><p>다시 뽑으면 능력치와 함께 숨겨진 잠재력도 바뀝니다.</p><button class="btn" id="rr" ${HL.rolls(d) > 0 ? '' : 'disabled'}>능력치 다시 뽑기 (${HL.rolls(d)}회 남음)</button></div>`;
  }

  /* 은퇴한 선수들이 남긴 코인으로 다음 선수를 준비한다 */
  function stepCoin(d) {
    const b = d.boost || {}, have = HL.coins(), left = have - HL.price(b), sub = (id, list) => `<div class="chips">${list.map(([v, t]) => `<button data-bo="${id}" data-bv="${v}" aria-pressed="${b[id] === v}" ${b[id] || left >= OP.LEGACY.find(x => x.id === id).cost(1) ? '' : 'disabled'}>${t}</button>`).join('')}</div>`;
    return `<div class="split"><h3>은퇴 코인</h3><p class="pts">남은 코인 <b>${left}</b></p></div><p>앞서 은퇴한 선수들이 남긴 코인입니다. 이번 선수에게만 적용되고, 입단할 때 빠져나갑니다. 쓰지 않으면 그대로 남습니다.</p>
      <ul class="legacy">${OP.LEGACY.map(x => { const n = N(b[x.id]); if (x.pick) return `<li><div><b>${x.name}</b><small>${x.desc}. ${x.cost(1)}코인</small></div>${sub(x.id, x.pick === 'grow' ? Object.keys(OP.GROWTH).map(k => [k, OP.GROWTH[k].name]) : TW.stats(d).map(s => [s.id, s.name]))}</li>`; const max = n >= x.max, c = x.cost(n + 1); return `<li class="row"><div><b>${x.name}</b><small>${n ? `<em>${x.text(n)}</em>` : x.desc}</small></div><span class="pm"><button data-bo="${x.id}" data-bd="-1" aria-label="${x.name} 줄이기" ${n ? '' : 'disabled'}>−</button><i>${n}/${x.max}</i><button data-bo="${x.id}" data-bd="1" aria-label="${x.name} 올리기" ${max || left < c ? 'disabled' : ''}>+</button></span><span class="cost2">${max ? '최대' : c + '코인'}</span></li>`; }).join('')}</ul>`;
  }

  /* ── 특성 ── */
  const TR = OP.trait; let flip = false;
  const traitCard = (t, extra = '', i = 0, still) => `<li class="trait r-${t.rank}${flip && !still ? ' flip' : ''}" style="animation-delay:${i * .12}s"><small>${OP.RANKS[t.rank].name}</small><b>${t.name}</b><p>${t.desc}</p>${extra}</li>`;
  function stepTrait(d) {
    const n = TR.slots(d), left = TR.left(d), on = TR.drawn(d), A = TR.ids(d), btn = i => `<button class="btn small" data-hd="${i}" aria-pressed="${d.hold === i}">${d.hold === i ? '고정됨' : '고정하기'}</button>`;
    return `<div class="split"><h3>특성</h3><p class="pts">남은 뽑기 <b>${left}</b></p></div><p>선수가 타고난 특성 ${n}개를 무작위로 뽑습니다. 은퇴할 때까지 바뀌지 않습니다.</p>
      <ul class="traits">${on ? A.map((id, i) => traitCard(TR.MAP[id], btn(i), i, d.hold === i)).join('') : Array.from({ length: n }, () => '<li class="trait back"><b>?</b></li>').join('')}</ul>
      <button class="btn go wide" id="dr" ${left > 0 ? '' : 'disabled'}>${on ? left > 0 ? `다시 뽑기 (${left}회 남음)` : '뽑기를 모두 썼습니다' : '특성 뽑기'}</button>
      <p class="dim">${on ? '마음에 드는 특성 하나를 고정하면 나머지만 다시 뽑습니다. 다시 뽑으면 이전 특성은 돌아오지 않습니다. ' : ''}능력치와 잠재력에 붙는 효과는 다음 단계의 능력치에 바로 반영됩니다.</p>
      <p class="odds">${Object.keys(OP.RANKS).map(k => `<span class="r-${k}">${OP.RANKS[k].name} ${OP.RANKS[k].p}%</span>`).join('')}</p>`;
  }
  const traitBox = c => { const A = TR.list(c.player); return A.length ? `<section class="tr"><h3>특성</h3><ul class="traits">${A.map(t => traitCard(t)).join('')}</ul></section>` : ''; };

  function preview() {
    hero(asCareer(draft), $('#pv'), draft.step === 2 && !backView);
    const t = $('#pt'); if (t) t.innerHTML = `<b>${esc(draft.name.trim() || '이름 없는 신입')}</b><span>${PL.schoolOf(draft).name} · ${posOf(draft)} · ${PL.handsOf(draft).name}</span><span>${draft.height}cm · ${ovrText(Object.assign({}, draft, { stats: PL.build(draft).stats }))}</span>`;
  }

  function create(keep) {
    const d = draft, focus = keep && document.activeElement && document.activeElement.dataset, fk = focus && Object.assign({}, focus), pane = keep && $('.body') && $('.body').scrollTop;
    if (d.step === 3 && !HL.seen()) d.step = 4; HL.tidy(d); TR.mend(d); const ahead = i => i === 2 && !HL.seen() ? 4 : i + 1; SV.setDraft(d);
    show(`${head('선수 만들기')}<main class="create"><section class="look"><div id="pv"></div><div class="under"><div id="pt" class="tag"></div><button class="btn small" id="fl">${backView ? '앞모습 보기' : '뒷모습 보기'}</button></div></section>
      <section class="form"><ol class="steps">${STEPS.map((s, i) => i === 3 && !HL.seen() ? '' : `<li><button data-step="${i}" ${i === d.step ? 'aria-current="step"' : ''}>${s}</button></li>`).join('')}</ol>
      <div class="body">${[stepPos, stepInfo, stepLook, stepCoin, stepTrait, stepStats][d.step](d)}</div>
      <div class="foot"><button class="btn" id="pr">${d.step ? '이전' : '처음부터 다시'}</button><button class="btn go" id="nx">${d.step === 4 && !TR.drawn(d) ? '특성 뽑기' : d.step < 5 ? '다음: ' + STEPS[ahead(d.step)] : '야구부 입단하기'}</button></div></section></main>`, 'page fix');
    preview();
    if (keep) { if (pane) $('.body').scrollTop = pane; const f = fk && $$('button').find(b => Object.keys(fk).length && Object.keys(fk).every(k => b.dataset[k] === fk[k])); if (f) f.focus({ preventScroll: true }); }
    const go = i => { if (i > 1 && d.step <= 1 && PL.validateName(d.name)) { d.step = 1; create(); $('#nmerr').textContent = PL.validateName(d.name); $('#nm').focus(); return; } d.step = i; create(); };
    on('#bk', home); on('#fl', () => { backView = !backView; stage.spin = 0; create(true); });
    on('[data-step]', b => go(+b.dataset.step));
    on('#pr', () => { if (d.step) { d.step -= d.step === 4 && !HL.seen() ? 2 : 1; create(); } else modal('처음부터 다시 만들까요?', '<p>지금까지 고른 내용이 사라집니다. 능력치 다시 뽑기 횟수는 돌아오지 않습니다.</p>', [{ text: '취소' }, { text: '다시 만들기', cls: 'danger', fn: () => { const n = PL.newDraft(); n.rerolls = d.rerolls; n.boost = d.boost; n.seed = d.seed; n.draws = d.draws; n.ts = d.ts; n.hold = d.hold; draft = n; create(); } }]); });
    on('#nx', () => d.step === 4 && !TR.drawn(d) ? pull() : d.step < 5 ? go(ahead(d.step)) : enroll());
    on('[data-k]', b => {
      const k = b.dataset.k, v = b.dataset.v;
      if (k.startsWith('look.')) d.look[k.slice(5)] = v;
      else if (k === 'role') { if ((d.two ? 'two' : d.role) === v) return; delete d.two; if (v === 'two') d.two = 1; d.role = v === 'two' ? 'hitter' : v; d.pos = v === 'two' ? 'DH' : v === 'hitter' ? 'SS' : 'SP'; d.style = OP.STYLES[v][0].id; d.alloc = {}; if (v === 'pitcher' && d.number === 7) d.number = 11; else if (v === 'hitter' && d.number === 11) d.number = 7; }
      else if (k === 'school') { d.school = v; const s = PL.schoolOf(d); Object.assign(d.look, { main: s.main, trim: s.trim, base: s.base }); }
      else d[k] = k === 'age' ? +v : v;
      OP.sound.tap(); create(true);
    });
    on('#nm', e => { d.name = e.value; $('#nmerr').textContent = ''; SV.setDraft(d); preview(); }, 'input');
    on('#rn', () => { d.name = PL.randomName(); $('#nm').value = d.name; $('#nmerr').textContent = ''; SV.setDraft(d); preview(); });
    on('#ht', e => { d.height = +e.value; $('#hto').textContent = d.height + 'cm'; SV.setDraft(d); preview(); }, 'input');
    const num = v => { d.number = clamp(v, 0, 99); SV.setDraft(d); preview(); };
    on('#no', e => { const s = e.value.replace(/\D/g, ''); if (s !== e.value) e.value = s; if (s) num(+s); }, 'input'); on('#no', e => { e.value = d.number; }, 'blur');
    on('[data-n]', b => { num(d.number + +b.dataset.n); $('#no').value = d.number; });
    on('[data-p]', b => { const id = b.dataset.p, n = (d.alloc[id] || 0) + +b.dataset.d; if (n < 0 || n > OP.CREATE.maxPer || PL.allocUsed(d) + +b.dataset.d > PL.points(d)) return; d.alloc[id] = n; create(true); });
    on('[data-bo]', b => { if (!HL.set(d, b.dataset.bo, b.dataset.bv != null ? b.dataset.bv : +b.dataset.bd)) { toast('코인이 모자라거나 더 바꿀 수 없습니다.'); return; } while (PL.allocUsed(d) > PL.points(d)) { const k = Object.keys(d.alloc).find(k => d.alloc[k] > 0); d.alloc[k]--; } OP.sound.tap(); create(true); });
    on('#dr', pull); function pull() { if (!TR.draw(d)) return; const best = TR.ids(d).map(id => TR.MAP[id].rank); best.includes('legend') || best.includes('epic') ? OP.sound.good() : OP.sound.tap(); flip = true; create(true); flip = false; }
    on('[data-hd]', b => { TR.hold(d, +b.dataset.hd); OP.sound.tap(); create(true); });
    on('#rr', () => { d.rerolls--; d.seed = PL.newSeed(); create(true); });
  }

  function enroll() {
    const d = draft, err = PL.validateName(d.name);
    if (err) { d.step = 1; create(); $('#nmerr').textContent = err; $('#nm').focus(); return; }
    if (!TR.drawn(d)) { d.step = 4; create(); toast('특성을 먼저 뽑아 주세요.'); return; }
    const left = PL.points(d) - PL.allocUsed(d);
    if (left > 0) { modal('포인트가 남았습니다', `<p>아직 ${left}포인트를 쓰지 않았습니다. 입단한 뒤에는 쓸 수 없습니다.</p>`, [{ text: '더 배분하기' }, { text: '그대로 입단', cls: 'go', fn: () => { place(); } }]); return; }
    place();
  }
  function place() {
    const put = i => { slot = i; HL.tidy(draft); career = PL.createCareer(draft); if (!SV.write(i, career) || !HL.spend(draft)) { toast('저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.'); return; } SV.setDraft(null); draft = null; dash(); toast(`${career.team.name} 야구부에 입단했습니다.`); };
    const e = SV.all().find(s => s.state === 'empty'); e ? put(e.slot) : slots('new', put);
  }

  /* ── 선수 대시보드 ── */
  const statList = p => TW.roles(p).map(q => (p.two ? `<h4>${ROLE[q]} 능력</h4>` : '') + statRows(p, q)).join('');
  const statRows = (p, q) => `<ul class="stats">${OP.STATS[q].map(s => `<li><span class="nm">${s.name}<small>${s.desc}</small></span><span><span class="bar"><i style="width:${p.stats[s.id]}%"></i></span><span class="xp" title="다음 능력치까지"><i style="width:${Math.min(100, (p.xp[s.id] || 0) / Y.need(p.stats[s.id]) * 100)}%"></i></span></span><b>${p.stats[s.id]}</b></li>`).join('')}</ul>`;

  const scoutCard = c => `<section class="scout"><h3>감독의 눈</h3><ul>${PL.scout(c).map(x => `<li><b>${x.name}</b><span>${x.text}</span></li>`).join('')}</ul><p class="dim">${c.date.year > 1 ? '함께한 시간만큼 눈은 정확해졌지만, 여전히 틀릴 수 있습니다.' : '짧게 보고 느낀 성장 가능성입니다. 감독도 틀릴 수 있습니다.'}</p></section>`;

  /* ── 정식 경기 ── */
  const N = v => Number(v) || 0;
  const bodyRow = c => { const k = Y.cond(c), f = Math.round(c.body.fat); return `<dl class="cond"><div><dt>컨디션</dt><dd class="c-${k.id}">${k.name}<small>${k.add ? `경기 능력치 ${k.add > 0 ? '+' : ''}${k.add}` : '경기 능력치 그대로'}</small></dd></div><div><dt>피로도 ${f}</dt><dd><span class="bar fat${f >= 70 ? ' hot' : f >= 45 ? ' warm' : ''}"><i style="width:${f}%"></i></span></dd></div><div><dt>기초 체력 ${c.body.fit}</dt><dd><span class="bar fit"><i style="width:${c.body.fit}%"></i></span></dd></div></dl>`; };
  /* 훈련이나 경기로 얻은 것 */
  function gains(c, R) {
    const p = c.player, S = TW.stats(p), ids = S.filter(s => R.xp[s.id]), slow = S.filter(s => R.slow[s.id] && R.xp[s.id]).map(s => s.name);
    return `<ul class="gain">${ids.map(s => `<li class="${R.up[s.id] ? 'up' : ''}"><span>${s.name}</span><b>${R.up[s.id] ? `${p.stats[s.id] - R.up[s.id]} → ${p.stats[s.id]}` : p.stats[s.id]}</b><small>경험치 +${Math.max(1, Math.round(R.xp[s.id]))}</small></li>`).join('')}${R.fit ? `<li class="up"><span>기초 체력</span><b>${c.body.fit - R.fit} → ${c.body.fit}</b></li>` : ''}${Object.keys(R.pup).map(k => `<li class="up"><span>${OP.PITCHES[k].short} 완성도</span><b>${p.pitches[k] - R.pup[k]} → ${p.pitches[k]}</b></li>`).join('')}</ul>${R.fresh ? `<p class="news">${OP.PITCHES[R.fresh].name}을(를) 익혔습니다. 다음 경기부터 던질 수 있습니다.</p>` : R.learn ? `<p>${OP.PITCHES[R.learn.id].name} 습득 ${Math.floor(R.learn.v * 100)}%</p>` : ''}${R.great.length ? `<p class="news">${[...new Set(R.great)].join(', ')} 대성공${R.great.length > 1 ? ` ${R.great.length}회` : ''}</p>` : ''}${slow.length ? `<p class="dim">${slow.join(', ')}: 요즘 성장이 더딥니다. 한계가 가까운 걸지도 모릅니다.</p>` : ''}`;
  }

  /* ── 훈련 ── */
  let last = null;
  function train() {
    const c = career, p = c.player, T = OP.TRAIN, ids = Object.keys(T).filter(k => TW.fits(p, T[k])); if (c.game || LF.wait(c) || !c.tryout.official || Y.closed(c) || Y.matchDay(c) || (PR.isPro(c) && PR.season1(c))) return dash();
    if (!c.plan || !Array.isArray(c.plan.slots)) c.plan = { slots: [], pick: '' }; const P = c.plan; P.slots = P.slots.filter(k => ids.includes(k)).slice(0, Y.SLOTS); const full = P.slots.length === Y.SLOTS, own = p.pitches ? Object.keys(p.pitches).filter(k => k !== 'FF') : [], fresh = p.pitches ? Object.keys(OP.PITCHES).filter(k => p.pitches[k] == null) : []; if (p.pitches && (!OP.PITCHES[P.pick] || P.pick === 'FF')) P.pick = own[0] || fresh[0];
    const room = p.pitches && Object.keys(p.pitches).length < Y.MAXP, eff = k => { const t = T[k], a = TW.stats(p).filter(s => t.xp[s.id]).sort((x, y) => t.xp[y.id] - t.xp[x.id]).map(s => s.name); if (t.fit) a.unshift('기초 체력'); if (t.prof) a.push(t.prof === 'FF' ? '포심 완성도' : '구종 완성도'); return a.join(' · '); }, y = $('.body') && $('.body').scrollTop;
    show(`${head('훈련', '대시보드로')}<main class="create train"><section class="look"><div id="pv"></div><div class="under"><div class="tag"><b>${esc(p.name)}</b><span>${posOf(p)} · ${ovrText(p)}</span></div></div></section>
      <section class="form"><div class="body"><h3 class="mid">${Y.today(c)}</h3>${bodyRow(c)}${injCard(c)}
      ${last ? `<section class="report"><h3>${last.title}</h3>${gains(c, last.R)}${last.R.forced ? '<p class="dim">너무 지쳐서 훈련 일부를 쉬었습니다.</p>' : ''}${last.R.note ? `<p class="news">${last.R.note}</p>` : ''}<p class="dim">피로도 ${Math.round(last.R.fat0)} → ${Math.round(c.body.fat)}</p></section>` : ''}
      <h3>오늘의 일정</h3><ol class="slotrow">${Array.from({ length: Y.SLOTS }, (_, i) => { const k = P.slots[i]; return `<li>${k ? `<button data-off="${i}" aria-label="${T[k].name} 빼기">${T[k].name}<small>눌러서 빼기</small></button>` : '<span>비어 있음</span>'}</li>`; }).join('')}</ol>
      <div class="opts drills">${ids.map(k => `<button class="opt" data-add="${k}" ${full ? 'disabled' : ''}>${T[k].name}<small>${T[k].desc}</small><em>${eff(k) || '피로 회복'}</em><em class="${T[k].fat > 0 ? 'cost' : 'heal'}">피로 ${T[k].fat > 0 ? '+' + Math.round(T[k].fat * Y.load(c)) : T[k].fat}</em></button>`).join('')}</div>
      ${p.pitches ? `<h3>변화구 훈련에서 다듬을 공</h3>${opts(own.map(k => [k, OP.PITCHES[k].name, `완성도 ${p.pitches[k]}`]).concat(room ? fresh.map(k => [k, OP.PITCHES[k].name, p.learn[k] ? `익히는 중 ${Math.floor(p.learn[k] / Y.LEARN * 100)}%` : '새로 익히기']) : []), P.pick, 'pick')}${room ? '' : '<p class="dim">구종은 다섯 개까지 던질 수 있습니다.</p>'}` : ''}
      <h3>능력치</h3>${statList(p)}</div>
      <div class="foot two2"><div class="acts"><button class="btn" id="wk" ${full ? '' : 'disabled'}>7일 반복</button>${high(c) ? '' : `<button class="btn" id="mo" ${full ? '' : 'disabled'}>30일 반복</button>`}</div><button class="btn go" id="dy" ${full ? '' : 'disabled'}>${full ? '하루 보내기' : `일정을 ${Y.SLOTS - P.slots.length}개 더 고르세요`}</button></div></section></main>`, 'page fix');
    hero(c, $('#pv')); stage.moves = P.slots.length ? [...new Set(P.slots)].map(k => T[k].move) : null; if (y) $('.body').scrollTop = y;
    on('#bk', () => { last = null; dash(); }); on('[data-add]', b => { P.slots.push(b.dataset.add); OP.sound.tap(); persist(); train(); }); on('[data-off]', b => { P.slots.splice(+b.dataset.off, 1); persist(); train(); }); on('[data-k=pick]', b => { P.pick = b.dataset.v; OP.sound.tap(); persist(); train(); });
    const run = n => { const d0 = Y.today(c), R = n > 1 ? Y.repeat(c, P.slots, P.pick, n) : Y.day(c, P.slots, P.pick); last = { R, title: R.days > 1 ? `${R.days}일 동안의 훈련` : `${d0} 훈련` }; if (Object.keys(R.up).length || R.fresh) OP.sound.good(); else OP.sound.tap(); persist(); if (Y.closed(c) || Y.matchDay(c) || LF.wait(c)) { const html = gains(c, R), t = last.title; last = null; dash(); modal(t, `${html}<p class="news">${LF.wait(c) ? '선택할 일이 생겼습니다.' : PR.draftDay(c) ? '신인 드래프트 날이 되었습니다.' : LF.due(c) ? '스토브리그가 열렸습니다.' : Y.closed(c) ? '이번 단계의 일정을 마쳤습니다.' : `오늘은 ${esc(Y.matchDay(c).label)} 날입니다.`}</p>`, [{ text: '확인', cls: 'go' }]); return; } train(); $('.body').scrollTop = 0; };
    on('#dy', () => run(1)); on('#wk', () => run(7)); on('#mo', () => run(30));
  }
  function gameCard(c) {
    const G = c.game; if (G) { const s = X.score(G); return `<section class="next"><h3>${G.cup ? esc(G.cup.label) : '진행 중인 연습 경기'}</h3><p class="mid">${esc(X.halfName(G))} · ${esc(G.sides[1].name)} ${N(s[1])} : ${N(s[0])} ${esc(G.sides[0].name)}</p><div class="acts"><button class="btn go" id="gc">이어서 하기</button>${G.cup ? '' : '<button class="btn" id="gx">포기</button>'}</div></section>`; }
    const ev = LF.view(c); if (ev) return `<section class="next event"><h3>${esc(ev.title)}</h3><p>${esc(ev.text)}</p><div class="ways">${ev.picks.map((p, i) => `<button class="opt" data-ev="${i}">${esc(p.name)}<small>${esc(p.hint)}</small></button>`).join('')}</div></section>`;
    if (!high(c)) return leagueCard(c);
    const nx = H.next(c), td = H.today(c), more = '<button class="btn" id="cu">대회</button><button class="btn" id="tm">팀 명단</button><button class="btn" id="mv">전학</button>' + shopBtn(c), ban = H.banned(c) ? `<p class="news">전학생 출전 제한 중입니다. ${H.md(c.hs.ban).m}월 ${H.md(c.hs.ban).d}일까지 대회 경기에 나설 수 없습니다. 훈련과 연습 경기는 할 수 있습니다.</p>` : H.moveState(c).ok ? '<p class="news">지금은 전학할 수 있는 기간입니다.</p>' : '';
    if (Y.closed(c)) return `<section class="next"><h3>신인 드래프트</h3><p>고교 3년을 마쳤습니다. ${esc(H.interest(c))}. 10개 구단이 11라운드에 걸쳐 110명을 부릅니다.</p><div class="acts"><button class="btn go" id="df">드래프트 보러 가기</button>${more}</div></section>`;
    if (td) return `<section class="next"><h3>${esc(td.label)}</h3><p class="mid">${esc(OP.schoolById(td.opp).name)}전 <small>${Y.today(c)}</small></p>${bodyRow(c)}${ban}${mound(H.plan(c, true))}<div class="acts"><button class="btn go" id="gs">경기 준비</button>${more}</div></section>`;
    return `<section class="next"><h3>${Y.today(c)}</h3>${bodyRow(c)}<p>${nx ? `<b>${esc(nx.label)}</b> ${nx.date.m}월 ${nx.date.d}일 (${nx.date.w}), ${nx.left}일 뒤 ${esc(OP.schoolById(nx.opp).name)}전.` : '이번 학년의 대회가 모두 끝났습니다.'} 하루에 훈련 세 번 또는 연습 경기 한 번을 할 수 있습니다.</p>${ban}<div class="acts"><button class="btn go" id="tr">훈련하기</button><button class="btn" id="gs" ${Y.canGame(c) ? '' : 'disabled'}>${Y.canGame(c) ? '연습 경기' : '피로가 높아 경기 불가'}</button>${more}</div></section>`;
  }
  /* 겸업 선수의 오늘 할 일 */
  const mound = P => career.player.two && P.start ? `<p class="news">${P.pit ? '오늘은 선발 등판일입니다. 던지면서 타석에도 섭니다.' : `오늘은 ${posName(career.player.spot || 'DH')}로 나섭니다.`}</p>` : '';
  /* 대학·독립리그·프로에서의 오늘 */
  function leagueCard(c) {
    const L = c.lg, more = '<button class="btn" id="cu">리그 현황</button><button class="btn" id="tm">팀 명단</button>' + (PR.isPro(c) ? '<button class="btn" id="cr">커리어</button>' : '') + shopBtn(c); if (c.stage === 'retired') { const r = c.retire || {}, fin = '<div class="acts"><button class="btn go" id="fi">커리어 돌아보기</button></div>'; if (r.from === 'pro') return `<section class="next"><h3>선수 생활을 마쳤습니다</h3><p>만 ${N(r.age)}세, ${esc(r.club)}에서 마지막 유니폼을 벗었습니다. 이제 숨겨 두었던 잠재력과 커리어 평가를 볼 수 있습니다.</p>${fin}</section>`; return `<section class="next"><h3>선수 생활을 마쳤습니다</h3><p>${r.why === 'age' ? `만 ${N(r.age)}세까지 프로의 문을 두드렸지만 끝내 이름은 불리지 않았습니다. 그래도 마지막까지 야구를 놓지 않은 선수였습니다.` : '스스로 유니폼을 벗었습니다.'} 기록은 아래와 선수 기록 화면에 그대로 남습니다.</p>${fin}</section>`; }
    if (PR.draftDay(c)) return `<section class="next"><h3>신인 드래프트</h3><p>${esc(H.interest(c))}. 만 ${PR.limit(c)}세까지 지명받지 못하면 선수 생활을 마치게 됩니다. 지금 만 ${c.player.age}세입니다.</p><div class="acts"><button class="btn go" id="df">드래프트 보러 가기</button>${more}</div></section>`;
    if (Y.closed(c)) return `<section class="next"><h3>스토브리그</h3><p>시즌을 돌아보고 다음 시즌의 계약을 정할 때입니다. 계약을 마치면 겨울 훈련을 시작할 수 있습니다.</p><div class="acts"><button class="btn go" id="dk">계약 테이블로</button>${more}</div></section>`;
    if (LF.serving(c) === 'active') return serveCard(c, more); const td = PR.today(c), nx = PR.next(c), on = PR.season1(c), pro = PR.isPro(c), rows = [['d1', '오늘 맡기기'], ['d7', '일주일 맡기기'], ['d30', '한 달 맡기기'], ['d240', '시즌 끝까지']].filter(b => b[0] !== 'd240' || (pro && on)).concat(LF.serving(c) ? [['dsv', '전역까지 맡기기']] : []).map(b => `<button class="btn" id="${b[0]}">${b[1]}</button>`).join(''), rank = on || L.over ? PR.table(c).findIndex(t => t.id === c.team.id) + 1 : 0, where = pro ? PR.lv(c) : '';
    const focus = pro && (on || L.post && L.post.s) ? `<h4>경기 날에 곁들일 훈련</h4><div class="chips">${Object.keys(OP.TRAIN).filter(k => TW.fits(c.player, OP.TRAIN[k])).map(k => `<button data-fo="${k}" aria-pressed="${k === PR.focusOf(c)}">${OP.TRAIN[k].name}</button>`).join('')}</div>` : '';
    const info = on || L.over ? `<p>${esc(c.team.name)} ${L.over ? '정규 시즌 최종' : '현재'} <b>${rank}위</b>${on ? ` · ${N(L.g)}/${PR.KIND[c.stage].games}경기` : ''}</p>` : '';
    if (td) return `<section class="next"><h3>${esc(td.label)}</h3><p class="mid">${esc(sName(td.opp))}전 <small>${Y.today(c)}</small></p>${bodyRow(c)}${injCard(c)}${serveLine(c)}${td.key === 'nt' ? ntLine(c) : info}${rivalLine(c, td)}${td.plays ? mound(PR.plan(c)) : `<p>${c.player.pos === 'SP' && L.role === 2 && !LF.hurt(c) && !(c.life.ban > 0) ? '선발 로테이션상 오늘은 등판일이 아닙니다.' : c.life.ban > 0 ? `징계로 ${c.life.ban}경기 더 나설 수 없습니다.` : LF.hurt(c) ? '부상으로 오늘은 나서지 못합니다.' : c.body.fat >= 70 ? '피로가 심해 오늘은 쉽니다.' : '오늘은 등판 예정이 없습니다.'}</p>`}<div class="acts">${td.plays ? '<button class="btn go" id="gs">직접 뛰기</button>' : ''}${rows}${more}</div>${focus}</section>`;
    if (on && pro) return `<section class="next"><h3>${Y.today(c)}</h3>${bodyRow(c)}${injCard(c)}${serveLine(c)}${info}<p>경기가 없는 날입니다. ${where}에서 다음 경기를 준비합니다.</p><div class="acts">${rows}${more}</div>${focus}</section>`;
    const post = L.post && L.post.s ? `<p><b>${PR.rounds(c)[L.post.round]}</b> ${sName(L.post.s.a)} ${L.post.s.wa} : ${L.post.s.wb} ${sName(L.post.s.b)}</p>` : '', st = H.md(PR.first(c) + (L.over || c.date.month < 3 ? 365 : 0));
    return `<section class="next"><h3>${Y.today(c)}</h3>${bodyRow(c)}${injCard(c)}${serveLine(c)}${info}${LF.ntOn(c) ? ntLine(c) : post}<p>${nx ? `다음 경기는 ${nx.date.m}월 ${nx.date.d}일 (${nx.date.w}) ${esc(sName(nx.opp))}전입니다.` : L.over ? '이번 시즌이 끝났습니다. 다음 시즌까지 몸을 만드세요.' : `시즌은 ${st.m}월 ${st.d}일 무렵 시작합니다.${PR.isPro(c) && c.date.month >= 3 && c.life.fade && c.life.fade.year === c.date.year ? ` 나이의 무게로 능력치가 내려갔습니다: ${esc(c.life.fade.text)}.` : ''}`}</p><div class="acts"><button class="btn go" id="tr">훈련하기</button>${on || post || LF.ntOn(c) || LF.serving(c) ? rows : ''}${LF.canServe(c) ? '<button class="btn" id="ml">병역</button>' : ''}${more}</div>${post ? focus : ''}</section>`;
  }
  const injCard = c => { const I = c.life && c.life.inj; return I ? `<p class="inj"><b>${esc(I.name)}</b> 복귀까지 약 ${N(I.left)}일. 훈련은 재활로 바뀌고 경기에 나서지 않습니다.</p>` : ''; };
  const servePct = c => Math.round((1 - c.life.mil.left / LF.SERVE) * 100);
  const serveLine = c => LF.serving(c) ? `<div class="serve"><p><b>${LF.serving(c) === 'sangmu' ? LF.ARMY.name : '현역'} 복무</b> 전역까지 ${N(c.life.mil.left)}일</p><span class="bar"><i style="width:${servePct(c)}%"></i></span></div>` : '';
  const serveCard = (c, more) => `<section class="next"><h3>${Y.today(c)}</h3>${serveLine(c)}<p>복무하는 동안에는 경기와 훈련을 할 수 없고, 소속 팀의 시즌은 그대로 흘러갑니다. 연봉도 받지 않습니다.</p><div class="acts"><button class="btn go" id="d30">한 달 보내기</button><button class="btn" id="dsv">전역까지 보내기</button>${more}</div></section>`;
  const ntLine = c => { const M = LF.ntOn(c); return `<p><b>${LF.cupName(M)}</b> ${M.log.length ? M.log.map(g => `${sName(g.foe)}전 ${N(g.a)} : ${N(g.b)}`).join(', ') : `첫 상대는 ${sName(M.foes[0])}입니다. 예선에서 2승을 거두면 준결승에 오릅니다.`}</p>`; };
  const rivalLine = (c, td) => { const r = LF.kbo(c) && !LF.serving(c) && td.key !== 'nt' && LF.findRival(c); return r && r.club === td.opp && c.lg.level ? `<p class="rv">라이벌 <b>${esc(r.p.name)}</b>의 팀과 맞붙습니다.</p>` : ''; };
  /* 며칠을 맡긴 뒤의 요약 */
  function handOver(days, long) {
    const c = career, off = LF.serving(c) === 'active', S = PR.run(c, days, long), role = c.player.role, x = [...new Set(S.text)]; persist(); if (Object.keys(S.R.up).length) OP.sound.good(); dash();
    modal(`${S.days}일이 지났습니다`, `${S.line.g || S.alt.g ? `${S.line.g ? `<p class="mid">${S.line.g}경기 ${X.lineText(role, S.line)}</p>` : ''}${S.alt.g ? `<p class="mid">${S.alt.g}경기 ${X.lineText(TW.other(role), S.alt)}</p>` : ''}` : off ? '<p>병영에서 하루하루가 지나갔습니다.</p>' : '<p>출전한 경기가 없습니다.</p>'}${x.length ? `<ul class="newsl">${x.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${gains(c, S.R)}<p class="dim">피로도 ${Math.round(S.R.fat0)} → ${Math.round(c.body.fat)}</p>`, [{ text: '확인', cls: 'go' }]);
  }

  /* ── 드래프트 ── */
  let reel = 0;
  function draftPage() {
    const c = career, D = c.draft && c.draft.year === c.date.year ? c.draft : null; clearInterval(reel); if (!PR.draftDay(c) && !D) return dash();
    if (!D) {
      const us = LF.scoutUS(c), R = PR.reports(c).sort((a, b) => b.est - a.est), five = [R[0], R[2], R[4], R[7], R[9]];
      show(`${head(`${2026 + c.date.year + 1}년 신인 드래프트`, '대시보드로')}<main class="wrap over">${us ? `<section class="sign" style="border-color:${PR.club(us.club).main}"><h3>미국 구단의 제안</h3><p class="mid"><i style="background:${PR.club(us.club).main}">${PR.club(us.club).mark}</i>${PR.club(us.club).full}</p><p class="big">계약금 ${PR.won(us.bonus)}</p><p>드래프트에 나가지 않고 바로 미국으로 건너가 마이너리그부터 시작합니다. 국내로 돌아오려면 두 해를 기다려 드래프트를 거쳐야 하고, 아시안게임 대표로 뽑힐 길도 없어 병역을 스스로 해결해야 합니다.</p><div class="acts"><button class="btn go" id="us">미국으로 간다</button></div></section>` : ''}<section><p class="mid">구단마다 보는 눈이 다릅니다</p><p>스카우트의 말은 참고일 뿐, 실제 지명은 순번과 팀 사정에 따라 달라집니다. 결과는 한 번 정해지면 바뀌지 않습니다.</p><ul class="clubs">${five.map(x => { const t = PR.club(x.id); return `<li><i style="background:${t.main}">${t.mark}</i><div><b>${t.full}</b><small>${t.motto}</small><p>${PR.reportWord(x.est)}${x.need ? ` <em>${posOf(c.player)} 보강을 원함</em>` : ''}</p></div></li>`; }).join('')}</ul></section><div class="foot"><button class="btn" id="bb">돌아가기</button><button class="btn go" id="dg">드래프트 시작</button></div></main>`, 'page');
      hero(null); if (W.ok) W.board({ title: '신인 드래프트', sub: `${c.player.name}, 이름이 불릴까` }); on('#bk', dash); on('#bb', dash); on('#us', () => modal('미국으로 갈까요?', '<p>올해 국내 드래프트에는 나갈 수 없습니다. 되돌릴 수 없는 선택입니다.</p>', [{ text: '취소' }, { text: '계약', cls: 'go', fn: () => { LF.goDirect(c); persist(); setTimeout(() => { dash(); toast(`${teamFull(c)}에 입단했습니다.`); }, 0); } }])); on('#dg', () => { PR.draft(c); persist(); draftPage(); }); return;
    }
    const row = p => { const t = PR.club(p.club); return `<li class="${p.me ? 'my' : ''}"><small>${p.n}</small><i style="background:${t.main}">${t.mark}</i><b>${esc(p.name)}</b><span>${p.me ? posOf(career.player) : posName(p.pos)} · ${esc(p.from)}</span></li>`; }, rounds = Array.from({ length: OP.DRAFT.rounds }, (_, i) => `<section class="rd" data-r="${i}" hidden><h3>${i + 1}라운드</h3><ol class="picks"></ol></section>`).join('');
    show(`${head(`${2026 + D.year + 1}년 신인 드래프트`, '대시보드로')}<main class="wrap over"><div id="verdict"></div><div class="skipbar" id="ff"><button class="btn go" id="sk">결과 바로 보기</button></div><div class="rounds2">${rounds}</div></main>`, 'page'); hero(null);
    let i = 0; const put = () => { const p = D.picks[i++], s = app.querySelector(`[data-r="${p.round - 1}"]`); s.hidden = false; s.querySelector('ol').insertAdjacentHTML('beforeend', row(p)); if (p.me) { OP.sound.homer(); W.cheer(4); } return p; }, end = () => { clearInterval(reel); while (i < D.picks.length) put(); if (!D.seen) { D.seen = 1; persist(); } const f = $('#ff'); if (f) f.remove(); verdict(); };
    if (D.seen) end(); else reel = setInterval(() => { if (!app.querySelector('.rounds2')) return clearInterval(reel); const p = put(), s = app.querySelector(`[data-r="${p.round - 1}"]`); if (i % 10 === 1) s.scrollIntoView({ block: 'nearest' }); if (p.me) { clearInterval(reel); setTimeout(() => { if (app.querySelector('.rounds2')) end(); }, 1600); } else if (i >= D.picks.length) end(); }, 170);
    on('#sk', end); on('#bk', () => { clearInterval(reel); dash(); });
    function verdict() {
      const M = D.mine, v = $('#verdict'), P2 = PR.paths(c), WAY = { univ: ['대학 진학', '4년 동안 훈련하며 2학년부터 다시 드래프트에 도전합니다. 경기는 적지만 훈련할 시간이 많습니다.'], indie: ['독립리그 입단', '경기가 많고 해마다 드래프트에 도전할 수 있습니다.'], stay: [c.stage === 'univ' ? '대학에 남기' : '독립리그에 남기', '한 해 더 준비해서 다시 도전합니다.'], retire: ['은퇴하기', '여기서 선수 생활을 마칩니다.'] };
      if (c.stage === 'retired' || PR.isPro(c)) return dash();
      if (M) { const t = PR.club(M.club); v.innerHTML = `<section class="sign" style="border-color:${t.main}"><p class="mid"><i style="background:${t.main}">${t.mark}</i>${t.full}</p><p class="big">${M.dev ? '육성선수 제안' : `${M.round}라운드 전체 ${M.n}순위`}</p>${M.dev ? '<p>지명은 받지 못했지만, 한 구단이 육성선수로 함께하자고 연락해 왔습니다.</p>' : ''}<dl class="facts"><div><dt>계약금</dt><dd>${PR.won(M.bonus)}</dd></div><div><dt>연봉</dt><dd>${PR.won(M.pay)}</dd></div><div><dt>FA 자격</dt><dd>1군 ${c.stage === 'univ' ? LF.FA - 1 : LF.FA}시즌 뒤</dd></div></dl><div class="acts"><button class="btn go" id="sg">계약하기</button>${M.asked || M.dev ? '' : '<button class="btn" id="hg">계약금 더 요구하기</button>'}${P2.filter(k => k !== 'retire').map(k => `<button class="btn" data-w="${k}">거절하고 ${WAY[k][0]}</button>`).join('')}</div></section>`; }
      else v.innerHTML = `<section class="sign"><p class="big">이름이 불리지 않았습니다</p><p>${P2.length === 1 ? `만 ${c.player.age}세. 드래프트에 도전할 수 있는 마지막 나이가 지났습니다.` : `지금 만 ${c.player.age}세입니다. 만 ${PR.limit(c)}세까지 다시 도전할 수 있습니다.`}</p><div class="ways">${P2.map(k => `<button class="opt" data-w="${k}">${WAY[k][0]}<small>${WAY[k][1]}</small></button>`).join('')}</div></section>`;
      on('#sg', () => { PR.sign(c); persist(); dash(); toast(`${teamFull(c)}에 입단했습니다.`); });
      on('#hg', () => { const ok = PR.haggle(c); persist(); verdict(); toast(ok ? '구단이 요구를 받아들였습니다.' : '구단은 처음 조건을 고수했습니다. 제안은 그대로입니다.'); });
      on('[data-w]', b => { const k = b.dataset.w, go = () => { if (k === 'retire') PR.retire(c, c.player.age >= PR.limit(c) ? 'age' : 'self'); else if (k !== 'stay') PR.begin(c, k); persist(); dash(); }; if (k === 'retire' && P2.length === 1) return go(); modal(k === 'retire' ? '은퇴할까요?' : M ? '제안을 거절할까요?' : `${WAY[k][0]}`, `<p>${k === 'retire' ? '되돌릴 수 없습니다. 기록은 남습니다.' : M ? '이 구단의 제안은 사라집니다. 다음 드래프트에서 다시 지명받는다는 보장은 없습니다.' : WAY[k][1]}</p>`, [{ text: '취소' }, { text: k === 'retire' ? '은퇴' : '결정', cls: k === 'retire' ? 'danger' : 'go', fn: () => { setTimeout(go, 0); } }]); }); window.scrollTo(0, 0);
    }
  }
  const statTable = (role, t0) => { const t = Object.assign({}, X.blank(role), t0), r = X.rates(role, t), a = role === 'hitter' ? [['경기', t.g], ['타율', r.avg], ['안타', t.h], ['홈런', t.hr], ['타점', t.rbi], ['득점', t.r], ['도루', t.sb], ['볼넷', t.bb], ['출루율', r.obp], ['OPS', r.ops]] : [['경기', t.g], ['평균자책점', r.era], ['승', t.w], ['패', t.l], ['세이브', t.s], ['홀드', t.hd], ['이닝', r.ip], ['탈삼진', t.k], ['볼넷', t.bb], ['WHIP', r.whip]]; return `<dl class="nums">${a.map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>`; };
  /* 겸업으로 쌓은 다른 쪽 기록이 있으면 함께 보여 준다 */
  const statBoth = (p, S) => S.alt && N(S.alt.g) ? `<h4>${ROLE[p.role]}</h4>${statTable(p.role, S.total)}<h4>${ROLE[TW.other(p.role)]}</h4>${statTable(TW.other(p.role), S.alt)}` : statTable(p.role, S.total);
  /* 감독 평가와 주전 경쟁 */
  function coachCard(c) {
    const hi = high(c), S = hi ? c.hs : c.lg, J = hi ? H : PR, j = J.judge(c), f = S.form, t = Math.round(c.coach.trust), pct = v => clamp((v - 25) * 2, 4, 100), my = PL.overall(c.player.pos, c.player.stats), his = H.ovr(j.rival), two = c.player.two && TW.ovr(c.player), seat = two && H.seat(S, 1), duel = (a, q) => `<ul class="duel"><li><span>${esc(c.player.name)}</span><span class="bar"><i style="width:${pct(a)}%"></i></span><b>${a}</b></li><li><span>${esc(q.name)} <small>${ageText(q)}</small></span><span class="bar other"><i style="width:${pct(H.ovr(q))}%"></i></span><b>${H.ovr(q)}</b></li></ul>`;
    return `<section class="coach"><div class="split"><h3>감독 평가</h3><p class="role r${S.role}">${LF.serving(c) ? LF.milText(c) + ' · ' : PR.isPro(c) ? PR.lv(c) + ' ' : ''}${H.ROLES[S.role]}</p></div><p class="say2">${esc(J.word(c))}</p>
      ${two ? `<h4>타석 <small>지명타자 ${H.ROLES[seat.b]}</small></h4>${duel(two.bat, j.bat.rival)}<h4>마운드 <small>선발투수 ${H.ROLES[seat.p]}</small></h4>${duel(two.pit, j.pit.rival)}` : duel(my, j.rival)}
      <dl class="facts"><div><dt>감독 신뢰</dt><dd>${t}</dd></div><div><dt>최근 경기력</dt><dd>${f > .45 ? '아주 좋음' : f > .12 ? '좋음' : f > -.15 ? '보통' : f > -.45 ? '주춤' : '부진'}</dd></div><div><dt>${posOf(c.player)} 경쟁</dt><dd>${j.diff >= 0 ? '앞섬' : j.diff > -4 ? '접전' : '뒤처짐'}</dd></div></dl><p class="dim">종합 능력에 최근 경기력과 신뢰를 더해 매주 출전 순위를 정합니다.</p>
      ${c.contract ? `<p><b>계약</b> 연봉 ${PR.won(N(c.contract.pay))}${c.contract.multi ? `, 다년계약 ${N(c.contract.left)}시즌 남음` : ''}${c.contract.opt ? `, ${DL.optText(c.contract)}` : ''}. 에이전트: ${DL.agent(c).name}. ${LF.away(c) ? '' : c.life.service >= c.life.faAt ? '이번 겨울 FA 자격을 얻습니다.' : `FA까지 1군 ${c.life.faAt - c.life.service}시즌.`} 병역: ${LF.milText(c)}. 인기 ${Math.round(c.life.fans)}${S.captain ? ', 팀 주장' : ''}</p>` : `<p><b>프로 스카우트</b> ${H.interest(c)}.</p>`}${S.news.length ? `<ul class="newsl">${S.news.slice(-4).reverse().map(n => `<li><small>${esc(n.at)}</small>${esc(n.text)}</li>`).join('')}</ul>` : ''}</section>`;
  }
  /* 학년별 공식전 기록 */
  function seasonCard(c) {
    const S = c.seasons.filter(Boolean), r0 = c.player.role, any = k => S.some(s => [s, s.minor, s.post].some(x => x && x[k] && N(x[k].g))); if (!any('total') && !any('alt') && !S.some(s => s.cups.length)) return '';
    const table = (role, key) => {
    const add = L => { const t = X.blank(role); L.forEach(x => { if (x) for (const k in t) t[k] += N(x[k]); }); return t; }, of = x => x && x[key] || X.blank(role), row = (n, tm, t0, b) => { const t = Object.assign(X.blank(role), t0), r = X.rates(role, t), a = role === 'hitter' ? [t.g, r.avg, t.h, t.hr, t.rbi, t.sb, r.obp, r.ops] : [t.g, r.era, t.w, t.l, t.s, t.hd, r.ip, t.k, r.whip]; return `<tr class="${b ? 'sum' : ''}"><td class="name">${esc(n)}</td><td>${esc(tm)}</td>${a.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`; }, nameOf = s => s.label || `고교 ${N(s.year)}학년`, rows = [];
    S.forEach(s => { if (PR.PROS.includes(s.kind)) { if (N(of(s).g) || (key === 'total' && (!s.minor || !N(of(s.minor).g)))) rows.push(row(`${nameOf(s)} ${PR.KIND[s.kind].lv[1]}`, s.team, of(s))); if (s.minor && N(of(s.minor).g)) rows.push(row(`${nameOf(s)} ${PR.KIND[s.kind].lv[0]}`, s.team, of(s.minor))); if (s.post && N(of(s.post).g)) rows.push(row(`${nameOf(s)} 포스트시즌`, s.team, of(s.post))); } else if (key === 'total' || N(of(s).g)) rows.push(row(nameOf(s), s.team, of(s))); });
    const pro = S.filter(s => PR.PROS.includes(s.kind)), hs = S.filter(s => !s.kind || s.kind === 'high'); if (!pro.length && hs.length > 1) rows.push(row('고교 통산', '', add(hs.map(of)), 1)); if (pro.length > 1) rows.push(row('프로 통산', '', add(pro.map(of)), 1));
    return `<div class="scroll"><table><thead><tr><th class="name">시즌</th><th>소속</th>${(role === 'hitter' ? ['경기', '타율', '안타', '홈런', '타점', '도루', '출루율', 'OPS'] : ['경기', '평균자책', '승', '패', '세이브', '홀드', '이닝', '탈삼진', 'WHIP']).map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`; }, both = any('alt'), nameOf = s => s.label || `고교 ${N(s.year)}학년`;
    return `<section class="seas"><h3>공식전 기록</h3>${both ? `<h4>${ROLE[r0]}</h4>` : ''}${table(r0, 'total')}${both ? `<h4>${ROLE[TW.other(r0)]}</h4>${table(TW.other(r0), 'alt')}` : ''}${S.some(s => s.cups.length) ? `<ul class="newsl">${S.slice(-3).map(s => s.cups.map(k => `<li><small>${esc(nameOf(s))}</small>${esc(k.name)} <b>${esc(k.result)}</b></li>`).join('')).join('')}</ul>` : ''}${c.awards.length ? `<p><b>수상</b> ${c.awards.map(a => `${esc(a.label || `고교 ${N(a.year)}학년`)} ${esc(a.name)}`).join(', ')}</p>` : ''}</section>`;
  }
  const sName = id => OP.schoolById(id).name;
  /* 리그 순위, 개인 순위, 포스트시즌 */
  function leaguePage() {
    const c = career, L = c.lg, me = c.team.id, T = PR.table(c), pro = PR.isPro(c), f = (k, v) => k === 'avg' || k === 'ops' ? X.f3(v) : k === 'era' ? v.toFixed(2) : v, P2 = L.post, lead = role => { const A = PR.leaders(c, role); return A.length ? `<section><h3>${role === 'hitter' ? '타자' : '투수'} 순위</h3><div class="rounds">${A.map(x => `<div><h4>${x.name}</h4><ol class="rank">${x.list.map((q, i) => `<li class="${q.me ? 'my' : ''}"><small>${i + 1}</small><b>${esc(q.name)}</b><span>${esc(q.team)}</span><strong>${f(x.k, q[x.k])}</strong></li>`).join('')}</ol></div>`).join('')}</div></section>` : ''; };
    show(`${head('리그 현황', '대시보드로')}<main class="wrap over"><section><div class="split"><h3 class="mid">${pro ? `${PR.KIND[c.stage].name} ${PR.lv(c, 1)} 순위` : c.stage === 'univ' ? '대학 리그 순위' : '독립리그 순위'}</h3><p>${N(L.g)}/${PR.KIND[c.stage].games}경기</p></div><div class="scroll"><table><thead><tr><th class="name">순위</th><th>승</th><th>패</th><th>무</th><th>승률</th><th>승차</th></tr></thead><tbody>${T.map((t, i) => `<tr class="${t.id === me ? 'my' : ''}${pro && i === 4 ? ' cut' : ''}"><td class="name">${i + 1}. ${sName(t.id)}</td><td>${t.w}</td><td>${t.l}</td><td>${t.d}</td><td>${t.w + t.l ? X.f3(t.pct) : '-'}</td><td>${i ? ((T[0].w - t.w + t.l - T[0].l) / 2).toFixed(1) : '-'}</td></tr>`).join('')}</tbody></table></div>${pro ? `<p class="dim">5위까지 포스트시즌에 나갑니다.${L.level ? '' : ` 지금은 ${LF.serving(c) ? '복무 중이라' : `${PR.lv(c)}에 있어`} 이 순위에는 내 경기가 들어가지 않습니다.`}</p>` : ''}</section>
      ${P2 ? `<section><h3>포스트시즌</h3><ul class="newsl">${P2.log.map(g => `<li><small>${PR.rounds(c)[g.round]}</small>${sName(g.a)} ${g.wa} : ${g.wb} ${sName(g.b)} <b>${sName(g.win)} ${g.round === 3 ? '우승' : '진출'}</b></li>`).join('')}${P2.s ? `<li><small>${PR.rounds(c)[P2.round]}</small>${sName(P2.s.a)} ${P2.s.wa - (P2.round ? 0 : 1)} : ${P2.s.wb} ${sName(P2.s.b)} 진행 중</li>` : ''}</ul>${P2.round === 0 ? '<p class="dim">4위 팀은 한 번만 이겨도 다음 단계로 올라갑니다.</p>' : ''}</section>` : ''}
      ${lead(c.player.role)}${lead(c.player.role === 'hitter' ? 'pitcher' : 'hitter')}<p class="dim note2">다른 선수들의 시즌 성적은 능력치와 경기 수로 계산한 값입니다.</p></main>`, 'page'); hero(null); on('#bk', dash);
  }
  function cupPage() {
    if (!high(career)) return leaguePage();
    const c = career, me = c.team.id, K = c.hs.cups, ST = { live: '진행 중', done: '종료', skip: '이번 학년은 불참', out: '진출 실패' }, line = g => { const a = g.length > 2; return `<li class="${g.includes(me) && g.indexOf(me) < 2 ? 'my' : ''}"><span class="${a && g[2] > g[3] ? 'w' : ''}">${sName(g[0])}</span><b>${a ? `${g[2]} : ${g[3]}` : 'vs'}</b><span class="${a && g[3] > g[2] ? 'w' : ''}">${sName(g[1])}</span></li>`; };
    const D = ['spring', 'summer', 'fall'].map(k => { const C = K[k], d = H.DEF[k]; if (!C) { const f = d.dates(c.date.year).map(H.md); return `<section><div class="split"><h3 class="mid">${d.name}</h3><p>예정</p></div><p>${f[0].m}월 ${f[0].d}일 시작. ${k === 'summer' ? '봄 주말리그 4위까지 진출하는 16강 토너먼트입니다.' : '8개 학교가 겨루는 토너먼트입니다.'}</p></section>`; }
      const when = i => { const x = H.md(C.dates[i]); return `${x.m}월 ${x.d}일`; };
      return `<section><div class="split"><h3 class="mid">${C.name}</h3><p>${C.result || ST[C.state]}</p></div>${C.state === 'skip' ? '<p>대회가 시작된 뒤라 이번 학년에는 참가하지 않습니다.</p>' : `${C.table ? `<div class="scroll"><table><thead><tr><th class="name">순위</th><th>승</th><th>패</th><th>무</th><th>득점</th><th>실점</th></tr></thead><tbody>${H.table(C).map((t, i) => `<tr class="${t.id === me ? 'my' : ''}"><td class="name">${i + 1}. ${sName(t.id)}</td><td>${t.w}</td><td>${t.l}</td><td>${t.d}</td><td>${t.rs}</td><td>${t.ra}</td></tr>`).join('')}</tbody></table></div><p class="dim">4위까지 여름 전국대회에 나갑니다.</p>` : ''}<div class="rounds">${C.rounds.map((R, i) => `<div><h4>${H.roundName(C, i)} <small>${when(i)}</small></h4><ol class="vs">${R.map(line).join('')}</ol></div>`).join('')}</div>${C.champ ? `<p><b>우승</b> ${sName(C.champ)}</p>` : ''}`}</section>`; });
    show(`${head(`${c.date.year}학년 대회`, '대시보드로')}<main class="wrap over">${D.join('')}</main>`, 'page'); hero(null); on('#bk', dash);
  }
  let look = null;
  function squadPage() {
    const c = career, L = c.lg, pro = PR.isPro(c), ids = PR.KIND[c.stage].teams(), id = look || (pro && !L.level ? 'minor' : c.team.id), my = id === 'minor' || id === c.team.id, T = id === 'minor' ? L.minor : L.teams[id], here = my && (!pro || (id === 'minor') === !L.level), rv = here ? PR.judge(c).rival : null, pn = p => p.pos === 'DH' ? '지명타자' : posName(p.pos), row = (p, t) => `<tr class="${t === 'me' ? 'my' : ''}"><td class="name">${esc(p.name)}${t === 'rv' ? ' <small>경쟁자</small>' : ''}${p.rv ? ' <small class="rvt">라이벌</small>' : ''}</td><td>${N(p.age)}세</td><td>${pn(p)}</td><td>${p.hand === 'S' ? '양타' : p.hand === 'R' ? '우' : '좌'}</td><td><b>${H.ovr(p)}</b></td>${Object.keys(p.stats).map(k => `<td>${N(p.stats[k])}</td>`).join('')}</tr>`;
    const meAs = role => { const st = {}; OP.STATS[role].forEach(s => { st[s.id] = c.player.stats[s.id]; }); return { name: c.player.name, age: c.player.age, pos: c.player.two ? (role === 'hitter' ? 'DH' : 'SP') : c.player.pos, hand: role === 'hitter' ? c.player.bats : c.player.throws, stats: st }; }, tb = (role, A) => `<div class="scroll"><table><thead><tr><th class="name">${role === 'hitter' ? '야수' : '투수'}</th><th>나이</th><th>포지션</th><th>${role === 'hitter' ? '타석' : '투구'}</th><th>종합</th>${OP.STATS[role].map(s => `<th>${s.name}</th>`).join('')}</tr></thead><tbody>${here && TW.roles(c.player).includes(role) ? row(meAs(role), 'me') : ''}${A.map(p => row(p, p === rv ? 'rv' : '')).join('')}</tbody></table></div>`;
    show(`${head('팀 명단', '대시보드로')}<main class="wrap over"><section>${opts((pro ? [['minor', `${LF.serving(c) === 'sangmu' ? LF.ARMY.name : `${c.team.name} ${PR.lv(c, 0)}`}`]] : []).concat(ids.map(t => [t.id, `<i style="background:${t.main}"></i>${t.name}`])), id, 'look')}</section><section>${tb('hitter', T.H)}</section><section>${tb('pitcher', T.P)}</section></main>`, 'page');
    hero(null); on('#bk', () => { look = null; dash(); }); on('[data-k=look]', b => { look = b.dataset.v; squadPage(); });
  }
  function teamPage() {
    if (!high(career)) return squadPage();
    const c = career, id = look || c.team.id, T = H.teamOf(c, id), mineT = id === c.team.id, r = X.rating(id, c), rv = H.rivalOf(c), pn = p => p.pos === 'DH' ? '지명타자' : posName(p.pos), row = (p, t) => `<tr class="${t === 'me' ? 'my' : ''}"><td class="name">${esc(p.name)}${t === 'rv' ? ' <small>경쟁자</small>' : ''}</td><td>${N(p.grade)}학년</td><td>${pn(p)}</td><td>${p.hand === 'S' ? '양타' : (p.hand === 'R' ? '우' : '좌')}</td><td><b>${H.ovr(p)}</b></td>${Object.keys(p.stats).map(k => `<td>${N(p.stats[k])}</td>`).join('')}</tr>`;
    const meAs = role => { const st = {}; OP.STATS[role].forEach(s => { st[s.id] = c.player.stats[s.id]; }); return { name: c.player.name, grade: c.date.year, pos: c.player.two ? (role === 'hitter' ? 'DH' : 'SP') : c.player.pos, hand: role === 'hitter' ? c.player.bats : c.player.throws, stats: st }; }, tb = (role, L) => `<div class="scroll"><table><thead><tr><th class="name">${role === 'hitter' ? '야수' : '투수'}</th><th>학년</th><th>포지션</th><th>${role === 'hitter' ? '타석' : '투구'}</th><th>종합</th>${OP.STATS[role].map(s => `<th>${s.name}</th>`).join('')}</tr></thead><tbody>${mineT && TW.roles(c.player).includes(role) ? row(meAs(role), 'me') : ''}${L.map(p => row(p, mineT && p === rv ? 'rv' : '')).join('')}</tbody></table></div>`;
    show(`${head('팀 명단', '대시보드로')}<main class="wrap over"><section>${opts(OP.SCHOOLS.map(s => [s.id, `<i style="background:${s.main}"></i>${s.name}`]), id, 'look')}<ul class="rate wide">${[['타격', r.bat], ['장타', r.pow], ['투수', r.pit], ['수비', r.def]].map(x => `<li><span>${x[0]}</span><span class="bar"><i style="width:${clamp((x[1] - 25) * 2.4, 5, 100)}%"></i></span><b>${x[1]}</b></li>`).join('')}</ul></section><section>${tb('hitter', T.hitters)}</section><section>${tb('pitcher', T.pitchers)}</section></main>`, 'page');
    hero(null); on('#bk', () => { look = null; dash(); }); on('[data-k=look]', b => { look = b.dataset.v; teamPage(); });
  }
  /* ── 생활 ── 번 돈을 쓰는 곳 */
  const shopBtn = c => PR.isPro(c) || c.life.money > 0 || SH.S(c) ? '<button class="btn" id="sh">생활</button>' : '';
  const TABS = [['gear', '장비'], ['team', '전담팀'], ['asset', '집과 차'], ['invest', '투자'], ['give', '휴식과 나눔']]; let tab = 'gear';
  function shopPage(msg) {
    const c = career, V = c.life, s = SH.S(c) || { y: {}, a: {}, inv: {}, used: {}, off: {}, spent: 0 }, M = V.money, busy = c.stage === 'retired', no = v => busy || M < v ? 'disabled' : '';
    const year = kind => Object.keys(OP.SHOP).filter(k => OP.SHOP[k].kind === kind && SH.suits(c, k)).map(k => { const g = OP.SHOP[k], was = N(s.y[k]), off = s.off && s.off[k]; return `<section><div class="split"><h3>${g.name}</h3>${was ? `<button class="btn small" data-hr="${k}" data-n="0">${off ? '계속 쓰기' : '내년부터 그만두기'}</button>` : ''}</div>${was ? `<p class="on">${g.tiers[was - 1][0]}, ${g.text(g.tiers[was - 1][2])}${off ? '. 내년 3월에 끝납니다' : ''}</p>` : ''}<div class="opts">${g.tiers.map((t, i) => { const n = i + 1, cost = SH.hireCost(c, k, n); return `<button class="opt" data-hr="${k}" data-n="${n}" aria-pressed="${n === was}" ${n <= was ? 'disabled' : no(cost)}>${t[0]}<small>${g.text(t[2])}</small><small>해마다 ${PR.won(t[1])}${was && n > was ? `, 지금은 ${PR.won(cost)}` : ''}</small></button>`; }).join('')}</div></section>`; }).join('');
    const lead = { gear: '장비는 다음 3월까지 쓰고, 돈이 있으면 해마다 저절로 새로 삽니다. 효과는 경기에서만 나타납니다.', team: '1년 계약입니다. 돈이 있으면 3월마다 저절로 이어집니다.', asset: '한 번 사면 계속 남습니다. 더 좋은 것으로 바꾸면 쓰던 것은 절반 값에 팝니다.', invest: '해마다 3월에 결과가 정해집니다. 잃을 수도 있습니다.', give: '기증과 재단은 은퇴 코인으로 돌아옵니다.' }[tab];
    const body = tab === 'gear' || tab === 'team' ? year(tab)
      : tab === 'asset' ? `${Object.keys(OP.ASSET).map(k => { const g = OP.ASSET[k], was = N(s.a[k]); return `<section><h3>${g.name}</h3><div class="opts">${g.tiers.map((t, i) => { const n = i + 1, cost = SH.buyCost(c, k, n); return `<button class="opt" data-by="${k}" data-n="${n}" aria-pressed="${n === was}" ${n <= was ? 'disabled' : no(cost)}>${t[0]}<small>${t[2]}</small><small>${n === was ? '가지고 있음' : n < was ? '이미 더 좋은 것이 있음' : PR.won(cost)}</small></button>`; }).join('')}</div></section>`; }).join('')}`
      : tab === 'invest' ? `${s.last ? `<section><h3>지난 정산</h3><p class="on">${s.last.map(esc).join(' / ')}</p></section>` : ''}${Object.keys(OP.INVEST).map(k => { const g = OP.INVEST[k], v = Math.round(N(s.inv[k])); return `<section><div class="split"><h3>${g.name}</h3><p class="pts"><b>${v ? PR.won(v) : '없음'}</b></p></div><p>${g.desc}.</p><div class="acts">${[1000, 10000, 100000].map(a => `<button class="btn small" data-pt="${k}" data-a="${a}" ${no(a)}>${PR.won(a)} 넣기</button>`).join('')}<button class="btn small" data-pt="${k}" data-a="${Math.floor(M / 2)}" ${no(Math.max(200, 1))}>절반 넣기</button>${v ? `<button class="btn small go" data-tk="${k}">모두 찾기</button>` : ''}</div></section>`; }).join('')}`
      : `<section><div class="opts">${Object.keys(OP.ONCE).map(k => { const o = OP.ONCE[k], why = busy ? '은퇴한 뒤에는 쓸 수 없습니다' : SH.blocked(c, k); return `<button class="opt" data-us="${k}" ${why ? 'disabled' : ''}>${o.name}<small>${o.desc}</small><small>${PR.won(o.price)}${why ? `. ${why}` : ''}</small></button>`; }).join('')}</div></section>`;
    show(`${head('생활', '대시보드로')}<main class="wrap over life"><section class="purse"><dl class="facts"><div><dt>가진 돈</dt><dd>${PR.won(Math.max(0, Math.round(M)))}</dd></div><div><dt>전 재산</dt><dd>${PR.won(Math.max(0, Math.round(SH.wealth(c))))}</dd></div><div><dt>지금까지 쓴 돈</dt><dd>${PR.won(Math.round(s.spent))}</dd></div></dl><div class="chips tabs2">${TABS.map(t => `<button data-tb="${t[0]}" aria-pressed="${t[0] === tab}">${t[1]}</button>`).join('')}</div><p class="lead">${lead}</p></section>${body}</main>`, 'page');
    hero(null); if (msg) toast(msg); on('#bk', dash); const again = m => { const y = window.scrollY; persist(); OP.sound.tap(); shopPage(m); window.scrollTo(0, y); }, sure = (v, title, text, fn) => v >= 10000 && v >= M * .3 ? modal(title, `<p>${text}</p><p>가진 돈 ${PR.won(Math.round(M))} 가운데 ${PR.won(v)}을 씁니다.</p>`, [{ text: '취소' }, { text: '결정', cls: 'go', fn: () => setTimeout(fn, 0) }]) : fn();
    on('[data-tb]', b => { tab = b.dataset.tb; OP.sound.tap(); shopPage(); });
    on('[data-hr]', b => { const k = b.dataset.hr, n = +b.dataset.n, t = OP.SHOP[k].tiers[n - 1]; if (!n) { SH.hire(c, k, 0); again(); return; } const v = SH.hireCost(c, k, n); sure(v, t[0], `${OP.SHOP[k].text(t[2])}. 해마다 ${PR.won(t[1])}이 듭니다.`, () => { if (SH.hire(c, k, n)) again(`${t[0]}: ${OP.SHOP[k].text(t[2])}`); }); });
    on('[data-by]', b => { const k = b.dataset.by, n = +b.dataset.n, t = OP.ASSET[k].tiers[n - 1], v = SH.buyCost(c, k, n); sure(v, t[0], t[2], () => { if (SH.buy(c, k, n)) again(`${LF.josa(t[0], '을', '를')} 마련했습니다. ${t[2]}`); }); });
    on('[data-pt]', b => { if (SH.put(c, b.dataset.pt, +b.dataset.a)) again(); }); on('[data-tk]', b => { const v = SH.take(c, b.dataset.tk); if (v) again(`${PR.won(v)}을 찾았습니다.`); });
    on('[data-us]', b => { const k = b.dataset.us, o = OP.ONCE[k]; sure(o.price, o.name, o.desc, () => { const t = SH.use(c, k); if (!t) return; again(); modal(o.name, `<p>${esc(t)}</p>`, [{ text: '확인', cls: 'go' }]); }); });
  }

  /* ── 전학 ── */
  function movePage() {
    const c = career, st = H.moveState(c), O = H.offers(c), n = (c.hs.moves || []).length, until = st.ok && H.md(H.banUntil(c, st.when)), bar = (n, v) => `<li><span>${n}</span><span class="bar"><i style="width:${clamp((v - 25) * 2.6, 6, 100)}%"></i></span><b>${v}</b></li>`;
    show(`${head('전학', '대시보드로')}<main class="wrap over"><section><p>${st.ok ? `지금 전학할 수 있습니다. 옮기면 새 감독의 신뢰부터 다시 쌓아야 하고, <b>${until.m}월 ${until.d}일까지 공식 경기에 나설 수 없습니다.</b>` : st.why}</p><p class="dim">전학은 여름 전국대회가 끝난 8월과 겨울(12~2월)에, 고교 3년 동안 두 번까지 할 수 있습니다. 지금까지 ${n}번 옮겼습니다. 활약이 알려지면 출전 제한이 없는 특기생 제안이 먼저 올 때도 있습니다.</p></section>
      <div class="trade">${O.map(o => { const s = OP.schoolById(o.id), r = X.rating(o.id, c); return `<article><h4><i style="background:${s.main}"></i>${s.name}</h4><p class="dim">${s.motto}</p><ul class="rate">${bar('타격', r.bat)}${bar('장타', r.pow)}${bar('투수', r.pit)}${bar('수비', r.def)}</ul><p>같은 자리 <b>${esc(o.rival.name)}</b> ${N(o.rival.grade)}학년, 종합 ${H.ovr(o.rival)}</p><p>${o.ok ? `예상 자리 <b>${H.ROLES[o.role]}</b>` : '아직은 받아 주기 어렵다고 합니다'}</p>${st.ok ? `<button class="btn ${o.ok ? 'go' : ''}" data-mv="${o.id}" ${o.ok ? '' : 'disabled'}>${o.ok ? '전학 신청' : '신청할 수 없음'}</button>` : ''}</article>`; }).join('')}</div></main>`, 'page');
    hero(null); on('#bk', dash); on('[data-mv]', b => { const s = OP.schoolById(b.dataset.mv); modal(`${s.name}로 전학할까요?`, `<p>${esc(c.team.name)}를 떠납니다. 감독의 신뢰와 자리는 처음부터 다시 정해지고, ${until.m}월 ${until.d}일까지 공식 경기에 나설 수 없습니다. 개인 기록과 능력치는 그대로입니다.</p>`, [{ text: '취소' }, { text: '전학하기', cls: 'go', fn: () => { if (!H.transfer(c, s.id)) return; persist(); OP.sound.good(); setTimeout(() => { dash(); toast(`${c.team.name}의 새 유니폼을 입었습니다.`); }, 0); } }]); });
  }
  function practiceCard(c) {
    const P = c.practice, role = c.player.role; if (!P) return '';
    return `<section class="prac"><div class="split"><h3>연습 경기 기록</h3><p>${P.w}승 ${P.l}패${P.d ? ` ${P.d}무` : ''}</p></div>${statBoth(c.player, P)}<ul class="past">${P.games.slice(-5).reverse().map(g => `<li><b class="${N(g.score[0]) > N(g.score[1]) ? 'hi' : 'lo'}">${N(g.score[0])} : ${N(g.score[1])}</b><span>${g.day ? esc(String(g.day).replace(/^\d학년 /, '').replace(/ \(.*/, '')) + ' ' : ''}${esc(g.opp)}전${g.end ? ` · ${esc(g.end)}` : ''}</span><span>${g.line || g.pl ? esc([g.line && X.lineText(role, g.line), g.pl && X.lineText('pitcher', g.pl)].filter(Boolean).join(' / ')) + (g.dec ? ` · ${esc(g.dec)}` : '') : '출전 없음'}</span></li>`).join('')}</ul></section>`;
  }
  let foe = null;
  function pregame() {
    const c = career; const td = Y.matchDay(c), hi = high(c); if (!hi && (!td || !td.plays)) return dash(); if (!td && !Y.canGame(c)) { dash(); toast(Y.closed(c) ? '고교 일정이 모두 끝났습니다.' : '피로가 높아 오늘은 경기에 나설 수 없습니다.'); return; } const list = OP.SCHOOLS.filter(s => s.id !== c.team.id); if (!list.some(s => s.id === foe)) foe = list[0].id; const op = td ? td.opp : foe, cup = td ? { label: td.label, key: td.key } : null, G = X.create(c, op, cup), A = G.sides[0], M = G.sides[1], sp = A.pitchers[0], me = X.mine(G), i = M.lineup.indexOf(me), bar = (n, v) => `<li><span>${n}</span><span class="bar"><i style="width:${clamp((v - 25) * 2.6, 6, 100)}%"></i></span><b>${v}</b></li>`;
    const P = G.plan, rl = hi ? c.hs.role : c.lg.role, sub = P.why || (P.inn > 9 ? '' : rl ? `${H.ROLES[rl]}입니다. ${P.inn}회부터 ${P.margin ? `점수 차가 ${P.margin}점 이상 벌어지면 ` : ''}교체로 나갑니다.` : `벤치에서 시작합니다. ${P.inn}회 이후 ${P.margin ? `${P.margin}점 차 이상이면 ` : ''}교체로 기회를 얻습니다.`);
    const when = !P.start ? sub : { SP: '선발로 1회부터 던집니다. 지치거나 많이 맞으면 교체됩니다.', RP: '선발에 이어 7회부터 던집니다.', CP: '9회에 등판합니다. 점수 차가 크면 8회에 나갈 수도 있습니다.' }[c.player.pos];
    show(`${head('경기 준비', '대시보드로')}<main class="wrap pre">${td ? `<section><p class="mid">${esc(td.label)}</p><p>${sName(op)}전 · ${Y.today(c)}</p><ul class="rate wide">${(r => bar('타격', r.bat) + bar('장타', r.pow) + bar('투수', r.pit) + bar('수비', r.def))(X.rating(op, c))}</ul></section>` : `<section><h3>상대 학교</h3><div class="foes">${list.map(s => { const r = X.rating(s.id, c); return `<button class="opt" data-foe="${s.id}" aria-pressed="${s.id === foe}"><b><i style="background:${s.main}"></i>${s.name}</b><small>${s.motto}</small><ul class="rate">${bar('타격', r.bat)}${bar('장타', r.pow)}${bar('투수', r.pit)}${bar('수비', r.def)}</ul></button>`; }).join('')}</div></section>`}
      <section class="two"><div><h3>우리 타순</h3><ol class="order">${M.lineup.map((p, k) => `<li class="${p.me ? 'my' : ''}"><i>${k + 1}</i><b>${esc(p.name)}</b><span>${p.pos === 'DH' ? '지명타자' : posName(p.pos)}</span></li>`).join('')}</ol></div><div><h3>상대 선발</h3><p class="mid">${sp.name} <small>${ageText(sp)} · ${sp.hand === 'R' ? '우완' : '좌완'}</small></p><p>최고 ${Math.round(E.topSpeed(sp.stats.vel))}km/h, ${Object.keys(sp.pitches).map(k => OP.PITCHES[k].short).join('·')}</p><h3>내 역할</h3><p>${P.pit ? `${i + 1}번 타자 겸 선발투수입니다. 1회부터 던지고, 마운드에서 내려온 뒤에도 타석에는 계속 섭니다. 투구와 타격을 모두 직접 조작합니다.` : c.player.two && P.start ? `${i + 1}번 타자 ${posName(me.pos)}로 선발 출전합니다. ${td ? '오늘은 던지지 않습니다.' : '피로가 쌓여 오늘은 던지지 않습니다.'}` : c.player.role === 'hitter' && P.start ? `${i + 1}번 타자 ${posOf(c.player)}로 선발 출전합니다. 내 쪽으로 온 타구는 직접 잡고 던집니다. 수비, 송구, 주루 능력이 움직임에 반영됩니다.` : when}</p><h3>규칙</h3><p>${G.pro ? (td.key !== 'lg' ? '승부가 날 때까지 연장전을 합니다.' : '연장은 11회까지이고, 그때도 동점이면 무승부입니다.') : '9회까지 동점이면 무사 1·2루 승부치기를 합니다. 5회 10점, 7회 7점 차부터는 콜드게임입니다.'}</p></div></section>
      ${c.player.two && P.start && !P.pit ? `<section><h3>오늘의 자리</h3>${opts([['DH', '지명타자', '수비를 쉬어 덜 지침'], ['1B', '1루수', '송구를 많이 받는 자리'], ['LF', '좌익수', '수비 부담이 적은 외야'], ['RF', '우익수', '강한 어깨가 빛나는 자리']], c.player.spot || 'DH', 'spot')}<p class="dim">수비에 나서면 직접 수비를 하고 수비 경험도 쌓지만 더 지칩니다.</p></section>` : ''}
      <div class="foot"><div class="acts"><button class="btn" id="bb">돌아가기</button><button class="btn" id="sm">결과만 보기</button></div><button class="btn go" id="st">경기 시작</button></div></main>`, 'page');
    hero(null); on('#bk', dash); on('#bb', dash); on('[data-k=spot]', b => { const y = window.scrollY; c.player.spot = b.dataset.v; persist(); OP.sound.tap(); pregame(); window.scrollTo(0, y); }); on('[data-foe]', b => { const y = window.scrollY; foe = b.dataset.foe; OP.sound.tap(); pregame(); window.scrollTo(0, y); const f = $(`[data-foe="${foe}"]`); if (f) f.focus({ preventScroll: true }); }); on('#st', () => { c.game = X.create(c, op, cup); persist(); playGame(); });
    on('#sm', () => modal('경기를 맡길까요?', '<p>내 차례까지 모두 자동으로 진행하고 결과를 바로 봅니다. 직접 뛸 때보다 경험을 적게 얻습니다.</p>', [{ text: '취소' }, { text: '맡기기', cls: 'go', fn: () => { const g = X.create(c, op, cup); let n = 0; while (!g.over && n++ < 900) X.step(g); g.auto = 1; g.mine = 0; closeGame(g); } }]));
  }
  function clearStage() { document.querySelectorAll('.toast').forEach(e => e.remove()); if (stage.actor) { stage.actor.dispose(); stage.actor = null; stage.key = ''; } app.className = 'game'; window.scrollTo(0, 0); OP.sound.unlock(); }
  function playGame() {
    const c = career; if (!W.ok) { toast('이 브라우저는 3D(WebGL)를 지원하지 않아 경기를 할 수 없습니다.'); return; } if (!c.game) return dash(); if (c.game.over) return closeGame(c.game);
    clearStage(); game = OP.match.start(app, c, r => { game = null; if (!r) { dash(); toast('경기를 저장했습니다. 대시보드에서 이어서 할 수 있습니다.'); return; } closeGame(r.G); }, c.game, () => persist());
  }
  function closeGame(G) { const c = career; let news; if (!high(c)) { c.game = null; const o = PR.close(c, G); persist(); return gameResult(G, o.R, o.news); } if (G.cup) news = H.result(c, G); else { X.record(c, G); news = H.practice(c, G); } c.game = null; const R = Y.game(c, G); if (!G.cup && c.practice.games.length === 1 && c.practice.w + c.practice.l + c.practice.d === 1) c.log.push({ at: Y.label(c), text: `첫 연습 경기 ${G.sides[0].name}전 ${X.score(G)[1]} : ${X.score(G)[0]}` }); persist(); gameResult(G, R, news); }
  function gameResult(G, R, news) {
    const c = career, s = X.score(G), win = s[1] - s[0], m = X.mine(G), played = X.played(G), n = Math.max(9, G.sides[0].runs.length), cell = (S, i) => S.runs[i] == null ? (S === G.sides[1] && i === G.inn - 1 ? 'X' : '') : S.runs[i];
    const bats = S => `<div class="scroll"><table><thead><tr><th class="name">${S.name}</th><th>타수</th><th>안타</th><th>타점</th><th>득점</th><th>볼넷</th><th>삼진</th></tr></thead><tbody>${S.lineup.concat(S.gone).map(p => `<tr class="${p.me ? 'my' : ''}"><td class="name">${esc(p.name)} <small>${p.pos === 'DH' ? '지명' : posName(p.pos)}${S.gone.includes(p) ? ' 교체됨' : ''}</small></td><td>${p.line.ab}</td><td>${p.line.h}</td><td>${p.line.rbi}</td><td>${p.line.r}</td><td>${p.line.bb}</td><td>${p.line.k}</td></tr>`).join('')}</tbody></table></div>`;
    const pits = S => `<div class="scroll"><table><thead><tr><th class="name">투수</th><th>이닝</th><th>투구</th><th>피안타</th><th>실점</th><th>자책</th><th>볼넷</th><th>삼진</th></tr></thead><tbody>${S.pitchers.filter(p => p.used).map(p => `<tr class="${p.me ? 'my' : ''}"><td class="name">${esc(p.name)}${p.dec ? ` <small>${p.dec}</small>` : ''}</td><td>${X.ip(p.line.o)}</td><td>${p.line.n}</td><td>${p.line.h}</td><td>${p.line.r}</td><td>${p.line.er}</td><td>${p.line.bb}</td><td>${p.line.k}</td></tr>`).join('')}</tbody></table></div>`;
    if (win > 0) OP.sound.good();
    show(`${head('경기 결과', '대시보드로')}<main class="wrap over"><section class="final ${win > 0 ? 'win' : ''}"><p class="big">${win > 0 ? '승리' : win < 0 ? '패배' : '무승부'}</p><p class="mid">${esc(G.sides[1].name)} ${s[1]} : ${s[0]} ${G.sides[0].name}${G.end ? ` <small>${G.end}</small>` : ''}</p>${G.cup ? `<p>${esc(G.cup.label)}</p>` : ''}${news && news.text.length ? `<p class="news">${news.text.map(esc).join('. ')}.</p>` : ''}
      <div class="scroll"><table class="ls"><thead><tr><th class="name"></th>${Array.from({ length: n }, (_, i) => `<th>${i + 1}</th>`).join('')}<th>R</th><th>H</th><th>E</th></tr></thead><tbody>${G.sides.map(S => `<tr><td class="name">${esc(S.name)}</td>${Array.from({ length: n }, (_, i) => `<td>${cell(S, i)}</td>`).join('')}<td><b>${X.total(S)}</b></td><td>${S.h}</td><td>${S.e}</td></tr>`).join('')}</tbody></table></div></section>
      <section><h3>오늘의 ${esc(c.player.name)}</h3><p class="mid">${played ? X.gameText(G) + (d => d ? ` · ${d}` : '')((X.myPit(G) || m).dec) : '출전 기회가 없었습니다'}</p>${G.fd && G.fd.n ? `<p>직접 한 수비 ${G.fd.n}번 중 ${G.fd.ok}번 아웃${G.fd.e ? `, 실책 ${G.fd.e}` : ''}</p>` : ''}${news && news.total ? statBoth({ role: G.role }, { total: news.total, alt: news.alt || (G.cup ? (c.seasons[c.date.year - 1] || {}).alt : (c.practice || {}).alt) }) : ''}</section>
      ${Object.keys(R.xp).length ? `<section><h3>경기에서 얻은 경험</h3>${R.why.length ? `<p>${R.why.join(', ')}</p>` : ''}${gains(c, R)}<p class="dim">${played ? `직접 조작한 비율 ${Math.round(R.direct * 100)}%. 직접 뛸수록 더 많이 배웁니다. ` : ''}피로도 ${Math.round(R.fat0)} → ${Math.round(c.body.fat)} (하룻밤 회복 후)</p></section>` : ''}
      <section><h3>득점 장면</h3><ol class="plays">${G.log.filter(e => e.runs).map(e => `<li class="${e.my ? 'my' : ''}"><small>${e.inn}</small><span><b>${esc(e.who)}</b> ${e.text}</span><strong>${e.score[1]} : ${e.score[0]}</strong></li>`).join('') || '<li><span>득점이 없었습니다</span></li>'}</ol></section>
      <section>${bats(G.sides[1])}${pits(G.sides[1])}</section><section>${bats(G.sides[0])}${pits(G.sides[0])}</section>
      <div class="foot"><button class="btn" id="ag">${high(career) ? '대회 현황' : '리그 현황'}</button><button class="btn go" id="ok">대시보드로</button></div></main>`, 'page');
    hero(null); on('#bk', dash); on('#ok', dash); on('#ag', cupPage);
  }

  function dash() {
    HL.claim(career);
    const c = career, p = c.player, t = c.tryout, o = t.official;
const testCard = `<section class="${o ? 'ab' : 'next'}"><h3>${o ? '입단 테스트 완료' : '다음 일정: 입단 테스트'}</h3>${o
        ? `<p class="big">${o.grade}<span>${o.score}점</span></p><p>감독의 첫인상 점수로 저장되었습니다. 상황 연습은 날짜와 관계없이 몇 번이든 할 수 있고, 경험치나 첫 평가에는 영향이 없습니다.${t.best ? ` 연습 최고 ${t.best.score}점, ${t.plays}회.` : ''}</p><button class="btn" id="go">상황 연습</button>`
        : `<p>${p.two ? '먼저 세 번의 타석에 서고, 이어서 9회초 한 점 차 리드에서 아웃카운트 세 개를 잡습니다. 두 점수의 평균을 냅니다.' : p.role === 'hitter' ? '세 번의 타석에 섭니다. 주자와 점수 상황이 매번 다릅니다.' : '9회초 한 점 차 리드에서 등판해 아웃카운트 세 개를 잡습니다.'} 이 결과가 감독의 첫 평가가 되며, 기회는 한 번입니다.</p><button class="btn go" id="go">테스트 시작</button>`}</section>`;
        show(`${head('선수 대시보드')}<main class="dash">
      <section class="who"><div class="pic" id="pv"></div><button class="btn small" id="fl">${backView ? '앞모습' : '뒷모습'}</button><div class="plate"><h2>${esc(p.name)} <span>No.${p.number}</span></h2><p>${esc(teamFull(c))} ${yearText(c)} · ${posOf(p)}</p>
      <dl class="facts"><div><dt>나이</dt><dd>만 ${p.age}세</dd></div><div><dt>키</dt><dd>${p.height}cm</dd></div><div><dt>투타</dt><dd>${PL.handsOf(p).name}</dd></div></dl></div></section>
      <div class="side">${o ? gameCard(c) : ''}${o ? '' : testCard}
      ${o && c.stage !== 'retired' ? coachCard(c) : ''}${seasonCard(c)}${high(c) ? practiceCard(c) : ''}${o && c.stage !== 'retired' ? scoutCard(c) : ''}${traitBox(c)}<section class="ab"><div class="split"><h3>능력치</h3><p class="pts">${p.two ? (o => `타자 <b>${o.bat}</b> 투수 <b>${o.pit}</b>`)(TW.ovr(p)) : `종합 <b>${PL.overall(p.pos, p.stats)}</b>`}</p></div>${statList(p)}${TW.roles(p).map(q => factList(q, p.stats)).join('')}
      ${p.pitches ? `<h3>구종</h3><ul class="stats">${Object.keys(p.pitches).map(k => `<li><span class="nm">${OP.PITCHES[k].name}<small>${OP.PITCHES[k].desc}</small></span><span class="bar"><i style="width:${p.pitches[k]}%"></i></span><b>${p.pitches[k]}</b></li>`).join('')}</ul>` : ''}</section>
      ${o ? testCard : ''}<section class="log"><h3>커리어 기록</h3><ol>${c.log.slice().reverse().map(l => `<li><b>${esc(l.at)}</b> ${esc(l.text)}</li>`).join('')}</ol></section></div></main>`, 'page fix');
    hero(c, $('#pv')); if (W.ok) W.board({ title: c.team.name, sub: `${p.name} No.${p.number}` });
    on('#bk', home); on('#fl', b => { backView = !backView; stage.spin = 0; b.textContent = backView ? '앞모습' : '뒷모습'; });
    on('#go', () => play()); on('#gs', pregame); on('#gc', () => playGame()); on('#gx', () => modal('경기를 포기할까요?', '<p>이 경기는 기록에 남지 않고, 경험도 얻지 못한 채 하루가 지나갑니다.</p>', [{ text: '취소' }, { text: '포기', cls: 'danger', fn: () => { c.game = null; Y.forfeit(c); persist(); dash(); } }])); on('#tr', () => { last = null; train(); }); on('#cu', cupPage); on('#mv', movePage); on('#df', draftPage); on('#d1', () => handOver(1)); on('#d7', () => handOver(7)); on('#d30', () => handOver(30)); on('#d240', () => handOver(240)); on('#dsv', () => handOver(700, true)); on('#ml', milPage); on('#dk', deskPage); on('#cr', careerPage); on('#sh', () => shopPage()); on('#fi', finalPage); on('[data-ev]', b => { const v = LF.view(c), t = LF.choose(c, +b.dataset.ev); persist(); OP.sound.tap(); dash(); if (v) modal(v.title, `<p>${esc(t)}</p>`, [{ text: '확인', cls: 'go' }]); }); on('[data-fo]', b => { c.lg.focus = b.dataset.fo; $$('[data-fo]').forEach(e => e.setAttribute('aria-pressed', e === b)); OP.sound.tap(); persist(); }); on('#tm', () => { look = null; teamPage(); });
  }

  function play(role, first) {
    const c = career, official = !c.tryout.official; if (!W.ok) { toast('이 브라우저는 3D(WebGL)를 지원하지 않아 경기를 할 수 없습니다.'); return; }
    const two = !!c.player.two; if (two && !official && role !== 'hitter' && role !== 'pitcher') { modal('무엇을 연습할까요?', '<p>타석 세 번 또는 1이닝 등판을 골라 주세요.</p>', [{ text: '타격', cls: 'go', fn: () => { setTimeout(() => play('hitter'), 0); } }, { text: '투구', cls: 'go', fn: () => { setTimeout(() => play('pitcher'), 0); } }, { text: '취소' }]); return; }
    if (stage.actor) { stage.actor.dispose(); stage.actor = null; stage.key = ''; }
    document.querySelectorAll('.toast').forEach(e => e.remove());
    app.className = 'game'; window.scrollTo(0, 0); OP.sound.unlock(); const as = two ? official ? first ? 'pitcher' : 'hitter' : role : c.player.role;
    game = OP.match.start(app, c, r => {
      game = null; if (r) r.role = as; if (r && two && official) { if (!first) return play(null, r); const s = Math.round((first.score + r.score) / 2); r = { score: s, grade: E.testGrade(s), list: first.list.concat(r.list), stat: first.stat, pitches: r.pitches, at: r.at, role: 'hitter', part2: { stat: r.stat, score: r.score }, part1: first.score }; }
      if (!r) { dash(); if (official) toast('테스트를 마치지 않아 기록되지 않았습니다.'); return; }
      if (official) {
        c.tryout.official = r; c.coach.trust = clamp(r.score + TR.add(c, 'trust'), 0, 100); H.review(c, true);
        c.log.push({ at: '1학년 3월', text: `입단 테스트 ${r.score}점, 감독 평가 ${r.grade}` });
      } else { c.tryout.plays++; if (!c.tryout.best || r.score > c.tryout.best.score) c.tryout.best = r; }
      persist(); result(r, official);
    }, null, null, as);
  }

  const WORDS = {
    hitter: { A: '“저 녀석, 오늘 당장 경기에 써도 되겠는데.”', B: '“방망이 돌리는 소리가 괜찮군. 지켜보겠다.”', C: '“감은 있어. 공을 끝까지 보는 연습부터 하자.”', D: '“급할 것 없다. 내일부터 새벽에 나와라.”' },
    pitcher: { A: '“공 끝이 살아 있어. 마운드에 세워 보고 싶군.”', B: '“던질 줄 아는구나. 다음 연습 경기를 기대하마.”', C: '“어깨는 나쁘지 않아. 제구부터 다듬자.”', D: '“괜찮다. 투수는 천천히 만들어지는 거다.”' }
  };
  function result(r, official) {
    const c = career, p = c.player, s = r.stat, q = r.role || p.role, hitter = q === 'hitter', P2 = r.part2 && r.part2.stat;
    const f = P2 ? [['타격 점수', r.part1 + '점'], ['안타', `${s.h}개${s.hr ? ` (홈런 ${s.hr})` : ''}`], ['타점', s.rbi + '점'], ['투구 점수', r.part2.score + '점'], ['실점', P2.runs + '점'], ['탈삼진', P2.k + '개'], ['최고 구속', P2.fast + 'km/h']] : hitter ? [['안타', `${s.h}개${s.hr ? ` (홈런 ${s.hr})` : ''}`], ['타점', s.rbi + '점'], ['최장 비거리', s.far ? s.far + 'm' : '없음']] : [['실점', s.runs + '점'], ['탈삼진', s.k + '개'], ['피안타', s.h + '개'], ['볼넷', s.bb + '개'], ['투구 수', r.pitches + '개'], ['최고 구속', s.fast + 'km/h']];
    if (r.score >= 55) OP.sound.good();
    show(`${head(official ? '입단 테스트 결과' : '상황 연습 결과', '대시보드로')}<main class="wrap res"><section class="verdict"><div class="pic">${photo(c)}</div><div><p class="big">${r.grade}<span>${r.score}점</span></p><p class="say">${WORDS[q][r.grade]}</p><dl class="facts">${f.map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl></div></section>
      <ol class="balls">${r.list.map(x => `<li class="${x.good ? 'hi' : 'lo'}"><small>${esc(x.who)}</small><b>${x.label}</b><span>${x.pitch}</span>${x.dist != null ? `<span>타구 ${x.ev}km/h · ${x.dist}m</span>` : ''}${x.runs ? `<span>${hitter ? '타점' : '실점'} ${x.runs}</span>` : ''}<em>${x.pt > 0 ? '+' : ''}${x.pt}</em></li>`).join('')}</ol>
      ${hitter ? '' : '<p class="dim">기본 60점에서 시작해 타자마다 더하거나 뺍니다. 무실점과 12구 이하 투구에는 5점씩 더합니다.</p>'}
      ${official ? scoutCard(c) : ''}
      <div class="foot"><button class="btn" id="ag">상황 연습</button><button class="btn go" id="ok">대시보드로</button></div></main>`, 'page');
    hero(null); on('#bk', dash); on('#ok', dash); on('#ag', () => play());
  }

  /* ── 스토브리그: 시즌 결산과 계약 ── */
  const warText = v => `${v > 0 ? '+' : ''}${(Math.round(v * 10) / 10).toFixed(1)}`;
  function deskPage() {
    const c = career, V = c.life, D = LF.desk(c); if (!D) return dash(); persist(); const S = PR.season(c), role = c.player.role, aw = c.awards.filter(a => a.year === c.date.year && /프로/.test(a.label || '')).map(a => a.name), h = V.rival && V.rival.hist.find(x => x.year === c.date.year), left = V.faAt - V.service, tot = o => o.bonus + o.pay * o.years, clubI = id => { const t = PR.club(id); return `<i style="background:${t.main}">${t.mark}</i>`; };
    const WHERE = { pro: '국내', mlb: '미국', npb: '일본' }, offer = (o, i, extra = '') => { const t = PR.club(o.club), T = c.lg.teams[o.club], f = T && PR.foes(c, T)[0]; return `<li>${clubI(o.club)}<div><b>${t.full}</b>${o.home ? ' <em>원소속 구단</em>' : ''}${o.to && o.to !== c.stage ? ` <em>${WHERE[o.to]}</em>` : ''}${o.need ? ` <em>${posOf(c.player)} 보강이 급함</em>` : ''}${o.tam ? ' <em>미리 이야기된 조건</em>' : ''}<p>${o.years}년 총액 ${PR.won(tot(o))}</p><small>${o.bonus ? `계약금 ${PR.won(o.bonus)}, ` : ''}연봉 ${PR.won(o.pay)}${f ? ` · 같은 자리 경쟁자 ${esc(f.name)} 종합 ${H.ovr(f)}` : ''}${o.opt ? ` · ${DL.optText(o)}` : ''}${extra}</small><div class="acts"><button class="btn go" data-ac="${i}">계약하기</button>${o.asked ? '' : `<button class="btn" data-ao="${i}">10% 더 요구하기</button>`}</div></div></li>`; };
    const renew = D.offer != null ? `<div class="deal"><p>구단 제시 연봉</p><p class="big">${PR.won(D.offer)}</p><p class="dim">올해 연봉 ${PR.won(N(D.pay0))}</p>${D.talk ? `<p class="news">${esc(D.talk)}</p>` : ''}<div class="acts"><button class="btn go" data-ac="renew">${D.kind === 'fa' ? 'FA 신청을 미루고 1년 재계약' : '도장 찍기'}</button>${D.final ? '' : [10, 25, 50].map(p => `<button class="btn" data-as="${p}">${p}% 더 요구</button>`).join('')}</div>${D.final ? '' : '<p class="dim">많이 부를수록 거절당하기 쉽습니다. 두 번 거절당하면 그 금액이 최종안이 됩니다.</p>'}</div>` : '';
    const body = D.kind === 'hold' ? `<h3>다년계약 진행 중</h3><p>연봉 ${PR.won(N(c.contract.pay))}, 앞으로 ${N(D.left)}시즌이 남았습니다.</p><div class="acts"><button class="btn go" data-ac="hold">다음 시즌 준비하기</button></div>` : D.kind === 'cut' ? `<h3>방출 통보</h3><p>${esc(D.talk)}</p>${D.home && !D.offers.length ? '<p>귀국해서 다시 도전하거나 유니폼을 벗을 수 있습니다.</p>' : D.offers.length ? `<p>손을 내민 구단이 있습니다.</p><ul class="clubs">${D.offers.map((o, i) => offer(o, i)).join('')}</ul>` : '<p>다른 구단의 연락은 오지 않았습니다. 이제 유니폼을 벗을 시간입니다.</p>'}` : D.kind === 'fa' ? `<h3>${LF.away(c) ? '계약이 끝났습니다' : 'FA 자격을 얻었습니다'}</h3><p>${LF.away(c) ? (V.posted ? '포스팅으로 떠났기 때문에 국내로 돌아올 때는 원래 구단과만 계약할 수 있습니다. ' : '해외에 남거나 국내로 돌아올 수 있습니다. ') : D.army ? '병역을 마치지 않아 해외 구단의 제안은 받을 수 없습니다. ' : '해외 구단은 능력과 최근 활약이 충분할 때 제안합니다. '}구단마다 요구는 한 번씩만 받아 줍니다.</p>${D.grade ? `<p><b>FA ${D.grade}등급</b> ${{ A: '데려가는 구단이 보상 선수와 보상금을 내야 해서 제안하는 구단이 줄어듭니다.', B: '데려가는 구단이 보상 선수 한 명을 내줍니다.', C: '보상 선수가 없어 어느 구단이든 부담 없이 데려갈 수 있습니다.' }[D.grade]}</p>${D.cap && D.cap.length ? `<p class="dim">경쟁균형세 상한을 넘겨 협상에서 빠진 구단: ${D.cap.map(id => PR.club(id).name).join(', ')}</p>` : ''}` : ''}<ul class="clubs">${D.offers.map((o, i) => offer(o, i)).join('')}</ul>${renew ? `<h3>권리를 아껴 두기</h3>${renew}` : ''}` : `<h3>연봉 협상</h3>${renew}${D.ext ? `<h3>구단의 다년계약 제안</h3><p>FA가 되기 전에 미리 붙잡고 싶다고 합니다. FA 시장보다 적을 수 있지만 안정적입니다.</p><ul class="clubs">${offer(D.ext, 'ext')}</ul>` : ''}`;
    show(`${head('스토브리그', '대시보드로')}<main class="wrap over"><section><h3>${esc(S.label)} 결산</h3><p class="mid">${S.total.g ? `${PR.lv(c, 1)} ${S.total.g}경기 ${X.lineText(role, S.total)}${S.alt && S.alt.g ? `, 마운드 ${X.lineText(TW.other(role), S.alt)}` : ''}` : `${PR.lv(c, 0)} ${S.minor ? N(S.minor.total.g) : 0}경기`}</p><dl class="facts"><div><dt>팀 기여도(WAR)</dt><dd>${warText(D.w)}</dd></div><div><dt>${LF.away(c) ? '병역' : 'FA까지'}</dt><dd>${LF.away(c) ? LF.milText(c) : left > 0 ? `1군 ${left}시즌` : '자격 충족'}</dd></div><div><dt>인기</dt><dd>${Math.round(V.fans)}</dd></div><div><dt>에이전트</dt><dd>${DL.agent(c).name}</dd></div></dl>${aw.length ? `<p><b>올해의 수상</b> ${[...new Set(aw)].map(esc).join(', ')}</p>` : ''}${h ? `<p><b>라이벌 ${esc(V.rival.name)}</b> ${esc(h.his)}, WAR ${warText(h.b)}. ${h.win ? '올해는 내가 앞섰습니다.' : '올해는 라이벌이 앞섰습니다.'}</p>` : ''}</section>
      <section>${body}</section>${D.post ? `<section><h3>포스팅으로 해외 진출</h3>${D.post.state === 'army' ? '<p>1군 7시즌을 채웠지만 병역을 마치지 않아 신청할 수 없습니다.</p>' : D.post.state === 'open' ? '<p>1군 7시즌을 채워 구단의 허락을 받으면 해외 구단과 협상할 수 있습니다. 감독의 신뢰와 인기가 높을수록 허락받기 쉽습니다. 겨울마다 한 번 요청합니다.</p><div class="acts"><button class="btn go" id="po">포스팅 요청하기</button></div>' : D.post.state === 'no' ? '<p>구단은 한 해 더 함께해 달라며 허락하지 않았습니다.</p>' : D.bids.length ? `<p>구단이 허락했습니다. 받아들이면 바로 해외 구단으로 떠나고, 돌아올 때는 지금 구단으로 복귀합니다.</p><ul class="clubs">${D.bids.map((o, i) => offer(o, 'p' + i)).join('').replace(/<button class="btn" data-ao="p\d">10% 더 요구하기<\/button>/g, '')}</ul>` : '<p>구단은 허락했지만 제안서를 보낸 해외 구단이 없었습니다.</p>'}</section>` : ''}${D.home ? `<section><h3>귀국하기</h3><p>국내 프로를 거치지 않고 해외로 나갔기 때문에, 돌아오면 두 해 동안 독립리그에서 뛴 뒤 신인 드래프트에 나가야 합니다. 계약금은 없습니다.</p><div class="acts"><button class="btn" id="hm">귀국해서 다시 시작하기</button></div></section>` : ''}${milSection(c)}<section><h3>다른 선택</h3><p>${LF.kbo(c) && (D.kind === 'renew' || D.kind === 'hold') ? '트레이드 요청은 겨울마다 한 번 할 수 있습니다. 거절당하면 감독의 신뢰와 인기가 떨어집니다.' : '선수 생활은 언제든 스스로 마칠 수 있습니다.'}</p><div class="acts">${LF.kbo(c) && (D.kind === 'renew' || D.kind === 'hold') && V.wished !== c.date.year ? '<button class="btn" id="ws">트레이드 요청</button>' : ''}<button class="btn ${D.kind === 'cut' && !D.offers.length && !D.home ? 'go' : ''}" id="rt">은퇴하기</button></div></section></main>`, 'page');
    hero(null); if (W.ok) W.board({ title: '스토브리그', sub: `${c.player.name} ${c.player.age}세` }); on('#bk', dash);
    const redo = () => { const y = window.scrollY; persist(); deskPage(); window.scrollTo(0, y); };
    on('[data-as]', b => { const ok = LF.ask(c, +b.dataset.as); redo(); toast(ok ? '구단이 요구를 받아들였습니다.' : '구단이 받아들이지 않았습니다.'); });
    on('[data-ao]', b => { const ok = LF.askOffer(c, +b.dataset.ao); redo(); toast(ok ? '구단이 금액을 올렸습니다.' : '구단은 처음 조건을 지켰습니다. 제안은 그대로입니다.'); });
    on('[data-ac]', b => { const k = b.dataset.ac, i = /^\d/.test(k) ? +k : k, o = k === 'ext' ? D.ext : /^p/.test(k) ? D.bids[+k[1]] : D.offers[i], done = () => { const from = c.team.id; LF.accept(c, i); persist(); dash(); OP.sound.good(); toast(from !== c.team.id ? `${teamFull(c)}의 유니폼을 입었습니다.` : '계약을 마쳤습니다. 겨울 훈련을 시작하세요.'); }; if (!o) return done(); modal('이 계약으로 정할까요?', `<p>${PR.club(o.club).full}, ${o.years}년 총액 ${PR.won(tot(o))}. 다른 제안은 모두 사라집니다.${o.to && o.to !== c.stage ? ' 계약하면 새 구단의 캠프에 합류하며, 날짜는 이듬해 3월로 넘어갑니다.' : ''}</p>`, [{ text: '취소' }, { text: '계약', cls: 'go', fn: () => { setTimeout(done, 0); } }]); });
    on('#po', () => { const ok = LF.post(c); redo(); toast(ok ? (D.bids.length ? '해외 구단의 제안이 도착했습니다.' : '구단은 허락했지만 제안이 없었습니다.') : '구단이 허락하지 않았습니다.'); });
    on('#hm', () => modal('귀국할까요?', '<p>해외 계약을 끝내고 독립리그로 갑니다. 되돌릴 수 없습니다.</p>', [{ text: '취소' }, { text: '귀국', cls: 'danger', fn: () => { LF.goHome(c); persist(); setTimeout(dash, 0); } }]));
    on('#ws', () => modal('트레이드를 요청할까요?', '<p>받아들여지면 바로 다른 구단으로 옮기며, 갈 곳은 고를 수 없습니다.</p>', [{ text: '취소' }, { text: '요청', cls: 'go', fn: () => { const x = LF.wish(c); redo(); toast(x ? `${teamFull(c)}로 트레이드되었습니다.` : '구단이 요청을 받아들이지 않았습니다.'); } }]));
    on('#rt', () => modal('은퇴할까요?', `<p>만 ${c.player.age}세, 여기서 선수 생활을 마칩니다. 되돌릴 수 없습니다.</p>`, [{ text: '취소' }, { text: '은퇴', cls: 'danger', fn: () => { LF.retire(c, D.kind === 'cut' ? 'cut' : 'self'); persist(); setTimeout(finalPage, 0); } }]));
  }

  /* ── 커리어: 통산 기록, 라이벌, 수상, 계약 ── */
  const awardList = c => { const m = {}; c.awards.filter(a => /프로/.test(a.label || '')).forEach(a => { (m[a.name] = m[a.name] || []).push(2026 + a.year); }); return Object.keys(m).length ? `<ul class="medals">${Object.keys(m).map(k => `<li><b>${esc(k)}</b>${m[k].length > 1 ? ` ${m[k].length}회` : ''}<small>${m[k].join(', ')}</small></li>`).join('')}</ul>` : '<p>아직 프로에서 받은 상이 없습니다.</p>'; };
  function warChart(c) {   // 시즌별 기여도: 나와 라이벌
    const R = c.life.rival, H1 = R && R.hist; if (!H1 || !H1.length) return ''; const n = H1.length, top = Math.max(3, ...H1.map(h => Math.max(h.a, h.b))), low = Math.min(0, ...H1.map(h => Math.min(h.a, h.b))), w = Math.max(340, n * 46), ht = 150, y = v => 14 + (top - v) / (top - low) * ht, bar = (x, v, cl) => `<rect class="${cl}" x="${x}" width="15" y="${y(Math.max(0, v))}" height="${Math.max(1.5, Math.abs(y(0) - y(v)))}"/>`;
    return `<p class="legend"><span class="me">${esc(c.player.name)}</span><span class="ri">${esc(R.name)}</span></p><div class="scroll"><svg class="wars" viewBox="0 0 ${w} ${ht + 42}" style="width:${w}px" role="img" aria-label="시즌별 WAR 비교">${H1.map((h, i) => `${bar(i * 46 + 6, h.a, 'me')}${bar(i * 46 + 23, h.b, 'ri')}<text x="${i * 46 + 22}" y="${ht + 36}">${2026 + h.year}</text>`).join('')}<line x1="0" x2="${w}" y1="${y(0)}" y2="${y(0)}"/></svg></div>`;
  }
  /* 해외에서 뛴 적이 있으면 리그별로 나눠 보여 준다 */
  function byLeague(c) { const S = c.seasons.filter(s => s && PR.PROS.includes(s.kind) && N(s.total.g)), ks = PR.PROS.filter(k => S.some(s => s.kind === k)); if (ks.length < 2 && ks[0] !== 'mlb' && ks[0] !== 'npb') return ''; return `<section><h3>리그별 기록</h3>${ks.map(k => { const A = S.filter(s => s.kind === k), t = X.blank(c.player.role); A.forEach(s => { for (const q in t) t[q] += N(s.total[q]); }); const r = X.rates(c.player.role, t); return `<p class="lgs"><b>${{ pro: '한국', mlb: '미국', npb: '일본' }[k]}</b> ${A.length}시즌 ${t.g}경기 ${c.player.role === 'hitter' ? `${r.avg} ${t.h}안타 ${t.hr}홈런 ${t.rbi}타점` : `평균자책점 ${r.era}, ${t.w}승 ${t.s}세이브 ${t.k}탈삼진`} · WAR ${warText(A.reduce((a, s) => a + LF.seasonWar(c, s), 0))}</p>`; }).join('')}</section>`; }
  /* ── 병역 ── */
  function milSection(c, act) {
    const M = c.life.mil, a = LF.nextAG(c), left = LF.CALL - c.player.age; if (M.st !== 'none') return `<section><h3>병역</h3><p><b>${LF.milText(c)}</b> ${esc(M.by)}</p></section>`;
    return `<section><h3>병역</h3><p>${left > 0 ? `만 ${LF.CALL}세가 되는 겨울까지 미룰 수 있습니다. 지금 만 ${c.player.age}세입니다.` : '더는 미룰 수 없습니다.'}</p><ul class="milw"><li><b>아시안게임 금메달</b><span>다음 대회는 ${a.year}년 9월, 만 ${a.age}세 때입니다. 국내 1군에서 뛰어야 뽑히고, 만 25세까지는 문이 넓지만 이후에는 최상급 활약이 필요합니다. 금메달을 따면 체육요원으로 편입되어 계속 뛸 수 있습니다.</span></li><li><b>${LF.ARMY.name}</b><span>18개월 동안 2군 리그에서 뛰며 훈련도 할 수 있습니다. 만 ${LF.CALL - 1}세까지, 겨울마다 한 번 지원합니다.${act ? ` 지금 합격 가능성은 약 ${Math.round(LF.armyOdds(c) * 100)}%입니다.` : ''}</span></li><li><b>현역 입대</b><span>바로 입대할 수 있지만 18개월 동안 야구를 할 수 없고 능력치가 조금 떨어집니다.</span></li></ul>${act ? '' : '<p class="dim">입대는 계약을 마친 뒤 대시보드의 병역 버튼에서 정합니다. 해외 진출은 병역을 해결한 뒤에 할 수 있습니다.</p>'}</section>`;
  }
  function milPage() {
    const c = career; if (!LF.canServe(c)) return dash(); const can = LF.kbo(c) && c.player.age < LF.CALL && c.life.mil.tried !== c.date.year;
    show(`${head('병역', '대시보드로')}<main class="wrap over">${milSection(c, 1)}<div class="foot"><button class="btn" id="bb">다음에 정하기</button><div class="acts">${can ? `<button class="btn go" id="sm">${LF.ARMY.name} 지원</button>` : ''}<button class="btn" id="ac">현역 입대</button></div></div></main>`, 'page');
    hero(null); on('#bk', dash); on('#bb', dash);
    on('#sm', () => modal(`${LF.ARMY.name}에 지원할까요?`, '<p>합격하면 바로 입대해 18개월 동안 복무합니다. 떨어지면 다음 겨울에 다시 지원할 수 있습니다.</p>', [{ text: '취소' }, { text: '지원', cls: 'go', fn: () => { const ok = LF.applyArmy(c); persist(); dash(); toast(ok ? '합격했습니다. 오늘부터 복무를 시작합니다.' : '아쉽게 떨어졌습니다.'); } }]));
    on('#ac', () => modal('현역으로 입대할까요?', '<p>18개월 동안 경기와 훈련을 할 수 없습니다. 되돌릴 수 없습니다.</p>', [{ text: '취소' }, { text: '입대', cls: 'danger', fn: () => { LF.enlist(c, 'active'); persist(); dash(); } }]));
  }
  function careerPage() {
    const c = career, V = c.life, R = V.rival, t = LF.sum(c), v = PR.isPro(c) ? LF.versus(c) : null, S = c.seasons.filter(s => s && PR.PROS.includes(s.kind)), wars = S.reduce((a, s) => a + LF.seasonWar(c, s), 0), nx = LF.ahead(c);
    show(`${head('커리어', '대시보드로')}<main class="wrap over"><section><div class="split"><h3>프로 통산</h3><p>WAR <b class="war">${warText(wars)}</b></p></div>${statBoth(c.player, { total: t, alt: LF.sumAlt(c) })}${nx.length ? `<h3>다가오는 기록</h3><ul class="duel miles">${nx.map(m => `<li><span>${m.n.toLocaleString()} ${m.name}</span><span class="bar"><i style="width:${Math.min(100, m.now / m.n * 100)}%"></i></span><b>${m.now.toLocaleString()}</b></li>`).join('')}</ul>` : ''}<p class="dim">WAR은 이 게임의 기록과 수비 능력, 포지션으로 계산한 추정값입니다. 대체 선수보다 못한 시즌은 음수가 됩니다.</p></section>
      ${R ? `<section><div class="split"><h3>라이벌 ${esc(R.name)}</h3><p>시즌 맞대결 ${R.w}승 ${R.l}패</p></div>${v ? `<p>${esc(PR.club(v.club).full)} · 종합 ${v.ovr}. 올 시즌 WAR ${warText(v.mine ? v.mine.war : 0)} 대 ${warText(v.his.war)}</p>` : LF.findRival(c) ? '<p>같은 해 프로에 들어온 같은 포지션의 선수입니다. 시즌이 시작되면 성적을 견줍니다.</p>' : '<p>먼저 그라운드를 떠났습니다.</p>'}${warChart(c)}${R.hist.length ? `<div class="scroll"><table><thead><tr><th class="name">시즌</th><th>${esc(c.player.name)}</th><th>${esc(R.name)}</th></tr></thead><tbody>${R.hist.slice().reverse().map(h => `<tr><td class="name">${2026 + h.year}</td><td class="${h.win ? 'won' : ''}">${esc(h.mine)}</td><td class="${h.win ? '' : 'won'}">${esc(h.his)}</td></tr>`).join('')}</tbody></table></div>` : ''}</section>` : ''}
      ${byLeague(c)}<section><h3>수상과 우승</h3>${awardList(c)}${V.nts.length ? `<h3>국가대표</h3><ul class="newsl">${V.nts.map(n => `<li><small>${2026 + n.year}</small>${esc(n.name || '세계 야구 챔피언십')} ${esc(n.result)}${n.total.g ? `, ${n.total.g}경기 ${X.lineText(c.player.role, n.total)}` : ''}${n.alt && n.alt.g ? ` / ${X.lineText(TW.other(c.player.role), n.alt)}` : ''}</li>`).join('')}</ul>` : ''}</section>
      <section><div class="split"><h3>계약</h3><p>통산 수입 ${PR.won(V.earned)}</p></div><ul class="newsl">${V.deals.slice().reverse().map(d => `<li><small>${d.year}</small><b>${esc(PR.club(d.club).full)}</b> ${esc(d.kind)}${d.years > 1 ? ` ${d.years}년 총액 ${PR.won(d.bonus + d.pay * d.years)}` : d.years ? `, ${d.bonus ? `계약금 ${PR.won(d.bonus)}, ` : ''}연봉 ${PR.won(d.pay)}` : ''}</li>`).join('')}</ul></section>
      ${c.stage !== 'retired' && PR.isPro(c) ? `<section><h3>에이전트</h3><p>${V.desk ? '계약 협상 중에는 바꿀 수 없습니다.' : '협상에서 요구가 받아들여질 가능성과 제안 금액이 달라집니다.'} 지금까지 낸 수수료 ${PR.won(N(V.fees))}.</p><div class="opts">${OP.AGENTS.map(a => `<button class="opt" data-ag="${a.id}" aria-pressed="${a.id === DL.agent(c).id}" ${a.id === DL.agent(c).id || DL.canHire(c, a.id) ? '' : 'disabled'}>${a.name}<small>${a.desc}</small><small>수수료 ${Math.round(a.fee * 100)}%${a.fans ? `, 인기 ${a.fans} 이상` : ''}</small></button>`).join('')}</div></section>` : ''}
      ${milSection(c)}
      ${V.hurt.length ? `<section><h3>부상 이력</h3><ul class="newsl">${V.hurt.slice().reverse().map(h => `<li><small>${2026 + h.year}</small>${esc(h.name)} ${N(h.days)}일${h.lost ? ` · ${esc(h.lost)}` : ''}</li>`).join('')}</ul></section>` : ''}</main>`, 'page');
    hero(null); on('[data-ag]', b => { if (DL.hire(c, b.dataset.ag)) { const y = window.scrollY; persist(); OP.sound.tap(); careerPage(); window.scrollTo(0, y); toast("에이전트를 바꿨습니다."); } }); on('#bk', dash);
  }

  /* ── 은퇴: 커리어 평가와 잠재력 공개 ── */
  const coinCard = c => { const n = HL.paid(c); if (n == null) return ''; return `<section class="coins"><div class="split"><h3>은퇴 코인</h3><p class="pts"><b>+${n}</b></p></div><ul class="newsl">${HL.worth(c).map(x => `<li>${x[0]} <b>+${x[1]}</b></li>`).join('')}</ul><p>지금까지 모은 코인은 <b>${HL.coins()}개</b>입니다. 다음 선수를 만들 때 잠재력과 시작 능력치를 높일 수 있습니다.</p></section>`; };
  function finalPage() {
    HL.claim(career); const c = career, p = c.player, F = LF.final(c), A = F.A, r = c.retire || {}, V = c.life, pro = F.years > 0, got = [['정규 시즌 MVP', A.mvp], ['골든글러브', A.glove], ['개인 타이틀', A.title], ['신인왕', A.rookie], ['올스타', A.star], ['시리즈 우승', A.ring], ['세계 챔피언십 우승', A.world], ['아시안게임 금메달', A.ag]].filter(x => x[1]), k = F.reach;
    show(`${head('은퇴', '대시보드로')}<main class="wrap over retire"><section class="bye"><div class="pic">${photo(c)}</div><div><p>${esc(p.name)} No.${p.number} · ${posOf(p)} · 만 ${N(r.age)}세</p><p class="big">${F.name}</p><p class="say2">${F.word}</p>${pro ? `<dl class="facts"><div><dt>프로</dt><dd>${F.years}시즌</dd></div><div><dt>통산 WAR</dt><dd>${warText(F.war)}</dd></div><div><dt>통산 수입</dt><dd>${PR.won(V.earned)}</dd></div></dl>` : '<p>프로의 큰 무대는 밟지 못했습니다.</p>'}</div></section>
      ${coinCard(c)}${traitBox(c)}
      ${F.number != null ? `<section class="honor"><p class="no">${F.number}</p><p><b>${esc(F.top)} 영구결번</b> 이 번호는 다시 쓰이지 않습니다.</p></section>` : ''}
      <section><h3>공개된 잠재력</h3><p>감독의 눈으로만 짐작하던 진짜 한계입니다. 성장형은 <b>${F.growth.name}</b>, ${F.growth.desc}.</p><ul class="pots">${F.pot.map(s => `<li><b>${s.name}</b><span class="track"><i class="pk" style="width:${s.peak}%"></i><i class="lim" style="left:${s.pot}%"></i><i class="st" style="left:${s.start}%"></i></span><span class="v">${s.start} → <strong>${s.peak}</strong> <small>/ 잠재력 ${s.pot}</small></span></li>`).join('')}</ul><p class="legend"><span class="me">최고 능력치</span><span class="ln">잠재력</span><span class="dt">입단 때</span></p><p class="say2">가진 재능의 ${k}%를 꽃피웠습니다. ${k >= 92 ? '더 바랄 것이 없는 노력이었습니다.' : k >= 80 ? '대부분의 재능을 그라운드에 쏟아 냈습니다.' : k >= 65 ? '아직 보여 주지 못한 것이 남아 있었습니다.' : '많은 가능성이 남은 채로 멈췄습니다.'}</p>${V.top ? `<p class="dim">가장 강했던 때는 만 ${N(V.topAge)}세, 종합 ${N(V.top)}입니다.</p>` : ''}</section>
      ${pro ? `<section><h3>통산 기록</h3>${statBoth(p, F)}${F.best && F.best.total.g ? `<p><b>최고의 시즌</b> ${2026 + F.best.year}년 ${esc(F.best.team)}, ${X.lineText(p.role, F.best.total)}${F.best.alt && F.best.alt.g ? ` / ${X.lineText(TW.other(p.role), F.best.alt)}` : ''}, WAR ${warText(LF.seasonWar(c, F.best))}</p>` : ''}</section>
      <section><h3>명예의 전당</h3><p class="mid">득표율 ${F.vote.toFixed(1)}%</p><p>${F.hall ? '기준인 75%를 넘어 헌액되었습니다.' : F.vote > 0 ? '기준인 75%에는 미치지 못했습니다.' : '후보에 오르지 못했습니다.'}</p>${got.length ? `<ul class="medals">${got.map(g => `<li><b>${g[0]}</b> ${g[1]}회</li>`).join('')}</ul>` : ''}</section>
      ${V.rival ? `<section><h3>라이벌 ${esc(V.rival.name)}</h3><p>${V.rival.hist.length}시즌을 견주어 ${V.rival.w}번 앞서고 ${V.rival.l}번 뒤졌습니다.</p>${warChart(c)}</section>` : ''}` : ''}
      <div class="foot"><button class="btn" id="bb">대시보드로</button><button class="btn go" id="nw">새 선수로 시작하기</button></div></main>`, 'page');
    hero(null); if (W.ok) { W.board({ title: '은퇴', sub: `${p.name} No.${p.number}` }); W.cheer(6); } OP.sound.good(); on('#bk', dash); on('#bb', dash); on('#nw', () => { draft = PL.newDraft(); create(); });
  }

  /* ── 선수 기록 ── */
  function records() {
    const list = SV.all().filter(s => s.career).map(s => s.career); hero(null);
    show(`${head('선수 기록')}<main class="wrap">${list.map(c => {
      const p = c.player, o = c.tryout.official, b = c.tryout.best;
      return `<article class="rec"><div class="pic">${photo(c)}</div><div><h2>${esc(p.name)} <span>No.${p.number}</span></h2><p>${esc(teamFull(c))} ${yearText(c)} · ${posOf(p)} · ${PL.handsOf(p).name} · ${p.height}cm</p>${c.stage === 'retired' ? (F => `<p class="mid">${F.name}</p>${F.years ? `<p>프로 ${F.years}시즌, 통산 WAR ${warText(F.war)}, 재능의 ${F.reach}% 달성</p>` : ''}`)(LF.final(c)) : ''}
      <dl class="facts"><div><dt>종합</dt><dd>${ovrText(p, '')}</dd></div><div><dt>입단 테스트</dt><dd>${o ? `${o.grade} (${o.score}점)` : '아직 안 봄'}</dd></div><div><dt>연습 최고</dt><dd>${b ? b.score + '점' : '없음'}</dd></div></dl>${seasonCard(c)}${c.practice ? `<h3>연습 경기 ${c.practice.w}승 ${c.practice.l}패</h3>${statBoth(p, c.practice)}` : ''}
      <ol>${c.log.map(l => `<li><b>${esc(l.at)}</b> ${esc(l.text)}</li>`).join('')}</ol></div></article>`;
    }).join('')}</main>`, 'page'); on('#bk', home);
  }

  /* ── 설정 ── */
  function settings() {
    const s = SV.settings, list = SV.all().filter(x => x.career); hero(null);
    show(`${head('설정')}<main class="wrap set"><section><h3>효과음</h3>${opts([[true, '켜기'], [false, '끄기']], s.sound, 'sound')}
      <h3>타석에서 공 속도</h3>${opts([['slow', '느리게', '처음 하거나 터치로 할 때'], ['normal', '보통', '기준 난이도'], ['fast', '빠르게', '실제에 더 가까운 속도']], s.speed, 'speed')}
      <h3>타격 방식</h3>${opts([['manual', '직접 조준', '위치와 타이밍을 모두 맞춤'], ['auto', '자동 조준', '타이밍만 맞추는 한 손 조작']], s.aim, 'aim')}
      <h3>그래픽</h3>${opts([['auto', '자동', '기기 속도에 맞춰 조절'], ['high', '높음', '그림자와 해상도 최대'], ['low', '낮음', '오래된 기기용']], s.gfx, 'gfx')}<p class="dim" id="gn"></p>
      <h3>수비 확대 화면</h3>${opts([[true, '켜기', '타구를 잡는 선수를 작은 화면으로 크게 보여 줌'], [false, '끄기', '경기장 전체 화면만']], s.pip !== false, 'pip')}
      <h3>하이라이트 줌인</h3>${opts([[true, '켜기', '호수비와 홈런에서 그 선수에게 느린 화면으로 다가감'], [false, '끄기', '경기장 전체 화면을 유지']], s.zoom !== false, 'zoom')}
      <h3>내 수비</h3>${opts([['on', '직접 하기', '내 쪽으로 온 타구를 직접 잡고 던짐'], ['off', '자동', '능력치로 계산']], s.field || 'on', 'field')}
      <h3>수비 이동 돕기</h3>${opts([[true, '켜기', '손을 떼면 스스로 공을 쫓아감'], [false, '끄기', '모두 직접 움직임']], s.assist !== false, 'assist')}
      <h3>조작 도움말</h3>${opts([[true, '보이기'], [false, '숨기기']], s.guide, 'guide')}</section>
      <section><h3>백업 코드</h3><p>저장은 이 브라우저에만 남습니다. 다른 기기로 옮기거나 만약을 대비하려면 코드를 복사해 두세요.</p><div class="acts">${list.map(x => `<button class="btn" data-x="${x.slot}">${esc(x.career.player.name)} 코드 만들기</button>`).join('')}<button class="btn" id="im">코드로 불러오기</button></div></section></main>`, 'page');
    on('#bk', home);
    on('[data-k]', b => { const k = b.dataset.k, v = b.dataset.v; s[k] = v === 'true' ? true : v === 'false' ? false : v; SV.saveSettings(); OP.sound.tap(); if (k === 'gfx') $('#gn').textContent = '바꾼 그래픽은 게임을 새로고침하면 적용됩니다.'; $$(`[data-k="${k}"]`).forEach(e => e.setAttribute('aria-pressed', e === b)); });
    on('[data-x]', b => modal('백업 코드', `<p>아래 코드를 전부 복사해 메모장 같은 곳에 보관하세요.</p><textarea id="code" readonly rows="6">${SV.toCode(SV.read(+b.dataset.x).career)}</textarea>`, [{ text: '복사', cls: 'go', fn: m => { const a = m.querySelector('textarea'), man = () => { a.focus(); a.select(); toast('코드를 선택했습니다. 직접 복사해 주세요.'); }; try { navigator.clipboard.writeText(a.value).then(() => toast('복사했습니다.'), man); } catch (e) { man(); } return false; } }, { text: '닫기' }]));
    on('#im', () => modal('코드로 불러오기', '<p>백업 코드를 붙여 넣으세요. 빈 자리에 저장됩니다.</p><textarea id="code" rows="6" aria-label="백업 코드"></textarea><p class="err"></p>', [{ text: '불러오기', cls: 'go', fn: m => {
      const err = t => { m.querySelector('.err').textContent = t; return false; }, c = SV.fromCode(m.querySelector('textarea').value);
      if (!c) return err('올바른 코드가 아닙니다. 빠진 글자가 없는지 확인해 주세요.');
      const e = SV.all().find(x => x.state === 'empty'); if (!e) return err('빈 자리가 없습니다. 이어하기 화면에서 저장 하나를 지워 주세요.');
      if (!SV.write(e.slot, c)) return err('저장하지 못했습니다.'); toast(`${c.player.name} 선수를 불러왔습니다.`); settings();
    } }, { text: '취소' }]));
  }

  W.init(document.getElementById('gl'));
  return { home, dash, create, get game() { return game; } };
})();

/* 제목 글꼴이 준비된 뒤 유니폼과 전광판을 그린다 */
(document.fonts && document.fonts.load ? Promise.race([document.fonts.load('40px "Black Han Sans"', '고교야구'), new Promise(r => setTimeout(r, 1800))]) : Promise.resolve()).then(OP.ui.home, OP.ui.home);
