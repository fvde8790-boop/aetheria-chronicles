// ⚔️ 에테리아 연대기 — 게임 데이터 (클래스·스킬·아이템·몬스터·퀘스트·NPC·월드 좌표)
export const GAME_TITLE = '에테리아 연대기';
export const GAME_SUBTITLE = 'AETHERIA CHRONICLES';
export const SAVE_VERSION = 3;
export const MAX_LEVEL = 30;

export const WORLD = {
  size: 560,
  half: 280,
  village: { x: 0, z: 70, r: 46, name: '여명 마을', en: 'Dawn Village' },
  castle: { x: 0, z: -120, r: 62, name: '에테리아 성채', en: 'Castle Citadel' },
  forestW: { x: -140, z: 30, r: 85, name: '속삭임 숲', en: 'Whispering Forest' },
  forestE: { x: 140, z: -20, r: 78, name: '속삭임 숲', en: 'Whispering Forest' },
  ruins: { x: -130, z: 150, r: 48, name: '고대 폐허', en: 'Ancient Ruins' },
  peak: { x: -140, z: -140, r: 100, name: '화염 용의 봉우리', en: "Dragon's Peak" },
  arena: { x: -140, z: -140, r: 26 },
  spawn: { x: 0, z: 88 },
  stream: { x0: 118, amp: 5, freq: 0.045, zMin: -60, zMax: 100, width: 4.8 },
};

export const WAYPOINTS = [
  { id: 'village', name: '여명 마을', x: 8, z: 94 },
  { id: 'castle', name: '에테리아 성채', x: 0, z: -76 },
  { id: 'forest', name: '속삭임 숲', x: 106, z: -14 },
  { id: 'ruins', name: '고대 폐허', x: -130, z: 176 },
  { id: 'peak', name: '화염 용의 봉우리', x: -140, z: -115 },
];

export const RARITY = {
  common: { name: '일반', color: '#d7dde8', glow: '#9aa7b8', mult: 1.0 },
  uncommon: { name: '고급', color: '#5ee08a', glow: '#22c55e', mult: 1.25 },
  rare: { name: '희귀', color: '#4cc3ff', glow: '#0ea5e9', mult: 1.55 },
  epic: { name: '영웅', color: '#c48bff', glow: '#a855f7', mult: 1.95 },
  legendary: { name: '전설', color: '#ffc94a', glow: '#f59e0b', mult: 2.5 },
};

