/* world.js — 3D 화면. 렌더러, 구장, 조명, 카메라, 화질 조절을 맡는다.
   월드 좌표: 홈플레이트가 원점, -Z가 중견수 방향, +X가 1루 쪽. (경기 계산의 z는 부호가 반대) */
window.OP = window.OP || {};

OP.world = (() => {
  const T = window.THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  const W = { ok: false, high: true, onFrame: null, draw: true, time: 0 };
  let ren, scene, cam, sun, crowd = [], board, last = 0, slow = 0, frames = 0, ratio = 1, maxRatio = 1, cheer = 0;
  const lin = o => { for (const k of ['color', 'emissive']) if (o[k] != null) o[k] = new T.Color(o[k]).convertSRGBToLinear(); return o; };
  const canvasTex = (w, h, fn, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } t.anisotropy = W.high ? 8 : 2; return t; };
  const noise = (g, w, h, n, cols, s) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const r = Math.random() * s + .6; g.fillRect(Math.random() * w, Math.random() * h, r, r); } };

  /* 홈에서 담장까지의 거리. a는 중견수 방향이 0도 */
  function wallR(a) { a = Math.abs(a > 180 ? a - 360 : a); if (a <= 45) return OP.engine.fence(a); const b = a - 45; const s = 17 / Math.sin(Math.min(90, Math.max(1, b)) * Math.PI / 180); return b >= 90 ? 17 : 1 / Math.pow(Math.pow(1 / 95, 6) + Math.pow(1 / s, 6), 1 / 6); }
  const ang = (a, r) => [Math.sin(a * Math.PI / 180) * r, -Math.cos(a * Math.PI / 180) * r];

  function ring(from, to, step) {   // 담장 곡선과 바깥쪽 법선
    const p = []; for (let a = from; a <= to + .001; a += step) { const c = ang(a, wallR(a)), b = ang(a - .5, wallR(a - .5)), d = ang(a + .5, wallR(a + .5)); let nx = -(d[1] - b[1]), nz = d[0] - b[0]; const l = Math.hypot(nx, nz); nx /= l; nz /= l; if (nx * c[0] + nz * c[1] < 0) { nx = -nx; nz = -nz; } p.push({ x: c[0], z: c[1], nx, nz, a }); } return p;
  }
  function strip(pts, A, C, uLen, vRep = 1) {  // A·C: [바깥으로 거리, 높이]
    const pos = [], uv = [], idx = []; let u = 0;
    pts.forEach((p, i) => { if (i) u += Math.hypot(p.x - pts[i - 1].x + (p.nx - pts[i - 1].nx) * C[0], p.z - pts[i - 1].z + (p.nz - pts[i - 1].nz) * C[0]); pos.push(p.x + p.nx * A[0], A[1], p.z + p.nz * A[0], p.x + p.nx * C[0], C[1], p.z + p.nz * C[0]); uv.push(u / uLen, 0, u / uLen, vRep); if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const add = (g, m) => { const x = new T.Mesh(g, m); x.matrixAutoUpdate = false; x.updateMatrix(); scene.add(x); return x; };
  const flat = (shape, y, mat) => { const g = new T.ShapeGeometry(shape, 48); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); const m = add(g, mat); m.receiveShadow = true; return m; };
  const poly = p => { const s = new T.Shape(); p.forEach((q, i) => i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])); return s; };   // 여기의 y는 중견수 방향

  function buildField() {
    const M = o => lin(o) && W.high ? new T.MeshStandardMaterial(Object.assign({ roughness: .95 }, o)) : new T.MeshLambertMaterial(o);
    const grass = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#34752e'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b6628'; g.fillRect(0, 0, w / 2, h); noise(g, w, h, 16000, ['rgba(20,60,20,.16)', 'rgba(140,190,80,.13)', 'rgba(10,40,16,.14)'], 2.2); });
    grass.wrapS = grass.wrapT = T.RepeatWrapping; grass.repeat.set(1 / 11, 1 / 11); grass.offset.set(.25, 0);
    const dirt = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#925434'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const q = g.createRadialGradient(0, 0, 0, 0, 0, 60); q.addColorStop(0, i % 2 ? 'rgba(200,130,84,.16)' : 'rgba(96,46,26,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(Math.random() * w, Math.random() * h); g.fillStyle = q; g.fillRect(-60, -60, 120, 120); g.restore(); } noise(g, w, h, 9000, ['rgba(70,30,16,.26)', 'rgba(230,165,120,.2)', 'rgba(110,56,32,.25)'], 2); });
    dirt.wrapS = dirt.wrapT = T.RepeatWrapping; dirt.repeat.set(1 / 5, 1 / 5);
    const gm = M({ map: grass }), dm = M({ map: dirt }), wm = new T.MeshBasicMaterial({ color: 0xe9e6dc });
    const all = new T.Shape(); ring(-180, 180, 4).forEach((p, i) => i ? all.lineTo(p.x, -p.z) : all.moveTo(p.x, -p.z)); flat(all, 0, dm);
    const inner = new T.Shape(); for (let i = -180, f = 1; i <= 180; i += 4) { const r = wallR(i) - 4.5, c = ang(i, r); f ? inner.moveTo(c[0], -c[1]) : inner.lineTo(c[0], -c[1]); f = 0; } flat(inner, .012, gm);
    /* 내야 흙: 마운드 중심 반경 29m의 부채꼴 */
    const s = new T.Shape(); s.moveTo(0, -1.5); const R = 28.9, mz = 18.44; for (let a = -75; a <= 75; a += 5) { const t = a * Math.PI / 180, x = Math.sin(t) * R, y = mz + Math.cos(t) * R; s.lineTo(x, y); } s.lineTo(0, -1.5); flat(s, .024, dm);
    const d = 27.43 / Math.SQRT2, c = 2.6; flat(poly([[0, 4.4], [d - c * 1.4, d], [0, d * 2 - c * 1.4], [-d + c * 1.4, d]]), .036, gm);
    const circ = (x, y, r, h) => { const q = new T.Shape(); q.absarc(x, y, r, 0, Math.PI * 2, false); flat(q, h, dm); }; circ(0, 0, 4.1, .048);
    /* 마운드 */
    const mp = []; for (let i = 12; i >= 0; i--) { const t = i / 12; mp.push(new T.Vector2(.01 + 2.74 * t, .25 * (1 - Math.pow(Math.max(0, t - .2) / .8, 1.4)))); } const mg = new T.LatheGeometry(mp, 36); const uv = mg.attributes.uv, ps = mg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i), ps.getZ(i)); mg.translate(0, .036, -18.0); add(mg, dm).receiveShadow = true;
    const box = (w, h, l, x, y, z, m, r = 0) => { const g = new T.BoxGeometry(w, h, l); g.rotateY(r); g.translate(x, y, z); return add(g, m); };
    const white = M({ color: 0xf4f2ec }); box(.61, .05, .15, 0, .29, -18.44, white);
    for (const [x, z] of [[d, -d], [0, -2 * d], [-d, -d]]) { const b = box(.42, .1, .42, x, .07, z, white, Math.PI / 4); b.castShadow = true; }
    flat(poly([[-.22, .22], [.22, .22], [.22, 0], [0, -.22], [-.22, 0]]), .058, new T.MeshLambertMaterial({ color: 0xffffff }));
    /* 흰 선 */
    const line = (x1, y1, x2, y2, w = .08) => { const l = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / l * w / 2, ny = (x2 - x1) / l * w / 2; flat(poly([[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]]), .055, wm); };
    for (const k of [-1, 1]) { line(k * 1.25, 1.25, k * 67, 67, .1); const a = k * .37, b = k * 1.59; line(a, -.9, a, .95); line(b, -.9, b, .95); line(a, .95, b, .95); line(a, -.9, b, -.9); line(k * .6, -.9, k * .6, -2.6); }
  }

  function buildStands() {
    const L = o => new T.MeshLambertMaterial(lin(o)), all = ring(-180, 180, 3), pad = canvasTex(1024, 64, (g, w, h) => {
      g.fillStyle = '#0f4a3a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 0; i < w; i += 64) g.fillRect(i, 0, 2, h); g.fillStyle = '#f2c832'; g.fillRect(0, 0, w, 6);
      g.font = '34px "Black Han Sans","Noto Sans CJK KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#dfeee6';['해돋고', '물결고', '솔바람고', '새벽고', '너른들고', '은하고'].forEach((t, i) => g.fillText(t, (i + .5) * w / 6, h * .56));
    }, [1, 1]);
    add(strip(ring(-99, 99, 3), [0, 0], [0, 2.6], 66), L({ map: pad, side: 2 }));
    const plain = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#0f4a3a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, 3, h); g.fillRect(w / 2, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(6, 0, 10, h); g.fillRect(w / 2 + 6, 0, 10, h); g.fillStyle = '#d8dfe0'; g.fillRect(0, 0, w, 3); }, [1, 1]);
    const back = ring(99, 261, 3).map(p => p); add(strip(back, [0, 0], [0, 2.6], 7), L({ map: plain, side: 2 }));
    /* 포수 뒤 그물 */
    const net = canvasTex(64, 64, (g, w) => { g.clearRect(0, 0, w, w); g.strokeStyle = 'rgba(220,235,240,.5)'; g.lineWidth = 1.5; g.strokeRect(0, 0, w, w); }, [1, 1]); if (W.high) add(strip(ring(126, 234, 3), [.6, 2.6], [.6, 11], .8, 10), new T.MeshBasicMaterial({ map: net, transparent: true, side: 2, depthWrite: false }));
    /* 관중: 좌석 줄마다 사람을 그려 반복한다 */
    const people = f => (g, w, h) => {
      g.fillStyle = '#1b3f56'; g.fillRect(0, 0, w, h); const rows = 10, cols = 30, sk = ['#f0c8a4', '#e0b08a', '#c99470'], cl = ['#e8eaee', '#d63a30', '#2a66b8', '#f0f0f0', '#f1c232', '#2c3340', '#7fa8c9', '#e88a3a', '#ffffff', '#3c8a5a', '#8a93a0'], r0 = OP.util.rng(7);
      for (let r = 0; r < rows; r++) { const y = (r + 1) * h / rows; g.fillStyle = '#122c3d'; g.fillRect(0, y - 3, w, 3); for (let c = 0; c < cols; c++) { const x = (c + .5) * w / cols, o = r0(), a = r0(), b = r0(), j = f && r0() > .4 ? -4 : 0; if (o < .1) { g.fillStyle = '#2d6484'; g.fillRect(x - 5, y - 13, 10, 10); continue; } g.fillStyle = cl[a * cl.length | 0]; g.fillRect(x - 6, y - 13 + j, 12, 11 - j); if (f && b > .55) { g.fillRect(x - 8, y - 24 + j, 3, 13); g.fillRect(x + 5, y - 24 + j, 3, 13); } g.fillStyle = sk[b * 3 | 0]; g.beginPath(); g.arc(x, y - 17 + j, 4.2, 0, 7); g.fill(); g.fillStyle = a > .5 ? '#1d1a1c' : cl[(b * 9) | 0]; g.beginPath(); g.arc(x, y - 18.5 + j, 4.3, Math.PI, 0); g.fill(); } }
    };
    const t0 = canvasTex(1024, 512, people(0), [1, 1]), t1 = canvasTex(1024, 512, people(1), [1, 1]), cm = L({ map: t0, emissive: 0x50555e, emissiveMap: t0, side: 2 }), conc = L({ color: 0x8b93a0, side: 2 }), dark = L({ color: 0x23303a, side: 2 });
    crowd = [cm, t0, t1];
    const led = canvasTex(1024, 32, (g, w, h) => { g.fillStyle = '#071512'; g.fillRect(0, 0, w, h); g.font = '24px "Black Han Sans","Noto Sans CJK KR",sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; ['#ffd640', '#ff6b57', '#ffffff', '#6fd0ff'].forEach((c, i) => { g.fillStyle = c; g.fillText(['날려라 홈런', 'ONE PLAYER', '전국 고교 야구', '한 구 한 구 최선'][i], (i + .5) * w / 4, h * .55); }); }, [1, 1]);
    const seg = [[-180, -17], [17, 180]];
    for (const [a, b] of seg) {
      const p = ring(a, b, 3);
      add(strip(p, [0, 2.6], [1.2, 2.6], 10), conc); add(strip(p, [1.2, 2.6], [1.2, 3.3], 10), conc); add(strip(p, [1.2, 3.1], [17, 11], 17, 1.8), cm);
      add(strip(p, [17, 11], [17, 13.6], 10), dark); add(strip(p, [14.5, 13.6], [17, 13.6], 10), dark); add(strip(p, [14.4, 13.4], [14.4, 14.8], 60), new T.MeshBasicMaterial({ map: led, side: 2 }));
      add(strip(p, [14.6, 14.6], [32, 25], 17, 2), cm); add(strip(p, [32, 25], [32, 0], 20), dark);
    }
    for (const [a, b] of [[-180, -58], [58, 180]]) { const p = ring(a, b, 3); add(strip(p, [32, 32], [11, 34], 20), L({ color: 0x4a5663, side: 2, emissive: 0x1c232b })); add(strip(p, [11, 33.2], [11, 34], 20), new T.MeshBasicMaterial({ color: 0xdfe8f0, side: 2 })); for (const q of p.filter((_, i) => i % 5 === 2)) { const g = new T.CylinderGeometry(.35, .35, 9, 6); g.translate(q.x + q.nx * 31, 28.5, q.z + q.nz * 31); add(g, conc); } }
    /* 중앙: 타자 시야를 위한 어두운 벽과 전광판 */
    const eye = ring(-17, 17, 2); add(strip(eye, [0, 2.6], [5, 12.5], 10), L({ color: 0x0d2a22, side: 2 }));
    const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 384; const bt = new T.CanvasTexture(bc); bt.encoding = T.sRGBEncoding; board = { c: bc, t: bt };
    const frame = new T.BoxGeometry(47, 18.6, 1.5); frame.translate(0, 23, -128.4); add(frame, L({ color: 0x1a242c, emissive: 0x0b1116 })); const pg = new T.PlaneGeometry(45, 16.9); pg.translate(0, 23, -127.5); add(pg, new T.MeshBasicMaterial({ map: bt }));
    for (const x of [-18, 18]) { const g = new T.BoxGeometry(1.6, 16, 1.6); g.translate(x, 7, -129); add(g, dark); }
    /* 폴대와 조명탑 */
    for (const k of [-1, 1]) { const g = new T.CylinderGeometry(.14, .14, 17, 8); g.translate(k * 67.2, 8.5, -67.2); add(g, new T.MeshBasicMaterial({ color: 0xf6c21c })); }
    const lamp = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#39424c'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { g.fillStyle = '#fffdf2'; g.beginPath(); g.arc(8 + x * 16, 8 + y * 16, 6.3, 0, 7); g.fill(); } });
    const gl = canvasTex(128, 128, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(255,250,230,.85)'); q.addColorStop(.2, 'rgba(255,244,214,.32)'); q.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
    for (const a of [-122, -74, -36, 36, 74, 122]) { const c = ang(a, wallR(a) + 37), g = new T.CylinderGeometry(.5, .8, 46, 8); g.translate(c[0], 23, c[1]); add(g, conc); const h = new T.PlaneGeometry(13, 7.4), m = new T.Mesh(h, new T.MeshBasicMaterial({ map: lamp, side: 2 })); m.position.set(c[0], 47, c[1]); m.lookAt(0, 0, -30); scene.add(m); const s = new T.Sprite(new T.SpriteMaterial({ map: gl, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); s.position.set(c[0] * .985, 47, c[1] * .985); s.scale.set(46, 46, 1); scene.add(s); }
  }
  function buildSky() {
    const t = canvasTex(1024, 512, (g, w, h) => {
      const q = g.createLinearGradient(0, 0, 0, h * .56); q.addColorStop(0, '#0d1d4a'); q.addColorStop(.5, '#28508f'); q.addColorStop(.76, '#7d7fb0'); q.addColorStop(.9, '#e39a80'); q.addColorStop(1, '#f7c58a'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      const r = OP.util.rng(11); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${r() * .7})`; g.fillRect(r() * w, r() * h * .24, 1.3, 1.3); }
      for (let i = 0; i < 26; i++) { const x = r() * w, y = h * (.33 + r() * .13), l = 60 + r() * 150; for (let k = 0; k < 14; k++) { const a = r(); g.fillStyle = k % 3 ? 'rgba(255,170,140,.09)' : 'rgba(70,60,120,.1)'; g.beginPath(); g.ellipse(x + (a - .5) * l, y + (r() - .5) * 10, l * .22, 4 + r() * 5, 0, 0, 7); g.fill(); } }
      g.fillStyle = '#3c3d66'; g.beginPath(); g.moveTo(0, h * .51); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * (.488 - .018 * Math.sin(x / w * 12.566) - .009 * Math.sin(x / w * 43.98 + 1))); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    });
    const s = new T.Mesh(new T.SphereGeometry(420, 32, 20), new T.MeshBasicMaterial({ map: t, side: T.BackSide, fog: false })); s.rotation.y = 1; scene.add(s);
  }

  /* 전광판 */
  W.board = d => {
    if (!board) return; const g = board.c.getContext('2d'), w = 1024, h = 384, F = '"Black Han Sans","Noto Sans CJK KR",sans-serif'; g.fillStyle = '#081411'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
    const t = (s, x, y, px, c, a = 'left') => { g.font = `${px}px ${F}`; g.fillStyle = c; g.textAlign = a; g.fillText(s, x, y); };
    if (d.line) {   // 이닝별 점수
      const n = Math.max(9, d.line[0][1].length, d.line[1][1].length), from = n - 9, cx = i => 300 + i * 56; t(d.note, 40, 52, 46, '#ffd640'); for (let i = 0; i < 9; i++) t(String(from + i + 1), cx(i), 128, 36, '#7fa596', 'center'); ['R', 'H', 'E'].forEach((k, i) => t(k, 838 + i * 70, 128, 38, '#ffd640', 'center')); g.fillStyle = '#28433b'; g.fillRect(30, 158, w - 60, 3);
      d.line.forEach((s, j) => { const y = 218 + j * 94; t(s[0], 40, y, 54, '#fff'); for (let i = 0; i < 9; i++) { const v = s[1][from + i], on = d.now[0] === from + i + 1 && d.now[1] === j; t(v == null ? '' : String(v), cx(i), y, 50, on ? '#ffd640' : v ? '#fff' : '#8fb0a3', 'center'); } [s[2], s[3], s[4]].forEach((v, i) => t(String(v), 838 + i * 70, y, 54, i ? '#cfe0d8' : '#fff', 'center')); });
    } else if (!d.score) { t(d.title || 'ONE PLAYER', w / 2, h * .42, 120, '#ffffff', 'center'); t(d.sub || '', w / 2, h * .76, 54, '#ffd640', 'center'); }
    else { t(d.inning, 40, 62, 62, '#ffd640'); t(d.score[0][0], 40, 178, 74, '#fff'); t(String(d.score[0][1]), 470, 178, 104, '#fff', 'center'); t(d.score[1][0], 40, 300, 74, '#fff'); t(String(d.score[1][1]), 470, 300, 104, '#fff', 'center'); g.fillStyle = '#28433b'; g.fillRect(560, 30, 4, h - 60);['B', 'S', 'O'].forEach((k, i) => { t(k, 610, 76 + i * 112, 78, '#cfe0d8'); for (let j = 0; j < (i ? 2 : 3); j++) { g.fillStyle = j < d.count[i] ? ['#5fd08b', '#ffd640', '#ff5a48'][i] : '#1d352e'; g.beginPath(); g.arc(735 + j * 88, 76 + i * 112, 31, 0, 7); g.fill(); } }); }
    board.t.needsUpdate = true;
  };
  W.cheer = s => { cheer = Math.max(cheer, s); };

  /* ── 카메라 ── */
  const cur = { p: V(0, 3, 10), l: V(0, 1, -10), f: 45 }, goal = { p: V(0, 3, 10), l: V(0, 1, -10), f: 45, k: 0 };
  let shift = null;
  /* f는 세로 화각. minW를 주면 좁은 화면에서도 목표 지점의 가로 폭이 그만큼 보이게 넓힌다. */
  W.view = (p, l, f, o = {}) => { goal.p.set(...p); goal.l.set(...l); goal.f = f; goal.k = o.k || 0; goal.minW = o.minW || 0; goal.near = o.near || .1; shift = o.shift || null; if (!goal.k) { cur.p.copy(goal.p); cur.l.copy(goal.l); cur.f = goal.f; } };
  function camera(dt) {
    const k = goal.k ? 1 - Math.exp(-goal.k * dt) : 1; cur.p.lerp(goal.p, k); cur.l.lerp(goal.l, k); cur.f += (goal.f - cur.f) * k;
    const w = innerWidth, h = innerHeight, asp = w / h; let f = cur.f;
    if (goal.minW) { const d = cur.p.distanceTo(cur.l); f = Math.max(f, 2 * Math.atan(goal.minW / 2 / d / asp) * 180 / Math.PI); }
    cam.near = goal.near > 1 ? Math.max(.1, goal.near - cur.p.distanceTo(goal.p) * 1.2) : .1; cam.fov = f; cam.aspect = asp; if (shift) cam.setViewOffset(w, h, -shift[0], -shift[1], w, h); else if (cam.view) cam.clearViewOffset(); cam.position.copy(cur.p); cam.lookAt(cur.l); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  const tmp = window.THREE && V(0, 0, 0);
  W.project = (x, y, z) => { tmp.set(x, y, z).project(cam); return { x: (tmp.x + 1) / 2 * innerWidth, y: (1 - tmp.y) / 2 * innerHeight, ok: tmp.z < 1 }; };
  W.light = (x, z, s) => { if (!sun) return; sun.target.position.set(x, 0, z); sun.position.set(x - 24, 44, z + 22); sun.target.updateMatrixWorld(); const c = sun.shadow.camera; if (c.right !== s) { c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.updateProjectionMatrix(); } };

  /* 화질: 자동이면 실제 속도를 보고 해상도와 그림자를 낮춘다 */
  function adapt(dt) {
    if (OP.save.settings.gfx !== 'auto' || document.hidden) return; slow += dt; frames++;
    if (slow > 1.6) { const f = frames / slow; if (f < 26 && ratio <= .66 && !W.shadows) W.lite = true; if (f < 40) { if (f < 24) { sun.castShadow = W.shadows = false; } if (ratio > .65) { ratio = Math.max(.65, ratio * (f < 24 ? .7 : .84)); size(); } else if (sun.castShadow) sun.castShadow = W.shadows = false; } slow = 0; frames = 0; }
  }
  function size() { ren.setPixelRatio(ratio); ren.setSize(innerWidth, innerHeight, false); }
  function loop(now) {
    requestAnimationFrame(loop); const raw = (now - last) / 1000 || 0, dt = Math.min(.05, raw); last = now; W.time += dt;
    if (W.onFrame) W.onFrame(dt);
    if (!W.draw) return;
    cheer = Math.max(0, cheer - dt); if (crowd.length) { const m = cheer > 0 && Math.floor(W.time * 6) % 2 ? crowd[2] : crowd[1]; if (crowd[0].map !== m) { crowd[0].map = m; crowd[0].emissiveMap = m; } }
    camera(dt); ren.render(scene, cam); if (W.pip) inset(); adapt(raw);
  }
  /* 화면 속 작은 확대 화면. W.pip = {p, l, f, rect: [왼쪽, 위, 너비, 높이], before, after} */
  let cam2 = null;
  function inset() {
    const q = W.pip, [x, y, w, h] = q.rect, c = cam2 || (cam2 = new T.PerspectiveCamera(34, 1, .1, 500)); c.fov = q.f; c.aspect = w / h; c.position.set(...q.p); c.lookAt(...q.l); c.updateProjectionMatrix(); if (q.before) q.before();
    const sh = ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate = false; ren.setScissorTest(true); ren.setViewport(x, innerHeight - y - h, w, h); ren.setScissor(x, innerHeight - y - h, w, h); ren.render(scene, c); ren.setScissorTest(false); ren.setViewport(0, 0, innerWidth, innerHeight); ren.shadowMap.autoUpdate = sh; if (q.after) q.after();
  }
  /* 모든 점이 화면에 들어오도록 카메라를 놓는다. tilt: 내려다보는 각도, use: 세로로 쓸 비율 */
  W.fit = (pts, { tilt, fov, use = 1, wide = 1, cut = 9 }) => {
    const a = tilt * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), tv = Math.tan(fov * Math.PI / 360), tH = tv * innerWidth / innerHeight * wide, tV = tv * use; let A = -1e9, B = 1e9, D = -1e9, E = 1e9;
    for (const [x, y, z] of pts) { const f = -y * s - z * c, u = y * c - z * s; A = Math.max(A, x - f * tH); B = Math.min(B, x + f * tH); D = Math.max(D, u - f * tV); E = Math.min(E, u + f * tV); }
    const f = Math.min((B - A) / (2 * tH), (E - D) / (2 * tV)), x = (A + B) / 2, u = (D + E) / 2, y = -f * s + u * c, z = -f * c - u * s, d = 40; let nr = 1e9; for (const q of pts) nr = Math.min(nr, -q[1] * s - q[2] * c - f); return { near: Math.max(1.1, nr - cut), p: [x, y, z], l: [x, y - s * d, z - c * d], f: fov, far: -f };
  };
  W.info = () => ren.info.render;
  W.add = o => scene.add(o); W.remove = o => scene.remove(o);
  W.snapshot = (w, h, p, l, f) => {   // 작은 화면으로 한 번 그려 이미지로 돌려준다
    const r = ren.getPixelRatio(); ren.setPixelRatio(1); ren.setSize(w, h, false); if (cam.view) cam.clearViewOffset(); cam.position.set(...p); cam.lookAt(...l); cam.near = .1; cam.fov = f; cam.aspect = w / h; cam.updateProjectionMatrix(); ren.render(scene, cam);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(ren.domElement, 0, 0); ren.setPixelRatio(r); size(); return c.toDataURL('image/jpeg', .88);
  };

  W.init = canvas => {
    if (!T) return false; const g = OP.save.settings.gfx, old = /iPad|iPhone|Android/.test(navigator.userAgent) && (navigator.hardwareConcurrency || 2) <= 2; W.high = g === 'high' || (g !== 'low' && !old);
    try { ren = new T.WebGLRenderer({ canvas, antialias: W.high, powerPreference: 'high-performance' }); } catch (e) { return false; }
    maxRatio = W.high ? 2 : 1.25; ratio = Math.min(maxRatio, devicePixelRatio || 1); if (g === 'auto') ratio = Math.min(ratio, 1.5);
    ren.outputEncoding = T.sRGBEncoding; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.05; ren.shadowMap.enabled = true; ren.shadowMap.type = W.high ? T.PCFSoftShadowMap : T.PCFShadowMap;
    scene = new T.Scene(); scene.fog = new T.Fog(0x6d7299, 130, 460); cam = new T.PerspectiveCamera(45, 1, .1, 900); W.scene = scene; W.camera = cam;
    scene.add(new T.HemisphereLight(0xaec4f0, 0x4a3a2c, .62)); sun = new T.DirectionalLight(0xffeed2, 1.12); sun.castShadow = W.shadows = g !== 'low'; sun.shadow.mapSize.set(W.high ? 2048 : 1024, W.high ? 2048 : 1024); sun.shadow.camera.near = 10; sun.shadow.camera.far = 120; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; scene.add(sun, sun.target);
    const back = new T.DirectionalLight(0x9fbcff, .38); back.position.set(30, 30, -40); scene.add(back);
    buildSky(); buildField(); buildStands(); W.light(0, -8, 14); W.board({ title: 'ONE PLAYER', sub: '한 명의 선수, 한 번의 커리어' }); size(); addEventListener('resize', size); W.ok = true; requestAnimationFrame(t => { last = t; loop(t); });
    return true;
  };
  return W;
})();
