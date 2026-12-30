/* engine.js — 투구와 타구 판정. 화면과 분리되어 있어 2단계 정식 경기와 자동 진행에서도 그대로 쓴다.
   거리 단위는 m, 각도는 도, 속도는 km/h. */
window.OP = window.OP || {};

OP.engine = (() => {
  const { clamp, gauss } = OP.util;
  const ZONE = { x: 0.25, lo: 0.50, hi: 1.05 };          // 공 반지름을 포함한 스트라이크존
  const DIST = 17;
  /* 무대의 타격 환경. 직접 하는 경기와 자동 진행에 똑같이 쓴다. */
  const PRO = { ev: 2, aim: .97 }, AMA = { ev: -7, aim: .9 }; let lg = AMA; const league = pro => { lg = pro ? PRO : AMA; };
  /* 능력 차이가 성적으로 이어지는 세기. 투수 능력과 타자 능력이 같은 만큼 오르면 서로 비긴다. */
  const PIT = { vel: 60, stf: 60, brk: 60 }, soft = d => Math.exp(d / (1 + 2.6 * Math.abs(d))), edgeT = (p, b) => soft((p.vel - 60) * .0105 + (p.stf - 60) * .003 - (b.con - 60) * .0085 - (b.eye - 60) * .003), edgeS = (p, b) => soft((p.brk - 60) * .011 + (p.stf - 60) * .003 - (b.con - 60) * .0085 - (b.eye - 60) * .003), heavy = p => (p.stf - 60) * .1 + (p.vel - 60) * .09 + (p.brk - 60) * .09;
  const inZone = p => Math.abs(p.x) <= ZONE.x && p.y >= ZONE.lo && p.y <= ZONE.hi;

  const topSpeed = vel => 114.5 + vel * 0.48 + Math.max(0, vel - 68) * 0.3;   // 60 → 143, 80 → 156, 90 → 164
  const sweet = con => 0.045 + con * 0.0009;             // 정타 반경
  const reach = con => sweet(con) * 2;                   // 방망이에 닿는 반경
  const timing = con => 0.036 + con * 0.0005;            // 완벽한 타이밍의 폭(초)
  const maxEv = pow => 133.5 + Math.min(pow, 72) * 0.35 + Math.max(0, pow - 72) * 0.27;
  const fence = spray => 95 + 20 * Math.cos(spray * Math.PI / 90);
  const readAt = eye => Math.max(.2, 0.86 - eye * 0.0066);             // 도착 지점이 보이기 시작하는 시점

  function carry(ev, la) {
    const v = ev / 3.6;
    return Math.max(2, v * v * Math.sin(2 * clamp(la, 0, 88) * Math.PI / 180) / 9.8 * 0.75);
  }

  /* 한 구의 물리값. side: 화면에서 팔 쪽이 오른쪽이면 1, 왼쪽이면 -1 */
  function makePitch({ type, vel, brk, comp, target, side, from, energy = 1, sigma = 0, r = Math.random }) {
    const t = OP.PITCHES[type];
    const m = comp == null ? brk : comp * 0.6 + brk * 0.4, k = type === 'FF' ? 1 : 0.35 + m / 100 * 0.95;
    const speed = topSpeed(vel) * t.speed * (0.92 + 0.08 * energy) + gauss(r) * 1.1;
    return {
      type, speed, vel, brk: type === 'FF' ? 60 + (comp == null ? 0 : (Math.min(80, comp) - 60) * .12) : comp == null ? brk : brk * .82 + Math.min(85, comp) * .18, n: type === 'FF' ? 2 : 2 + clamp((m - 50) * .03, -.2, 1.4), bx: t.bx * k * side, by: t.by * k, from: from || { x: 0.5 * side, y: 1.78 },
      x: clamp(target.x + gauss(r) * sigma, -0.95, 0.95), y: clamp(target.y + gauss(r) * sigma, 0.08, 1.75)
    };
  }

  /* 진행도 p(0~1)에서 공의 위치. 변화는 뒤로 갈수록 커진다. */
  function ballAt(b, p) {
    return {
      x: b.from.x + (b.x - b.bx - b.from.x) * p + b.bx * Math.pow(p, b.n || 2),   // 변화구가 좋을수록 늦고 날카롭게 꺾인다
      y: b.from.y + (b.y - b.by - b.from.y) * p + b.by * Math.pow(p, b.n || 2),
      z: (b.from.z || DIST) * (1 - p)
    };
  }
  const flightTime = speed => DIST / (speed / 3.6);
  /* 직접 하는 타석에서 느끼는 속도. 빠른 공은 더 빠르게, 느린 공은 더 느리게 */
  const feel = speed => Math.pow(142 / speed, 1.5);

  function pitchSigma({ ctl, clt = 50, type, release = 'none', energy = 1, crisis = false }) {
    const rel = { perfect: 0.5, good: 0.8, none: 1.1, bad: 1.5 }[release];
    return Math.max(.03, 0.175 - ctl * 0.00148) * OP.PITCHES[type].diff * rel * (1.3 - 0.3 * energy) * (crisis ? 1.3 - clt * 0.006 : 1);
  }

  const drain = sta => 0.0125 - sta * 0.00008;           // 한 구에 줄어드는 체력

  /* 스윙 판정. 맞았을 때의 타구 속도·각도·방향까지만 정하고, 안타 여부는 play.js가 수비로 가린다.
     dt: 타이밍 오차(초, 음수면 빠름)  dx·dy: 공 - 방망이 위치(m)  side: 우타 1, 좌타 -1 */
  function contact({ dt, dx, dy, speed, bat, side, bunt = false, pit = PIT, r = Math.random }) {
    const R = reach(bat.con), d = Math.hypot(dx, dy * 1.1) / R, tw = timing(bat.con), te = Math.abs(dt) / tw;
    if (bunt) {
      if (d > 1.35) return { kind: 'whiff', q: 0 };
      const spray = gauss(r) * 24 + (dx > 0 ? 14 : -14);
      return Math.abs(spray) > 45 || d > 1.05 ? { kind: 'foul', q: 0.2, bunt: true, ev: 45, la: 20, spray: 62 * Math.sign(spray || 1) } : { kind: 'inplay', bunt: true, q: 0.4, ev: 28 + r() * 20 - bat.con * 0.08, la: -12, spray };
    }
    if (d > 1 || te > 3.2) return { kind: 'whiff', q: 0 };
    const q = clamp((1 - Math.pow(te / 3.2, 1.6)) * (1 - 0.7 * Math.pow(d, 1.5)) * (0.92 + r() * 0.16), 0, 1);
    const ev = clamp(maxEv(bat.pow) * (0.61 + 0.39 * q) + lg.ev - heavy(pit) + gauss(r) * 7, 45, 190);
    const la = 13 + dy / R * 46 + gauss(r) * 8, spray = side * (dt / tw) * 15 + gauss(r) * 9;
    if (Math.abs(spray) > 45 || (q < 0.35 && r() < 0.55) || (d > 0.8 && r() < 0.45)) return { kind: 'foul', q, ev: ev * 0.85, la: la < 5 ? la : Math.max(18, la), spray: Math.sign(spray || 1) * Math.max(54, Math.min(100, Math.abs(spray) + 14)) };
    return { kind: 'inplay', q, ev, la, spray };
  }

  /* 자동 타자. 구종 반복, 구속 차, 코스, 구위가 모두 영향을 준다. */
  function npcSwing({ pitch, bat, side, stf, prev, release = 'none', strikes = 0, r = Math.random }) {
    const zone = inZone(pitch), P0 = OP.PITCHES[pitch.type], move = Math.hypot(P0.bx, P0.by) * (pitch.type === 'FF' ? 1 : .92), pit = { vel: pitch.vel, stf, brk: pitch.brk };
    const off = Math.hypot(Math.max(0, Math.abs(pitch.x) - ZONE.x), Math.max(0, ZONE.lo - pitch.y, pitch.y - ZONE.hi));
    const edge = clamp(Math.max(Math.abs(pitch.x) / ZONE.x, Math.abs(pitch.y - 0.775) / 0.275), 0, 1.3);
    const same = prev && prev.type === pitch.type, near = prev && Math.hypot(prev.x - pitch.x, prev.y - pitch.y) < 0.16;
    const chase = clamp(0.62 - bat.eye * 0.0056, .05, .5) * Math.exp(-off / 0.13) * (0.75 + move * 0.9);
    if (r() > (zone ? (strikes > 1 ? 0.84 : 0.62) + (1 - edge) * 0.14 : chase * (strikes > 1 ? 1.35 : 1))) return { swing: false, zone };
    const gap = prev ? clamp(Math.abs(prev.speed - pitch.speed) / 25, 0, 1) : 0.3;
    const life = { perfect: 0.22, good: 0.1, none: 0, bad: -0.12 }[release];   // 좋은 릴리스는 공 끝을 살린다
    const st = timing(bat.con) * (1.14 + life * 1.5 + edge * 0.5 + (P0.speed * 143 - 125) * 0.018 + gap * 0.7 - (same ? 0.15 : 0)) * edgeT(pit, bat);
    const sd = reach(bat.con) * (0.24 + life + edge * 0.36 + move * 0.4 + (zone ? 0 : 0.15) - (same && near ? 0.14 : 0)) * edgeS(pit, bat), aim = lg.aim;
    return { swing: true, zone, hit: contact({ dt: gauss(r) * st * aim, dx: gauss(r) * sd * aim, dy: gauss(r) * sd * 0.85 * aim, speed: pitch.speed, bat, side, pit, r }) };
  }

  const testGrade = s => s >= 75 ? 'A' : s >= 55 ? 'B' : s >= 35 ? 'C' : 'D';

  return { feel, league, ZONE, DIST, inZone, topSpeed, sweet, reach, timing, maxEv, fence, readAt, carry, makePitch, ballAt, flightTime, pitchSigma, contact, npcSwing, drain, testGrade };
})();