export const CLASSES = {
  knight: {
    id: 'knight', name: '기사', title: '철벽의 수호자', icon: '🛡️', color: '#5b9bff', accent: '#ffd66b',
    desc: '묵직한 판금 갑옷과 방패로 전열을 지키는 근접 전투의 정석. 높은 체력과 방어력으로 드래곤의 앞에서도 버틴다.',
    weaponType: 'sword', basicType: 'melee',
    stats: { hp: 170, mp: 60, atk: 15, def: 10, crit: 0.08, speed: 6.0 },
    growth: { hp: 20, mp: 5, atk: 2.8, def: 1.7 },
    startWeapon: 'iron_sword',
    skills: [
      { id: 'smash', name: '강타', icon: '🔨', mana: 10, cd: 3.5, mult: 2.3, range: 3.6, arc: 1.7, color: '#ffd66b', desc: '검을 높이 들어 내려찍어 앞의 적들을 강하게 내리친다.' },
      { id: 'charge', name: '방패 돌진', icon: '🛡️', mana: 14, cd: 6, mult: 1.6, range: 8, knock: 7, color: '#5b9bff', desc: '방패를 세우고 앞으로 돌진해 적들을 밀쳐낸다.' },
      { id: 'spin', name: '회전 베기', icon: '🌀', mana: 18, cd: 7, mult: 1.7, radius: 4.2, color: '#8bd3ff', desc: '몸을 한 바퀴 돌리며 주위 모든 적을 베어낸다.' },
      { id: 'guard', name: '성스러운 수호', icon: '✨', mana: 20, cd: 16, buff: 'guard', duration: 8, color: '#ffe9a8', desc: '8초 동안 방어력이 60% 오르고 체력을 서서히 회복한다.' },
    ],
  },
  mage: {
    id: 'mage', name: '마법사', title: '별빛의 현자', icon: '🔮', color: '#8b7bff', accent: '#66e0ff',
    desc: '사파이어 로브와 수정 지팡이로 원소의 힘을 다루는 원거리 마법사. 강력한 광역 마법으로 적을 쓸어버린다.',
    weaponType: 'staff', basicType: 'bolt',
    stats: { hp: 108, mp: 150, atk: 19, def: 4, crit: 0.12, speed: 5.7 },
    growth: { hp: 12, mp: 17, atk: 3.6, def: 0.8 },
    startWeapon: 'apprentice_staff',
    skills: [
      { id: 'fireball', name: '화염구', icon: '🔥', mana: 12, cd: 2.2, mult: 2.1, radius: 3.4, range: 30, color: '#ff8a3d', desc: '불타는 화염구를 발사해 착탄 지점에서 폭발시킨다.' },
      { id: 'frost', name: '서리 폭발', icon: '❄️', mana: 18, cd: 7, mult: 1.5, radius: 7, color: '#7fe3ff', desc: '주위에 서리 폭풍을 일으켜 적을 얼리고 느리게 만든다.' },
      { id: 'lightning', name: '번개 강타', icon: '⚡', mana: 22, cd: 6, mult: 2.7, range: 20, radius: 2.6, color: '#ffe066', desc: '가장 가까운 적의 머리 위로 거대한 벼락을 내린다.' },
      { id: 'barrier', name: '마나 보호막', icon: '🔵', mana: 20, cd: 15, buff: 'barrier', duration: 8, color: '#7fb4ff', desc: '8초 동안 마나로 피해를 대신 흡수하는 보호막을 두른다.' },
    ],
  },
  archer: {
    id: 'archer', name: '궁수', title: '바람의 사냥꾼', icon: '🏹', color: '#38d39f', accent: '#d9ff7a',
    desc: '에메랄드 망토를 두르고 바람을 가르는 명사수. 빠른 기동과 높은 치명타 확률로 원거리에서 적을 꿰뚫는다.',
    weaponType: 'bow', basicType: 'arrow',
    stats: { hp: 124, mp: 92, atk: 17, def: 6, crit: 0.22, speed: 6.5 },
    growth: { hp: 14, mp: 9, atk: 3.1, def: 1.0 },
    startWeapon: 'hunter_bow',
    skills: [
      { id: 'pierce', name: '관통 화살', icon: '🎯', mana: 10, cd: 2.4, mult: 2.3, range: 34, color: '#6bffb0', desc: '바람을 가르는 화살을 쏘아 일직선의 적을 모두 꿰뚫는다.' },
      { id: 'fan', name: '부채꼴 사격', icon: '🪶', mana: 16, cd: 5, mult: 0.95, count: 5, spread: 0.5, range: 26, color: '#d9ff7a', desc: '부채꼴로 다섯 발의 화살을 한꺼번에 퍼붓는다.' },
      { id: 'leap', name: '도약 사격', icon: '🦅', mana: 14, cd: 6, mult: 1.9, range: 26, color: '#9bffcf', desc: '뒤로 뛰어오르며 관통력 높은 화살을 쏜다.' },
      { id: 'storm', name: '폭풍 화살', icon: '🌪️', mana: 24, cd: 12, mult: 0.75, count: 12, radius: 6.5, range: 30, color: '#a3ff8a', desc: '하늘에서 화살의 폭풍을 불러내 넓은 범위를 뒤덮는다.' },
    ],
  },
};

