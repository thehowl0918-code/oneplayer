/* data.js — 게임에 쓰이는 모든 고정 데이터. 밸런스 수치는 되도록 여기서만 바꾼다. */
window.OP = window.OP || {};

OP.STATS = {
  hitter: [
    { id: 'con', name: '컨택', desc: '정타 범위와 타이밍 여유' },
    { id: 'pow', name: '파워', desc: '타구 속도와 비거리' },
    { id: 'eye', name: '선구안', desc: '공의 도착 지점을 읽는 속도' },
    { id: 'run', name: '주루', desc: '내야 안타와 추가 진루' },
    { id: 'def', name: '수비', desc: '수비 범위와 포구' },
    { id: 'arm', name: '송구', desc: '송구 정확도와 강도' }
  ],
  pitcher: [
    { id: 'vel', name: '구속', desc: '공의 최고 속도' },
    { id: 'ctl', name: '제구', desc: '노린 곳에 던지는 정확도' },
    { id: 'stf', name: '구위', desc: '정타를 막는 힘' },
    { id: 'sta', name: '체력', desc: '투구를 이어 가는 능력' },
    { id: 'brk', name: '변화구', desc: '변화구가 꺾이는 정도' },
    { id: 'clt', name: '위기관리', desc: '위기 상황에서의 제구' }
  ]
};

/* mod: 초기 능력치 보정, w: 종합 능력 가중치, x·y: 포지션 선택 그림의 위치 */
OP.POSITIONS = {
  C:  { role: 'hitter', name: '포수', x: 50, y: 88, mod: { def: 3, arm: 4, run: -5, eye: 1 }, w: { con: 2, pow: 2, eye: 2, run: 1, def: 4, arm: 4 }, desc: '투수를 이끄는 안방마님. 수비와 송구가 중요합니다.' },
  '1B': { role: 'hitter', name: '1루수', x: 76, y: 55, mod: { pow: 5, run: -3, def: -1 }, w: { con: 3, pow: 5, eye: 3, run: 1, def: 2, arm: 1 }, desc: '장타를 기대받는 자리. 방망이로 말해야 합니다.' },
  '2B': { role: 'hitter', name: '2루수', x: 64, y: 40, mod: { con: 2, def: 3, pow: -3, run: 1 }, w: { con: 4, pow: 1, eye: 3, run: 3, def: 4, arm: 2 }, desc: '민첩한 내야의 연결고리. 컨택과 수비가 좋습니다.' },
  '3B': { role: 'hitter', name: '3루수', x: 24, y: 55, mod: { pow: 2, arm: 4, run: -2 }, w: { con: 3, pow: 4, eye: 2, run: 1, def: 3, arm: 4 }, desc: '강한 타구를 막는 핫코너. 어깨와 장타력이 필요합니다.' },
  SS: { role: 'hitter', name: '유격수', x: 36, y: 40, mod: { def: 4, arm: 3, pow: -4, run: 1 }, w: { con: 3, pow: 1, eye: 2, run: 3, def: 5, arm: 4 }, desc: '내야 수비의 중심. 넓은 범위를 책임집니다.' },
  LF: { role: 'hitter', name: '좌익수', x: 20, y: 22, mod: { pow: 3, con: 1, arm: -2 }, w: { con: 4, pow: 4, eye: 3, run: 2, def: 2, arm: 1 }, desc: '수비 부담이 적은 만큼 타격이 요구됩니다.' },
  CF: { role: 'hitter', name: '중견수', x: 50, y: 13, mod: { run: 5, def: 3, pow: -3 }, w: { con: 3, pow: 2, eye: 2, run: 5, def: 4, arm: 2 }, desc: '외야의 사령관. 빠른 발로 넓은 외야를 지킵니다.' },
  RF: { role: 'hitter', name: '우익수', x: 80, y: 22, mod: { arm: 4, pow: 2 }, w: { con: 3, pow: 4, eye: 2, run: 2, def: 2, arm: 4 }, desc: '강한 어깨로 3루를 노리는 주자를 묶습니다.' },
  SP: { role: 'pitcher', name: '선발투수', mod: { sta: 6, ctl: 1, vel: -1 }, w: { vel: 3, ctl: 4, stf: 3, sta: 4, brk: 3, clt: 2 }, desc: '경기를 여는 투수. 긴 이닝을 버틸 체력이 있습니다.' },
  RP: { role: 'pitcher', name: '중간계투', mod: { stf: 2, brk: 2, sta: -3 }, w: { vel: 3, ctl: 4, stf: 4, sta: 1, brk: 4, clt: 3 }, desc: '승부처를 잇는 투수. 구위와 변화구로 승부합니다.' },
  CP: { role: 'pitcher', name: '마무리투수', mod: { vel: 4, stf: 2, clt: 4, sta: -7 }, w: { vel: 4, ctl: 3, stf: 5, sta: 1, brk: 2, clt: 5 }, desc: '마지막 아웃을 책임집니다. 체력은 짧지만 공이 빠릅니다.' },
  DH: { role: 'hitter', name: '지명타자', mod: { pow: 4, con: 2 }, w: { con: 42, pow: 33, eye: 15, run: 10 }, desc: '수비 없이 방망이로만 말하는 자리입니다.' }
};

