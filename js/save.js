/* save.js — LocalStorage 저장. 본 저장과 백업을 따로 두고 체크섬으로 손상을 확인한다. */
window.OP = window.OP || {};

OP.save = (() => {
  const VERSION = 1, SLOTS = 3, P = 'oneplayer.';
  const mem = {};               // 저장소를 쓸 수 없는 환경에서의 임시 보관
  const healed = {};            // 이번 실행에서 백업으로 복구한 자리
  let ok = true;
  try { localStorage.setItem(P + 'test', '1'); localStorage.removeItem(P + 'test'); } catch (e) { ok = false; }

  const get = k => { try { return ok ? localStorage.getItem(P + k) : (mem[k] || null); } catch (e) { return null; } };
  const set = (k, v) => { if (!ok) { mem[k] = v; return true; } try { localStorage.setItem(P + k, v); return true; } catch (e) { return false; } };
  const del = k => { delete mem[k]; try { localStorage.removeItem(P + k); } catch (e) { /* 무시 */ } };

  function sum(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  const pack = o => { const s = JSON.stringify(o); return sum(s) + '|' + s; };

  /* 필수 값이 모두 정상일 때만 커리어로 인정한다 */
  function valid(c) {
    if (!c || typeof c !== 'object' || !(c.v >= 1 && c.v <= VERSION)) return false;
    const p = c.player;
    if (!p || typeof p.name !== 'string' || !p.name || p.name.length > 8 || !OP.STATS[p.role]) return false;
    const pos = OP.POSITIONS[p.pos];
    if (!pos || pos.role !== p.role || !p.look || !c.team || !OP.schoolById(c.team.id) || typeof c.team.name !== 'string' || !c.tryout || !c.date || !c.coach || !Array.isArray(c.log)) return false;
    if (!['age', 'height', 'number'].every(k => Number.isFinite(p[k]))) return false;
    if (!Object.values(p.look).every(v => /^(#[0-9a-f]{6}|[a-z]{1,12})$/i.test(v))) return false;
    if ((p.role === 'pitcher' || p.two) && (!p.pitches || !Object.keys(p.pitches).every(k => OP.PITCHES[k] && Number.isFinite(p.pitches[k])))) return false;
    if (c.contract && (!OP.schoolById(c.contract.club) || !['bonus', 'pay', 'years'].every(k => Number.isFinite(c.contract[k])))) return false;
    return OP.two.stats(p).every(s => [p.stats, p.pot].every(o => o && o[s.id] >= 1 && o[s.id] <= 100));
  }

  /* 저장 구조가 바뀌면 여기에 버전별 변환을 더한다 */
  function migrate(c) {
    if (c && c.player && c.date) OP.growth.mend(c);
    if (c && c.game && !OP.game.valid(c.game)) c.game = null;      // 진행 중이던 경기만 버리고 선수는 살린다
    const P = c && c.practice; if (P && !(P.total && Array.isArray(P.games) && [P.w, P.l, P.d].concat(Object.values(P.total)).every(Number.isFinite))) delete c.practice;
    return c;
  }

  function unpack(raw) {
    if (!raw) return null;
    try {
      const i = raw.indexOf('|'), body = raw.slice(i + 1);
      if (i < 1 || sum(body) !== raw.slice(0, i)) return null;
      const c = migrate(JSON.parse(body));
      return valid(c) ? c : null;
    } catch (e) { return null; }
  }

  function write(slot, c) {
    c.updatedAt = Date.now();
    const key = 'slot' + slot, next = pack(c);
    if (!set(key, next) || get(key) !== next) return false;   // 실패해도 백업은 이전 상태로 남는다
    healed[slot] = false;
    set(key + '.bak', next);                                  // 본 저장을 확인한 뒤에만 백업을 갱신한다
    return true;
  }

  /* 반환: {career, state: 'ok' | 'recovered' | 'broken' | 'empty'} */
  function read(slot) {
    const key = 'slot' + slot, raw = get(key), c = unpack(raw);
    if (c) return { career: c, state: healed[slot] ? 'recovered' : 'ok' };
    const b = unpack(get(key + '.bak'));
    if (b) { healed[slot] = true; set(key, pack(b)); return { career: b, state: 'recovered' }; }
    return { career: null, state: raw ? 'broken' : 'empty' };
  }

  const remove = slot => { del('slot' + slot); del('slot' + slot + '.bak'); };
  const all = () => Array.from({ length: SLOTS }, (_, i) => Object.assign({ slot: i }, read(i)));

  const toCode = c => 'OP1.' + btoa(unescape(encodeURIComponent(pack(c))));
  function fromCode(code) {
    const s = code.replace(/\s+/g, '');
    if (s.slice(0, 4) !== 'OP1.') return null;
    try { return unpack(decodeURIComponent(escape(atob(s.slice(4))))); } catch (e) { return null; }
  }

  const readJson = (k, d) => { try { return JSON.parse(get(k)) || d; } catch (e) { return d; } };
  const defaults = { sound: true, speed: 'normal', guide: true, gfx: 'auto', aim: 'manual' };
  const settings = Object.assign({}, defaults, readJson('settings', {}));

  return {
    VERSION, SLOTS, available: ok, write, read, remove, all, valid, toCode, fromCode, settings,
    saveSettings: () => set('settings', JSON.stringify(settings)),
    getHall: () => readJson('hall', null) || readJson('hall.bak', null),
    setHall: h => { const v = JSON.stringify(h); const ok1 = set('hall', v) && get('hall') === v; if (ok1) set('hall.bak', v); return ok1; },
    getDraft: () => readJson('draft', null),
    setDraft: d => d ? set('draft', JSON.stringify(d)) : del('draft')
  };
})();