export const ENEMIES = {
  slime: { id: 'slime', name: '초원 슬라임', hp: 46, atk: 7, def: 0, speed: 2.7, xp: 16, gold: 6, aggro: 11, radius: 0.75, attackRange: 1.7, attackCd: 1.6, windup: 0.45, height: 0.9, color: '#59e07a' },
  goblin: { id: 'goblin', name: '고블린 정찰병', hp: 78, atk: 11, def: 1, speed: 4.8, xp: 28, gold: 10, aggro: 17, radius: 0.65, attackRange: 2.0, attackCd: 1.3, windup: 0.4, height: 1.25, color: '#7cc25a' },
  skeleton: { id: 'skeleton', name: '해골 기사', hp: 118, atk: 17, def: 3, speed: 3.7, xp: 46, gold: 16, aggro: 17, radius: 0.7, attackRange: 2.3, attackCd: 1.5, windup: 0.55, height: 1.85, color: '#e6e1cf' },
  golem: { id: 'golem', name: '스톤 골렘', hp: 280, atk: 28, def: 9, speed: 2.3, xp: 95, gold: 34, aggro: 15, radius: 1.5, attackRange: 3.2, attackCd: 2.4, windup: 0.9, height: 2.7, color: '#8d8a86' },
  dragon: { id: 'dragon', name: '거대 화염 드래곤 이그니스', hp: 2600, atk: 36, def: 7, speed: 5.2, xp: 1100, gold: 520, aggro: 46, radius: 3.4, attackRange: 6.5, attackCd: 1.5, windup: 0.7, height: 6.5, color: '#ff5a2b' },
};