OP.STYLES = {
  hitter: [
    { id: 'contact', name: '교타자', mod: { con: 5, eye: 2, pow: -4 }, key: ['con', 'eye'], desc: '방망이에 공을 맞히는 재주가 좋다' },
    { id: 'slugger', name: '거포', mod: { pow: 6, con: -3, run: -2 }, key: ['pow'], desc: '맞으면 멀리 간다' },
    { id: 'speed', name: '호타준족', mod: { run: 5, con: 1, pow: -3 }, key: ['run', 'con'], desc: '빠른 발로 상대를 흔든다' },
    { id: 'glove', name: '수비형', mod: { def: 4, arm: 3, pow: -4 }, key: ['def', 'arm'], desc: '글러브로 먼저 기회를 얻는다' }
  ],
  pitcher: [
    { id: 'power', name: '파이어볼러', mod: { vel: 6, stf: 1, ctl: -5 }, key: ['vel', 'stf'], desc: '빠른 공 하나만은 자신 있다' },
    { id: 'control', name: '제구형', mod: { ctl: 6, clt: 1, vel: -4 }, key: ['ctl', 'clt'], desc: '원하는 곳에 던질 줄 안다' },
    { id: 'breaking', name: '기교파', mod: { brk: 6, stf: 1, vel: -4 }, key: ['brk', 'stf'], desc: '손끝 감각이 남다르다' },
    { id: 'workhorse', name: '이닝이터', mod: { sta: 5, ctl: 1, stf: -3 }, key: ['sta', 'ctl'], desc: '지치지 않고 던진다' }
  ],
  two: [
    { id: 'twopower', name: '힘의 겸업', mod: { pow: 4, vel: 4, con: -2, ctl: -3 }, key: ['pow', 'vel'], desc: '멀리 치고 빠르게 던진다' },
    { id: 'twofine', name: '정교한 겸업', mod: { con: 3, eye: 1, ctl: 4, pow: -3, vel: -3 }, key: ['con', 'ctl'], desc: '정확히 맞히고 정확히 던진다' },
    { id: 'twoathlete', name: '만능 운동선수', mod: { run: 4, sta: 4, arm: 1, brk: -2, pow: -1 }, key: ['run', 'sta', 'stf'], desc: '발과 체력으로 두 몫을 해낸다' }
  ]
};

/* speed: 포심 대비 구속, bx: 팔 쪽(+)·글러브 쪽(-) 변화(m), by: 상하 변화(m), diff: 제구 난이도 */
OP.PITCHES = {
  FF: { name: '포심 패스트볼', short: '포심', speed: 1.00, bx: 0.03, by: -0.06, diff: 0.90, desc: '가장 빠르고 곧은 공' },
  FT: { name: '투심 패스트볼', short: '투심', speed: 0.98, bx: 0.17, by: -0.18, diff: 1.00, desc: '팔 쪽으로 살짝 휘는 빠른 공' },
  SI: { name: '싱커', short: '싱커', speed: 0.96, bx: 0.20, by: -0.30, diff: 1.10, desc: '팔 쪽 아래로 가라앉는 공' },
  SL: { name: '슬라이더', short: '슬라이더', speed: 0.90, bx: -0.27, by: -0.26, diff: 1.10, desc: '글러브 쪽으로 날카롭게 꺾이는 공' },
  CU: { name: '커브', short: '커브', speed: 0.79, bx: -0.15, by: -0.66, diff: 1.20, desc: '크게 떨어지는 느린 공' },
  CH: { name: '체인지업', short: '체인지업', speed: 0.86, bx: 0.13, by: -0.36, diff: 1.10, desc: '빠른 공처럼 보이다 늦게 오는 공' },
  FO: { name: '포크볼', short: '포크', speed: 0.87, bx: 0.02, by: -0.56, diff: 1.30, desc: '타자 앞에서 뚝 떨어지는 공' },
  SP: { name: '스플리터', short: '스플리터', speed: 0.92, bx: 0.05, by: -0.40, diff: 1.25, desc: '빠르게 오다 가라앉는 공' }
};