export const ITEMS = {
  // 기사 무기
  iron_sword: { id: 'iron_sword', name: '견습 기사의 철검', slot: 'weapon', cls: 'knight', rarity: 'common', atk: 6, def: 0, hp: 0, crit: 0, price: 0, icon: '🗡️', desc: '여명 수비대가 처음 쥐는 단단한 철검.' },
  steel_blade: { id: 'steel_blade', name: '강철 장검', slot: 'weapon', cls: 'knight', rarity: 'uncommon', atk: 13, def: 0, hp: 0, crit: 0.02, price: 260, icon: '⚔️', desc: '가렌이 벼려낸 날카로운 강철 장검.' },
  knight_breaker: { id: 'knight_breaker', name: '성채의 파수검', slot: 'weapon', cls: 'knight', rarity: 'rare', atk: 22, def: 2, hp: 10, crit: 0.04, price: 620, icon: '⚔️', desc: '에테리아 성채 기사단이 쓰던 의식용 장검.' },
  ruin_blade: { id: 'ruin_blade', name: '폐허의 룬 블레이드', slot: 'weapon', cls: 'knight', rarity: 'epic', atk: 34, def: 3, hp: 20, crit: 0.08, price: 0, icon: '🗡️', desc: '고대 룬이 흐르는 검. 폐허의 각인으로 깨어난다.' },
  dawnbringer: { id: 'dawnbringer', name: '여명의 심판', slot: 'weapon', cls: 'knight', rarity: 'legendary', atk: 48, def: 5, hp: 40, crit: 0.12, price: 0, icon: '🌟', desc: '드래곤의 심장에서 태어난 전설의 성검.' },
  // 마법사 무기
  apprentice_staff: { id: 'apprentice_staff', name: '견습 마법사의 지팡이', slot: 'weapon', cls: 'mage', rarity: 'common', atk: 7, def: 0, hp: 0, crit: 0, price: 0, icon: '🪄', desc: '수정 구슬이 깜빡이는 나무 지팡이.' },
  sapphire_staff: { id: 'sapphire_staff', name: '사파이어 스태프', slot: 'weapon', cls: 'mage', rarity: 'uncommon', atk: 15, def: 0, hp: 0, crit: 0.02, price: 260, icon: '🔮', desc: '푸른 사파이어가 마나를 모아준다.' },
  ember_staff: { id: 'ember_staff', name: '화염의 엠버 스태프', slot: 'weapon', cls: 'mage', rarity: 'rare', atk: 25, def: 1, hp: 0, crit: 0.04, price: 620, icon: '🔮', desc: '불씨가 타오르는 지팡이.' },
  ruin_staff: { id: 'ruin_staff', name: '폐허의 룬 스태프', slot: 'weapon', cls: 'mage', rarity: 'epic', atk: 37, def: 2, hp: 15, crit: 0.08, price: 0, icon: '🪄', desc: '고대 룬이 흐르는 전설의 지팡이.' },
  starfall_staff: { id: 'starfall_staff', name: '별의 추락', slot: 'weapon', cls: 'mage', rarity: 'legendary', atk: 52, def: 4, hp: 30, crit: 0.12, price: 0, icon: '🌟', desc: '별이 떨어지는 순간을 담은 전설의 지팡이.' },
  // 궁수 무기
  hunter_bow: { id: 'hunter_bow', name: '사냥꾼의 단궁', slot: 'weapon', cls: 'archer', rarity: 'common', atk: 6, def: 0, hp: 0, crit: 0.02, price: 0, icon: '🏹', desc: '숲의 사냥꾼이 쓰는 가벼운 단궁.' },
  yew_longbow: { id: 'yew_longbow', name: '주목 장궁', slot: 'weapon', cls: 'archer', rarity: 'uncommon', atk: 13, def: 0, hp: 0, crit: 0.04, price: 260, icon: '🏹', desc: '탄력 좋은 주목으로 만든 장궁.' },
  storm_recurve: { id: 'storm_recurve', name: '폭풍의 리커브 보우', slot: 'weapon', cls: 'archer', rarity: 'rare', atk: 22, def: 0, hp: 5, crit: 0.07, price: 620, icon: '🏹', desc: '바람을 가르는 리커브 활.' },
  ruin_bow: { id: 'ruin_bow', name: '폐허의 룬 보우', slot: 'weapon', cls: 'archer', rarity: 'epic', atk: 34, def: 2, hp: 15, crit: 0.1, price: 0, icon: '🏹', desc: '고대 룬이 흐르는 활.' },
  skypiercer: { id: 'skypiercer', name: '하늘을 꿰뚫는 활', slot: 'weapon', cls: 'archer', rarity: 'legendary', atk: 48, def: 3, hp: 30, crit: 0.16, price: 0, icon: '🌟', desc: '드래곤의 비늘을 뚫은 전설의 활.' },
  // 방어구 (공용)
  cloth_tunic: { id: 'cloth_tunic', name: '여행자의 천 튜닉', slot: 'armor', cls: 'any', rarity: 'common', atk: 0, def: 3, hp: 12, crit: 0, price: 0, icon: '👕', desc: '편안한 여행용 옷.' },
  leather_armor: { id: 'leather_armor', name: '단단한 가죽 갑옷', slot: 'armor', cls: 'any', rarity: 'uncommon', atk: 0, def: 7, hp: 28, crit: 0, price: 220, icon: '🧥', desc: '숙련된 가죽 장인의 갑옷.' },
  chainmail: { id: 'chainmail', name: '미스릴 사슬 갑옷', slot: 'armor', cls: 'any', rarity: 'rare', atk: 0, def: 12, hp: 50, crit: 0, price: 540, icon: '🛡️', desc: '가볍고 질긴 사슬 갑옷.' },
  runic_plate: { id: 'runic_plate', name: '룬 각인의 판금 갑옷', slot: 'armor', cls: 'any', rarity: 'epic', atk: 2, def: 18, hp: 90, crit: 0, price: 0, icon: '🛡️', desc: '폐허의 룬이 새겨진 판금 갑옷.' },
  dragon_plate: { id: 'dragon_plate', name: '용비늘 판금 갑옷', slot: 'armor', cls: 'any', rarity: 'legendary', atk: 3, def: 26, hp: 150, crit: 0.03, price: 0, icon: '🐉', desc: '이그니스의 비늘로 벼려낸 갑옷.' },
  // 장신구
  copper_ring: { id: 'copper_ring', name: '구리 반지', slot: 'accessory', cls: 'any', rarity: 'common', atk: 1, def: 0, hp: 8, crit: 0.01, price: 80, icon: '💍', desc: '소박한 구리 반지.' },
  emerald_amulet: { id: 'emerald_amulet', name: '에메랄드 목걸이', slot: 'accessory', cls: 'any', rarity: 'uncommon', atk: 3, def: 1, hp: 20, crit: 0.03, price: 240, icon: '📿', desc: '숲의 기운이 깃든 목걸이.' },
  dragon_fang: { id: 'dragon_fang', name: '드래곤의 송곳니', slot: 'accessory', cls: 'any', rarity: 'epic', atk: 8, def: 2, hp: 30, crit: 0.06, price: 0, icon: '🦷', desc: '이그니스의 송곳니. 뜨거운 기운이 느껴진다.' },
  aether_sigil: { id: 'aether_sigil', name: '에테르의 인장', slot: 'accessory', cls: 'any', rarity: 'legendary', atk: 12, def: 4, hp: 60, crit: 0.08, price: 0, icon: '🔱', desc: '에테리아의 근원이 담긴 인장.' },
  // 소모품
  potion_hp: { id: 'potion_hp', name: '체력 회복 물약', slot: 'consumable', rarity: 'common', price: 25, icon: '🧪', desc: '체력을 45% 회복한다.' },
  potion_mp: { id: 'potion_mp', name: '마나 회복 물약', slot: 'consumable', rarity: 'common', price: 30, icon: '💧', desc: '마나를 50% 회복한다.' },
};

export const SHOP_STOCK = {
  merchant: ['potion_hp', 'potion_mp', 'leather_armor', 'emerald_amulet', 'copper_ring'],
  blacksmith: {
    knight: ['steel_blade', 'knight_breaker', 'chainmail'],
    mage: ['sapphire_staff', 'ember_staff', 'chainmail'],
    archer: ['yew_longbow', 'storm_recurve', 'chainmail'],
  },
};

export const QUESTS = {
  main: [
    { id: 'm0', title: '여명의 부름', desc: '여명 마을 광장의 엘더 아서를 만나 이야기를 들어보세요.', type: 'talk', target: 'arthur', count: 1, reward: { xp: 60, gold: 40 } },
    { id: 'm1', title: '숲의 위협', desc: '속삭임 숲으로 향해 고블린 정찰병을 6마리 처치하세요.', type: 'kill', target: 'goblin', count: 6, reward: { xp: 170, gold: 100 } },
    { id: 'm2', title: '고대 유적의 각인', desc: '남서쪽 고대 폐허 깊은 곳의 룬 오벨리스크를 조사해 각인을 되찾으세요.', type: 'interact', target: 'obelisk', count: 1, reward: { xp: 320, gold: 200, item: { knight: 'ruin_blade', mage: 'ruin_staff', archer: 'ruin_bow' } } },
    { id: 'm3', title: '화염의 주인 이그니스', desc: '북서쪽 화염 용의 봉우리에서 거대 화염 드래곤 이그니스를 쓰러뜨리세요.', type: 'boss', target: 'dragon', count: 1, reward: { xp: 1200, gold: 700, item: { knight: 'dawnbringer', mage: 'starfall_staff', archer: 'skypiercer' } } },
    { id: 'm4', title: '에테리아의 수호자', desc: '이그니스를 물리치고 에테리아에 평화가 찾아왔습니다. 자유롭게 모험을 즐기세요!', type: 'done', target: '', count: 1, reward: {} },
  ],
  side: [
    { id: 's_slime', giver: 'rina', title: '상단의 부탁', desc: '여명 마을 언덕의 초원 슬라임 8마리를 처치해 주세요.', type: 'kill', target: 'slime', count: 8, reward: { xp: 100, gold: 70 }, repeatable: true },
    { id: 's_golem', giver: 'garen', title: '강철의 시험', desc: '화염 용의 봉우리 아래의 스톤 골렘 2마리를 처치해 주세요.', type: 'kill', target: 'golem', count: 2, reward: { xp: 240, gold: 160 }, repeatable: true },
    { id: 's_skeleton', giver: 'sera', title: '폐허의 해골', desc: '고대 폐허를 떠도는 해골 기사 4마리를 처치해 주세요.', type: 'kill', target: 'skeleton', count: 4, reward: { xp: 180, gold: 120 }, repeatable: true },
  ],
};