OP.HANDS = [
  { id: 'RR', name: '우투우타', t: 'R', b: 'R' },
  { id: 'RL', name: '우투좌타', t: 'R', b: 'L' },
  { id: 'RS', name: '우투양타', t: 'R', b: 'S' },
  { id: 'LL', name: '좌투좌타', t: 'L', b: 'L' },
  { id: 'LR', name: '좌투우타', t: 'L', b: 'R' }
];

/* 가상의 고등학교. 고르면 유니폼 색이 함께 정해지고, 외형 단계에서 바꿀 수 있다. */
OP.SCHOOLS = [
  { id: 'haedot', str: { bat: 3, pow: 2, pit: -1, def: -1 }, name: '해돋고', mark: '해', main: '#d6342c', trim: '#1d2433', base: '#ffffff', motto: '일단 휘두르고 보는 공격 야구' },
  { id: 'mulgyeol', str: { bat: 1, pow: 0, pit: 1, def: 2 }, name: '물결고', mark: '물', main: '#1f6fd1', trim: '#0f2c57', base: '#ffffff', motto: '기본기를 강조하는 바닷가 학교' },
  { id: 'solbaram', str: { bat: 0, pow: -2, pit: 1, def: 5 }, name: '솔바람고', mark: '솔', main: '#1d7a4c', trim: '#143324', base: '#f6f1e2', motto: '산자락 운동장의 끈끈한 수비' },
  { id: 'saebyeok', str: { bat: -1, pow: 0, pit: 5, def: 1 }, name: '새벽고', mark: '새', main: '#5b3fa3', trim: '#251a47', base: '#e9ebf1', motto: '새벽 훈련으로 이름난 투수 명문' },
  { id: 'neoreun', str: { bat: 1, pow: 5, pit: 0, def: -2 }, name: '너른들고', mark: '들', main: '#e2801e', trim: '#3a2413', base: '#ffffff', motto: '들판에서 자란 장타자들의 학교' },
  { id: 'eunha', str: { bat: -3, pow: -2, pit: -3, def: -3 }, name: '은하고', mark: '은', main: '#23262e', trim: '#c9343f', base: '#d9dde3', motto: '창단 3년 차, 자리는 비어 있다' }
];

OP.LOOK = {
  skin: ['#f6d3b3', '#eabd95', '#d9a277', '#b97e55', '#8a5a3b'],
  hairColor: ['#1d1a1c', '#3b2a22', '#6a4630', '#a8763e', '#8b8f98'],
  color: ['#d6342c', '#e2801e', '#e9b824', '#1d7a4c', '#1f6fd1', '#0f2c57', '#5b3fa3', '#c2407e', '#23262e', '#ffffff'],
  base: ['#ffffff', '#f6f1e2', '#d9dde3', '#a9c7e6', '#23262e'],
  hair: [['short', '단정한 머리'], ['buzz', '반삭'], ['shaggy', '덥수룩'], ['long', '장발']],
  eyes: [['calm', '차분한 눈'], ['fierce', '매서운 눈'], ['smile', '웃는 눈']],
  extra: [['none', '없음'], ['eyeblack', '아이블랙'], ['glasses', '안경'], ['tape', '콧등 밴드']],
  pattern: [['plain', '무지'], ['pin', '핀스트라이프'], ['raglan', '배색 소매']]
};

OP.GROWTH = {
  early: { name: '조숙형', desc: '일찍 크지만 정점도 빨리 옵니다' },
  steady: { name: '꾸준형', desc: '기복 없이 차근차근 자랍니다' },
  late: { name: '대기만성형', desc: '늦게 피지만 오래 갑니다' }
};

/* 감독이 느낀 성장 가능성. [추정치 하한, 말] */
OP.SCOUT = [
  [86, '“이건 타고났어. 어디까지 갈지 나도 궁금하다.”'],
  [77, '“제대로 키우면 큰 무기가 되겠어.”'],
  [68, '“꾸준히 하면 제 몫은 할 거다.”'],
  [59, '“조금은 늘겠지만 기대가 크진 않아.”'],
  [-999, '“여긴 금방 벽에 부딪힐 것 같군.”']
];

OP.NAMES = {
  last: ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '홍'],
  first: ['도윤', '시우', '하준', '지호', '건우', '현우', '민재', '태양', '은찬', '승민', '재원', '동현', '우진', '준서', '한결', '성빈', '이안', '강산', '유찬', '태오']
};

OP.CREATE = { points: 10, points2: 14, maxPer: 5, rerolls: 3, min: 12, max: 50 };
OP.TRYOUT_PITCHES = 10;