export const NPCS = [
  { id: 'arthur', name: '엘더 아서', role: '마을 원로', x: 5, z: 62, rot: 0.2, look: 'elder', color: '#7a5c3a', quest: 'm0',
    lines: {
      greet: ['여명 마을에 온 것을 환영하네, 젊은 모험가여.', '에테리아의 운명이 어깨에 내려앉았구나.'],
      m0: ['이그니스의 그림자가 다시 봉우리 위에서 꿈틀대고 있네. 먼저 속삭임 숲의 고블린들이 마을을 위협하고 있다네. 그들을 쫓아내 주겠나?'],
      m1: ['속삭임 숲은 서쪽과 동쪽 모두에 펼쳐져 있네. 고블린 정찰병들을 조심하게.'],
      m2: ['고대 폐허의 룬 오벨리스크가 깨어나면 이그니스를 깨울 힘도 찾을 수 있을 것이네.'],
      m3: ['봉우리에 오르는 길은 험하네. 장비를 갖추고, 물약을 넉넉히 챙기게.'],
      done: ['자네 덕분에 에테리아에 다시 새벽이 밝았네. 고맙네, 수호자여.'],
    } },
  { id: 'garen', name: '대장장이 가렌', role: '대장장이', x: -14, z: 74, rot: 1.2, look: 'smith', color: '#5a4632', quest: 's_golem',
    lines: {
      greet: ['불꽃 앞에서 멈춰 서지 마, 뜨거워!', '검은 직접 손으로 벼려야 제맛이지.'],
      shop: ['필요한 장비가 있으면 말해. 강화도 해줄 수 있어!'],
      active: ['스톤 골렘은 화염 용의 봉우리 아래에 있어. 단단하니 강타나 마법으로 부숴야 해.'],
    } },
  { id: 'rina', name: '상인 리나', role: '잡화 상인', x: 14, z: 76, rot: -1.2, look: 'merchant', color: '#7b3f8f', quest: 's_slime',
    lines: {
      greet: ['어서 오세요! 모험엔 준비성!', '물약도 장비도 여기 다 있어요.'],
      shop: ['싸고 좋은 물건만 모셨어요. 구경하세요!'],
      active: ['슬라임 젤리는 상처 회복제 재료로 인기가 많아요. 부탁해요!'],
    } },
  { id: 'sera', name: '길드장 세라', role: '모험자 길드장', x: 0, z: 50, rot: 0, look: 'leader', color: '#2f4a6e', quest: 's_skeleton',
    lines: {
      greet: ['에테리아 모험자 길드에 온 걸 환영한다.', '기록을 남기는 자만이 전설이 된다.'],
      active: ['해골 기사들은 고대 폐허를 배회한다. 폐허의 룬 오벨리스크에서 멀지 않다.'],
    } },
];

export const ENEMY_SPAWNS = [
  // 초원 슬라임 — 마을 주변 언덕과 평원
  ...[[38, 108], [-42, 116], [56, 60], [-58, 58], [24, 140], [-20, 132], [70, 104], [-76, 100], [86, 40], [-88, 20], [30, 20], [-36, 14], [10, 158], [64, 150]]
    .map(([x, z]) => ({ type: 'slime', x, z })),
  // 고블린 — 속삭임 숲 (서쪽·동쪽)
  ...[[-96, 36], [-112, 58], [-128, 22], [-148, 44], [-160, 10], [-136, -8], [-104, -6], [-170, 60], [128, -28], [144, -6], [118, -42], [154, -38], [100, -22], [162, 12], [92, 6]]
    .map(([x, z]) => ({ type: 'goblin', x, z })),
  // 해골 기사 — 고대 폐허
  ...[[-108, 138], [-122, 128], [-146, 132], [-156, 154], [-112, 162], [-134, 118], [-150, 170], [-100, 152]]
    .map(([x, z]) => ({ type: 'skeleton', x, z })),
  // 스톤 골렘 — 봉우리 아래
  ...[[-96, -104], [-70, -138], [-104, -168], [-176, -118], [-166, -90]]
    .map(([x, z]) => ({ type: 'golem', x, z })),
];

export const BOSS_SPAWN = { type: 'dragon', x: -140, z: -140 };

export const BIOME_TITLES = {
  village: { name: '여명 마을', sub: 'Dawn Village', bgm: 'village' },
  castle: { name: '에테리아 성채', sub: 'Castle Citadel', bgm: 'castle' },
  forest: { name: '속삭임 숲', sub: 'Whispering Forest', bgm: 'forest' },
  ruins: { name: '고대 폐허', sub: 'Ancient Ruins', bgm: 'ruins' },
  peak: { name: '화염 용의 봉우리', sub: "Dragon's Peak", bgm: 'peak' },
  plains: { name: '에테리아 초원', sub: 'Aetheria Plains', bgm: 'plains' },
};
