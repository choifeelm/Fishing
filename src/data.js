/* =========================================================
   data.js — 게임 정적 데이터 (등급 / 아이템 / 몬스터 / 카드 / 낚시터)
   ========================================================= */
window.FG = window.FG || {};
(function (FG) {
  'use strict';

  /* ---------- 등급 ---------- */
  const RARITY = {
    common: { id: 'common', name: '일반',  color: '#c8c8c8', mult: 1.00, weight: 1000, affixes: 0, priceMult: 1.0 },
    magic:  { id: 'magic',  name: '마법',  color: '#6f9fff', mult: 1.22, weight: 460,  affixes: 1, priceMult: 1.8 },
    rare:   { id: 'rare',   name: '희귀',  color: '#ffd75e', mult: 1.50, weight: 190,  affixes: 2, priceMult: 3.2 },
    epic:   { id: 'epic',   name: '영웅',  color: '#c46bff', mult: 1.90, weight: 72,   affixes: 3, priceMult: 6.0 },
    legend: { id: 'legend', name: '전설',  color: '#ff8a3d', mult: 2.45, weight: 22,   affixes: 4, priceMult: 12.0 },
    mythic: { id: 'mythic', name: '신화',  color: '#7bffcf', mult: 3.20, weight: 4,    affixes: 5, priceMult: 26.0 }
  };
  const RARITY_ORDER = ['common', 'magic', 'rare', 'epic', 'legend', 'mythic'];

  /* ---------- 스탯 정의 ---------- */
  const STATS = {
    fishPower:   { name: '낚시력',      fmt: v => '+' + v,        hint: '릴링 진행 속도 증가' },
    control:     { name: '조작력',      fmt: v => '+' + v,        hint: '릴링 구역 이동이 정밀해짐' },
    tensionMax:  { name: '최대 장력',   fmt: v => '+' + v,        hint: '줄이 끊어지기까지 여유' },
    rarityBonus: { name: '등급 보정',   fmt: v => '+' + v,        hint: '높은 등급이 낚일 확률' },
    monsterRate: { name: '몬스터 확률', fmt: v => '+' + v + '%',  hint: '몬스터가 낚일 확률' },
    biteSpeed:   { name: '입질 속도',   fmt: v => '+' + v + '%',  hint: '입질까지 대기 시간 감소' },
    luck:        { name: '행운',        fmt: v => '+' + v,        hint: '전리품 개수와 품질 증가' },
    maxHp:       { name: '최대 체력',   fmt: v => '+' + v,        hint: '전투 체력' },
    atk:         { name: '공격력',      fmt: v => '+' + v,        hint: '공격 카드 피해량 증가' },
    block:       { name: '방어',        fmt: v => '+' + v,        hint: '전투 시작 시 방어도' },
    salvage:     { name: '분해 효율',   fmt: v => '+' + v,        hint: '분해 시 재료 수량 증가' }
  };

  /* ---------- 접사(디아블로식 랜덤 옵션) ---------- */
  const AFFIXES = [
    { k: 'luck',        pre: '행운의',   range: [1, 3] },
    { k: 'maxHp',       pre: '단단한',   range: [3, 12] },
    { k: 'atk',         pre: '예리한',   range: [1, 3] },
    { k: 'fishPower',   pre: '강력한',   range: [1, 4] },
    { k: 'control',     pre: '정밀한',   range: [1, 4] },
    { k: 'tensionMax',  pre: '질긴',     range: [4, 14] },
    { k: 'rarityBonus', pre: '심연의',   range: [1, 2] },
    { k: 'monsterRate', pre: '사냥꾼의', range: [3, 10] },
    { k: 'biteSpeed',   pre: '유혹적인', range: [4, 14] },
    { k: 'block',       pre: '수호의',   range: [1, 4] },
    { k: 'salvage',     pre: '해체자의', range: [1, 3] }
  ];

  /* ---------- 장비 슬롯 ---------- */
  const SLOTS = [
    { id: 'rod',     name: '낚싯대', icon: '🎣' },
    { id: 'reel',    name: '릴',     icon: '🎡' },
    { id: 'lure',    name: '루어',   icon: '🪝' },
    { id: 'bait',    name: '생먹이', icon: '🪱' },
    { id: 'hat',     name: '모자',   icon: '👒' },
    { id: 'outfit',  name: '의상',   icon: '🧥' },
    { id: 'weapon',  name: '무기',   icon: '🔱' },
    { id: 'knife',   name: '칼',     icon: '🔪' }
  ];

  /* ---------- 아이템 정의 ----------
     base: 등급/티어로 스케일되는 기본 스탯
     w/h : 인벤토리 점유 칸 (디아블로식)
  ------------------------------------ */
  const ITEMS = {};
  function def(o) { ITEMS[o.id] = o; return o; }

  // ===== 낚싯대 =====
  def({ id:'rod_bamboo',  name:'대나무 낚싯대', type:'rod',  icon:'🎣', w:1,h:3, tier:1, price:60,
        base:{ fishPower:6,  tensionMax:0 },  flavor:'마을 노인이 쓰던 낡은 대나무 장대.' });
  def({ id:'rod_steel',   name:'강철 낚싯대',   type:'rod',  icon:'🎣', w:1,h:3, tier:2, price:220,
        base:{ fishPower:10, tensionMax:6 },  flavor:'무겁지만 큰 놈을 버텨낸다.' });
  def({ id:'rod_deep',    name:'심해 낚싯대',   type:'rod',  icon:'🎣', w:1,h:4, tier:3, price:700,
        base:{ fishPower:15, tensionMax:12, rarityBonus:1 }, flavor:'깊은 곳에서 건져 올린 뼈로 만들었다.' });
  def({ id:'rod_dragon',  name:'용골 낚싯대',   type:'rod',  icon:'🎣', w:1,h:4, tier:4, price:2100,
        base:{ fishPower:22, tensionMax:20, rarityBonus:2 }, flavor:'해룡의 등뼈. 아직 미약하게 떨린다.' });
  def({ id:'rod_abyss',   name:'심연의 촉수대', type:'rod',  icon:'🎣', w:1,h:4, tier:5, price:6000,
        base:{ fishPower:30, tensionMax:28, rarityBonus:3, monsterRate:8 }, flavor:'스스로 움직여 미끼를 던진다.' });

  // ===== 릴 =====
  def({ id:'reel_wood',   name:'목제 릴',   type:'reel', icon:'🎡', w:2,h:2, tier:1, price:55,
        base:{ control:6,  tensionMax:4 }, flavor:'삐걱거리지만 제 몫은 한다.' });
  def({ id:'reel_brass',  name:'황동 릴',   type:'reel', icon:'🎡', w:2,h:2, tier:2, price:200,
        base:{ control:10, tensionMax:10 }, flavor:'매끄러운 회전.' });
  def({ id:'reel_precise',name:'정밀 릴',   type:'reel', icon:'🎡', w:2,h:2, tier:3, price:640,
        base:{ control:15, tensionMax:16, fishPower:3 }, flavor:'톱니 하나까지 계산되어 있다.' });
  def({ id:'reel_abyss',  name:'심연 릴',   type:'reel', icon:'🎡', w:2,h:2, tier:4, price:1900,
        base:{ control:21, tensionMax:24, fishPower:6 }, flavor:'감을 때마다 낮은 울음소리가 난다.' });

  // ===== 루어 =====
  def({ id:'lure_feather',name:'깃털 루어',   type:'lure', icon:'🪶', w:1,h:1, tier:1, price:40,
        base:{ rarityBonus:1, monsterRate:6 }, flavor:'가벼워 멀리 날아간다.' });
  def({ id:'lure_jig',    name:'금속 지그',   type:'lure', icon:'🪝', w:1,h:1, tier:2, price:150,
        base:{ rarityBonus:2, monsterRate:12 }, flavor:'번쩍이며 시선을 끈다.' });
  def({ id:'lure_glow',   name:'형광 웜',     type:'lure', icon:'🟢', w:1,h:1, tier:3, price:480,
        base:{ rarityBonus:3, monsterRate:18, luck:2 }, flavor:'어둠 속에서 스스로 빛난다.' });
  def({ id:'lure_rune',   name:'룬각 루어',   type:'lure', icon:'🔷', w:1,h:2, tier:4, price:1500,
        base:{ rarityBonus:5, monsterRate:25, luck:4 }, flavor:'새겨진 문자가 물속에서 읽힌다.' });
  def({ id:'lure_eye',    name:'심연의 눈',   type:'lure', icon:'👁️', w:1,h:1, tier:5, price:4400,
        base:{ rarityBonus:7, monsterRate:34, luck:6 }, flavor:'그것이 당신을 낚고 있는지도 모른다.' });

  // ===== 생먹이 =====
  def({ id:'bait_worm',   name:'지렁이',       type:'bait', icon:'🪱', w:1,h:1, tier:1, price:25,
        base:{ biteSpeed:10 }, flavor:'가장 정직한 미끼.' });
  def({ id:'bait_shrimp', name:'새우',         type:'bait', icon:'🦐', w:1,h:1, tier:2, price:95,
        base:{ biteSpeed:20, luck:1 }, flavor:'향이 멀리 퍼진다.' });
  def({ id:'bait_fry',    name:'은어 치어',    type:'bait', icon:'🐠', w:1,h:1, tier:3, price:320,
        base:{ biteSpeed:30, monsterRate:8 }, flavor:'큰 놈은 작은 놈을 노린다.' });
  def({ id:'bait_krill',  name:'발광 크릴',    type:'bait', icon:'✨', w:1,h:1, tier:4, price:1000,
        base:{ biteSpeed:42, monsterRate:14, luck:3 }, flavor:'한 줌으로 무리를 부른다.' });

  // ===== 모자 =====
  def({ id:'hat_straw',   name:'밀짚모자',     type:'hat', icon:'👒', w:2,h:2, tier:1, price:50,
        base:{ luck:2 }, flavor:'햇볕을 막아준다.' });
  def({ id:'hat_rain',    name:'어부 방수모',  type:'hat', icon:'🧢', w:2,h:2, tier:2, price:190,
        base:{ luck:4, maxHp:4 }, flavor:'폭풍에도 벗겨지지 않는다.' });
  def({ id:'hat_captain', name:'선장 모자',    type:'hat', icon:'🎩', w:2,h:2, tier:3, price:600,
        base:{ luck:7, maxHp:8, biteSpeed:6 }, flavor:'바다는 계급을 존중한다.' });
  def({ id:'hat_dragon',  name:'해룡 투구',    type:'hat', icon:'⛑️', w:2,h:2, tier:4, price:1800,
        base:{ luck:11, maxHp:16, rarityBonus:1 }, flavor:'비늘이 아직 차갑다.' });

  // ===== 의상 =====
  def({ id:'out_vest',    name:'낡은 조끼',    type:'outfit', icon:'🦺', w:2,h:3, tier:1, price:60,
        base:{ maxHp:8,  block:1 }, flavor:'주머니가 많다.' });
  def({ id:'out_suit',    name:'방수 슈트',    type:'outfit', icon:'🧥', w:2,h:3, tier:2, price:230,
        base:{ maxHp:16, block:3 }, flavor:'차가운 물을 막아준다.' });
  def({ id:'out_scale',   name:'비늘 갑옷',    type:'outfit', icon:'🐊', w:2,h:3, tier:3, price:720,
        base:{ maxHp:28, block:5, atk:1 }, flavor:'괴물의 비늘을 꿰어 만들었다.' });
  def({ id:'out_diver',   name:'심해 잠수복',  type:'outfit', icon:'🤿', w:2,h:3, tier:4, price:2200,
        base:{ maxHp:44, block:8, atk:2 }, flavor:'압력을 견디도록 설계되었다.' });

  // ===== 무기 =====
  def({ id:'wep_harpoon', name:'작살',         type:'weapon', icon:'🔱', w:1,h:4, tier:1, price:70,
        base:{ atk:2 }, flavor:'찌르는 것 하나는 확실하다.' });
  def({ id:'wep_trident', name:'삼지창',       type:'weapon', icon:'🔱', w:2,h:4, tier:2, price:260,
        base:{ atk:4, block:1 }, flavor:'파도를 가르는 세 갈래.' });
  def({ id:'wep_wave',    name:'파도검',       type:'weapon', icon:'⚔️', w:1,h:4, tier:3, price:820,
        base:{ atk:7, block:2 }, flavor:'휘두르면 물결 소리가 난다.' });
  def({ id:'wep_abyss',   name:'심연의 대검',  type:'weapon', icon:'🗡️', w:2,h:4, tier:4, price:2400,
        base:{ atk:11, block:3, maxHp:6 }, flavor:'무게가 아니라 깊이가 무섭다.' });

  // ===== 칼 (분해 도구) =====
  def({ id:'knife_small', name:'손질칼',       type:'knife', icon:'🔪', w:1,h:2, tier:1, price:45,
        base:{ salvage:2 }, flavor:'비늘을 벗기기 좋다.' });
  def({ id:'knife_sashimi',name:'회칼',        type:'knife', icon:'🔪', w:1,h:3, tier:2, price:180,
        base:{ salvage:4, atk:1 }, flavor:'단 한 번에 결을 가른다.' });
  def({ id:'knife_cleaver',name:'해체용 클리버',type:'knife', icon:'🪓', w:2,h:2, tier:3, price:560,
        base:{ salvage:7, atk:2 }, flavor:'뼈째 내려친다.' });
  def({ id:'knife_rune',  name:'룬각 단도',    type:'knife', icon:'🗡️', w:1,h:2, tier:4, price:1700,
        base:{ salvage:11, atk:3, luck:2 }, flavor:'정수를 상하게 하지 않고 꺼낸다.' });

  // ===== 소비 아이템 (포션) =====
  function potion(o) { o.type = 'consumable'; o.w = o.w||1; o.h = o.h||1; o.stack = 9; return def(o); }
  potion({ id:'pot_hp_s',  name:'소형 회복 포션', icon:'🧪', tier:1, price:35,
           use:{ k:'heal', v:12 }, inBattle:true, flavor:'약초 맛이 난다.' });
  potion({ id:'pot_hp_m',  name:'중형 회복 포션', icon:'⚗️', tier:2, price:90,
           use:{ k:'heal', v:28 }, inBattle:true, flavor:'따뜻하게 퍼진다.' });
  potion({ id:'pot_hp_l',  name:'대형 회복 포션', icon:'🫙', tier:3, price:210,
           use:{ k:'heal', v:60 }, inBattle:true, flavor:'상처가 눈에 보이게 닫힌다.' });
  potion({ id:'pot_str',   name:'힘의 물약',      icon:'🍶', tier:2, price:150,
           use:{ k:'strength', v:3 }, inBattle:true, flavor:'팔이 저릿하다.' });
  potion({ id:'pot_block', name:'방어 물약',      icon:'🛡️', tier:2, price:130,
           use:{ k:'block', v:14 }, inBattle:true, flavor:'피부가 굳는다.' });
  potion({ id:'pot_draw',  name:'집중 물약',      icon:'🫗', tier:2, price:140,
           use:{ k:'draw', v:3 }, inBattle:true, flavor:'세상이 느려진다.' });
  potion({ id:'pot_luck',  name:'행운의 물약',    icon:'🍀', tier:2, price:170,
           use:{ k:'luckBuff', v:8 }, inBattle:false, flavor:'다음 5회 캐스팅에 행운 +8.' });
  potion({ id:'pot_lure',  name:'유혹의 향유',    icon:'🌊', tier:3, price:260,
           use:{ k:'rarityBuff', v:3 }, inBattle:false, flavor:'다음 5회 캐스팅에 등급 보정 +3.' });

  // ===== 재료 =====
  function mat(o) { o.type = 'material'; o.w = 1; o.h = 1; o.stack = 99; return def(o); }
  mat({ id:'mat_scale',  name:'비늘',        icon:'🐚', tier:1, price:8,  flavor:'흔하지만 쓸모가 많다.' });
  mat({ id:'mat_tooth',  name:'이빨',        icon:'🦷', tier:1, price:12, flavor:'날카롭게 갈면 바늘이 된다.' });
  mat({ id:'mat_fin',    name:'지느러미',    icon:'🪶', tier:2, price:22, flavor:'질기고 탄력 있다.' });
  mat({ id:'mat_eye',    name:'괴물 눈알',   icon:'👁️', tier:2, price:34, flavor:'아직 무언가를 보고 있다.' });
  mat({ id:'mat_essence',name:'심해 정수',   icon:'💧', tier:3, price:70, flavor:'손바닥에서 차갑게 맥동한다.' });
  mat({ id:'mat_rune',   name:'룬 조각',     icon:'🔹', tier:4, price:150, flavor:'읽으면 머리가 아프다.' });
  mat({ id:'mat_core',   name:'심연의 핵',   icon:'🔮', tier:5, price:340, flavor:'세계의 밑바닥에서 나온 것.' });

  // ===== 잡동사니 =====
  def({ id:'junk_boot',  name:'낡은 장화',   type:'material', icon:'🥾', w:2,h:2, tier:1, price:5, stack:9, flavor:'누군가의 왼발.' });
  def({ id:'junk_can',   name:'빈 깡통',     type:'material', icon:'🥫', w:1,h:1, tier:1, price:3, stack:9, flavor:'라벨이 벗겨져 있다.' });
  def({ id:'junk_weed',  name:'해초 뭉치',   type:'material', icon:'🌿', w:1,h:2, tier:1, price:4, stack:9, flavor:'비린내가 심하다.' });

  /* ---------- 몬스터 ---------- */
  const MONSTERS = [
    // tier 1
    { id:'m_slime_carp', name:'점액 잉어',  icon:'🐟', tier:1, hp:26, atk:6, gold:[10,18], xp:12,
      salvage:['mat_scale','mat_scale','mat_tooth'],
      pattern:[{k:'attack',v:6},{k:'block',v:5},{k:'attack',v:7}] },
    { id:'m_tooth_crucian', name:'이빨 붕어', icon:'🐡', tier:1, hp:22, atk:8, gold:[10,20], xp:12,
      salvage:['mat_tooth','mat_tooth','mat_scale'],
      pattern:[{k:'attack',v:8},{k:'attack',v:4,times:2}] },
    { id:'m_bog_frog', name:'늪지 개구리', icon:'🐸', tier:1, hp:30, atk:5, gold:[12,22], xp:14,
      salvage:['mat_scale','mat_fin'],
      pattern:[{k:'attack',v:5},{k:'debuff',v:1},{k:'block',v:6}] },
    // tier 2
    { id:'m_steel_catfish', name:'강철 비늘 메기', icon:'🐋', tier:2, hp:52, atk:9, gold:[24,40], xp:26,
      salvage:['mat_scale','mat_scale','mat_fin','mat_eye'],
      pattern:[{k:'block',v:10},{k:'attack',v:11},{k:'attack',v:9}] },
    { id:'m_poison_puffer', name:'독가시 복어', icon:'🐡', tier:2, hp:44, atk:7, gold:[26,44], xp:28,
      salvage:['mat_tooth','mat_eye','mat_fin'],
      pattern:[{k:'debuff',v:2},{k:'attack',v:7},{k:'attack',v:5,times:2}] },
    { id:'m_drowned_shrimp', name:'물귀신 새우', icon:'🦐', tier:2, hp:38, atk:12, gold:[22,38], xp:24,
      salvage:['mat_fin','mat_eye'],
      pattern:[{k:'attack',v:12},{k:'buff',v:2}] },
    // tier 3
    { id:'m_abyss_angler', name:'심연 아귀', icon:'🎣', tier:3, hp:82, atk:14, gold:[50,80], xp:52,
      salvage:['mat_eye','mat_eye','mat_essence','mat_tooth'],
      pattern:[{k:'attack',v:14},{k:'debuff',v:2},{k:'attack',v:8,times:2},{k:'block',v:14}] },
    { id:'m_eel_lord', name:'전기뱀장어 군주', icon:'⚡', tier:3, hp:70, atk:11, gold:[52,84], xp:54,
      salvage:['mat_essence','mat_fin','mat_eye'],
      pattern:[{k:'attack',v:6,times:3},{k:'buff',v:3},{k:'attack',v:11}] },
    { id:'m_bone_shark', name:'뼈 상어', icon:'🦈', tier:3, hp:95, atk:16, gold:[56,90], xp:58,
      salvage:['mat_tooth','mat_tooth','mat_tooth','mat_essence'],
      pattern:[{k:'attack',v:16},{k:'attack',v:16},{k:'block',v:18}] },
    // tier 4
    { id:'m_kraken_larva', name:'크라켄 유생', icon:'🦑', tier:4, hp:130, atk:18, gold:[95,150], xp:100,
      salvage:['mat_essence','mat_essence','mat_rune','mat_eye'],
      pattern:[{k:'attack',v:9,times:3},{k:'debuff',v:3},{k:'block',v:20},{k:'attack',v:22}] },
    { id:'m_sea_priest', name:'해룡 사제', icon:'🐉', tier:4, hp:115, atk:15, gold:[100,160], xp:104,
      salvage:['mat_rune','mat_essence','mat_scale'],
      pattern:[{k:'buff',v:4},{k:'attack',v:15},{k:'block',v:16},{k:'attack',v:20}] },
    { id:'m_ice_whale', name:'얼음 고래', icon:'🐳', tier:4, hp:170, atk:20, gold:[105,165], xp:110,
      salvage:['mat_scale','mat_scale','mat_essence','mat_rune'],
      pattern:[{k:'block',v:24},{k:'attack',v:20},{k:'attack',v:12,times:2}] },
    // tier 5
    { id:'m_leviathan', name:'심해 리바이어던', icon:'🐋', tier:5, hp:240, atk:24, gold:[190,290], xp:200,
      salvage:['mat_rune','mat_rune','mat_core','mat_essence'],
      pattern:[{k:'attack',v:24},{k:'debuff',v:4},{k:'attack',v:13,times:3},{k:'block',v:30},{k:'buff',v:5}] },
    { id:'m_water_god', name:'고대 수신', icon:'🔱', tier:5, hp:215, atk:22, gold:[200,300], xp:210,
      salvage:['mat_core','mat_rune','mat_essence'],
      pattern:[{k:'buff',v:6},{k:'attack',v:22},{k:'attack',v:22},{k:'block',v:28}] },
    { id:'m_black_kraken', name:'흑조 크라켄', icon:'🦑', tier:5, hp:265, atk:26, gold:[205,310], xp:215,
      salvage:['mat_core','mat_core','mat_rune'],
      pattern:[{k:'attack',v:14,times:3},{k:'block',v:26},{k:'debuff',v:5},{k:'attack',v:30}] },
    // tier 6
    { id:'m_jormungandr', name:'태고의 바다뱀', icon:'🐍', tier:6, hp:400, atk:32, gold:[420,600], xp:420,
      salvage:['mat_core','mat_core','mat_core','mat_rune','mat_rune'],
      pattern:[{k:'buff',v:6},{k:'attack',v:32},{k:'attack',v:18,times:3},{k:'debuff',v:6},{k:'block',v:40},{k:'attack',v:44}] },
    { id:'m_world_carp', name:'세계수 잉어', icon:'🐲', tier:6, hp:360, atk:28, gold:[440,640], xp:440,
      salvage:['mat_core','mat_core','mat_rune','mat_essence','mat_essence'],
      pattern:[{k:'block',v:36},{k:'attack',v:28},{k:'buff',v:5},{k:'attack',v:20,times:2},{k:'attack',v:40}] }
  ];
  const MONSTER_BY_ID = {};
  MONSTERS.forEach(m => { MONSTER_BY_ID[m.id] = m; });

  /* ---------- 카드 ----------
     effects 키: dmg, times, block, draw, energy, weak, vuln, strength,
                 heal, dmgPerCodex, dmgPerBlock, blockPerCard, exhaust
  ------------------------------------------------------------------ */
  const CARDS = {};
  function card(o) {
    o.rarity = o.rarity || 'common';
    o.price = o.price || ({ common: 60, magic: 130, rare: 240, epic: 420 }[o.rarity] || 120);
    CARDS[o.id] = o; return o;
  }

  // --- 기본 공격 ---
  card({ id:'c_hook',    name:'낚싯바늘 찌르기', type:'attack', cost:1, art:'🪝',
         e:{ dmg:6 }, up:{ dmg:9 }, desc:'피해 <b>{dmg}</b>.' });
  card({ id:'c_gaff',    name:'갈고리 후리기',   type:'attack', cost:1, art:'🪓',
         e:{ dmg:4, times:2 }, up:{ dmg:6, times:2 }, desc:'피해 <b>{dmg}</b>를 <b>{times}</b>회.' });
  card({ id:'c_harpoon', name:'작살 투척',       type:'attack', cost:2, art:'🔱', rarity:'magic',
         e:{ dmg:14 }, up:{ dmg:20 }, desc:'피해 <b>{dmg}</b>.' });
  card({ id:'c_net',     name:'그물 던지기',     type:'attack', cost:1, art:'🕸️', rarity:'magic',
         e:{ dmg:5, vuln:2 }, up:{ dmg:7, vuln:3 }, desc:'피해 <b>{dmg}</b>. <b>취약 {vuln}</b> 부여.' });
  card({ id:'c_wave',    name:'파도 베기',       type:'attack', cost:2, art:'🌊', rarity:'magic',
         e:{ dmg:8, times:2 }, up:{ dmg:11, times:2 }, desc:'피해 <b>{dmg}</b>를 <b>{times}</b>회.' });
  card({ id:'c_filet',   name:'회 뜨기',         type:'attack', cost:1, art:'🔪', rarity:'rare',
         e:{ dmg:7, exhaust:true, drawOnKill:1 }, up:{ dmg:11, exhaust:true, drawOnKill:1 },
         desc:'피해 <b>{dmg}</b>. 소멸.' });
  card({ id:'c_deepcall',name:'심해의 부름',     type:'attack', cost:2, art:'👁️', rarity:'rare',
         e:{ dmgPerCodex:3 }, up:{ dmgPerCodex:5 }, desc:'도감 종류 1개당 피해 <b>{dmgPerCodex}</b>.' });
  card({ id:'c_bulwark', name:'방벽 강타',       type:'attack', cost:1, art:'🛡️', rarity:'rare',
         e:{ dmgPerBlock:1 }, up:{ dmgPerBlock:1.5 }, desc:'현재 방어도 1당 피해 <b>{dmgPerBlock}</b>.' });
  card({ id:'c_abyssjaw',name:'심연의 아가리',   type:'attack', cost:3, art:'🦈', rarity:'epic',
         e:{ dmg:30, selfDmg:5 }, up:{ dmg:40, selfDmg:5 }, desc:'피해 <b>{dmg}</b>. 자신도 <b>{selfDmg}</b> 피해.' });

  // --- 방어 / 스킬 ---
  card({ id:'c_scales',  name:'비늘 방벽',       type:'skill', cost:1, art:'🐚',
         e:{ block:6 }, up:{ block:9 }, desc:'방어도 <b>{block}</b>.' });
  card({ id:'c_reel',    name:'릴 감기',         type:'skill', cost:1, art:'🎡',
         e:{ draw:2 }, up:{ draw:3 }, desc:'카드 <b>{draw}</b>장 뽑기.' });
  card({ id:'c_bait',    name:'미끼 투척',       type:'skill', cost:1, art:'🪱',
         e:{ weak:2 }, up:{ weak:3 }, desc:'<b>약화 {weak}</b> 부여.' });
  card({ id:'c_anchor',  name:'닻 내리기',       type:'skill', cost:2, art:'⚓', rarity:'magic',
         e:{ block:16 }, up:{ block:22 }, desc:'방어도 <b>{block}</b>.' });
  card({ id:'c_potionup',name:'응급 처치',       type:'skill', cost:1, art:'🧪', rarity:'magic',
         e:{ heal:8, block:4 }, up:{ heal:13, block:6 }, desc:'체력 <b>{heal}</b> 회복, 방어도 <b>{block}</b>.' });
  card({ id:'c_tension', name:'장력 조절',       type:'skill', cost:0, art:'🎚️', rarity:'magic',
         e:{ block:4, draw:1 }, up:{ block:7, draw:1 }, desc:'방어도 <b>{block}</b>, 카드 <b>{draw}</b>장 뽑기.' });
  card({ id:'c_chum',    name:'피 냄새',         type:'skill', cost:1, art:'🩸', rarity:'rare',
         e:{ vuln:3, weak:1 }, up:{ vuln:4, weak:2 }, desc:'<b>취약 {vuln}</b>, <b>약화 {weak}</b> 부여.' });
  card({ id:'c_second',  name:'두 번째 낚싯대',  type:'skill', cost:1, art:'🎣', rarity:'rare',
         e:{ energy:2, exhaust:true }, up:{ energy:3, exhaust:true }, desc:'에너지 <b>{energy}</b> 획득. 소멸.' });
  card({ id:'c_whirl',   name:'와류 방어',       type:'skill', cost:2, art:'🌀', rarity:'epic',
         e:{ block:12, blockPerCard:2 }, up:{ block:16, blockPerCard:3 },
         desc:'방어도 <b>{block}</b> + 손의 카드 1장당 <b>{blockPerCard}</b>.' });

  // --- 파워 (지속) ---
  card({ id:'c_strength',name:'단련',           type:'power', cost:1, art:'💪', rarity:'magic',
         e:{ strength:2 }, up:{ strength:3 }, desc:'힘 <b>{strength}</b> 획득 (영구).' });
  card({ id:'c_barbs',   name:'가시 비늘',      type:'power', cost:1, art:'🌵', rarity:'rare',
         e:{ thorns:3 }, up:{ thorns:5 }, desc:'피격 시 반격 피해 <b>{thorns}</b>.' });
  card({ id:'c_deepmind',name:'심해의 통찰',    type:'power', cost:2, art:'🧠', rarity:'epic',
         e:{ drawPerTurn:1 }, up:{ drawPerTurn:2 }, desc:'매 턴 카드 <b>{drawPerTurn}</b>장 추가 뽑기.' });
  card({ id:'c_abyssal', name:'심연 동화',      type:'power', cost:3, art:'🔮', rarity:'epic',
         e:{ strength:3, thorns:3 }, up:{ strength:4, thorns:5 },
         desc:'힘 <b>{strength}</b>, 반격 피해 <b>{thorns}</b> 획득.' });

  const CARD_LIST = Object.keys(CARDS);

  /* ---------- 낚시터 ---------- */
  const SPOTS = [
    { id:'s_pier',   name:'초보자 부두',   icon:'🛶', x:14, y:72, lvl:1,  cost:0,
      tiers:[1,1], desc:'잔잔한 물. 처음 낚싯대를 드리우기에 좋다.' },
    { id:'s_bog',    name:'갈대 늪지',     icon:'🌾', x:31, y:44, lvl:3,  cost:200,
      tiers:[1,2], desc:'발목이 빠지는 진흙. 무언가 계속 움직인다.' },
    { id:'s_storm',  name:'폭풍 방파제',   icon:'⛈️', x:50, y:70, lvl:7,  cost:900,
      tiers:[2,3], desc:'파도가 사람 키를 넘는다.' },
    { id:'s_wreck',  name:'침몰선 해역',   icon:'🚢', x:66, y:38, lvl:12, cost:3000,
      tiers:[3,4], desc:'선체 안에서 아직 종이 울린다.' },
    { id:'s_rift',   name:'심연의 균열',   icon:'🌀', x:82, y:64, lvl:18, cost:9000,
      tiers:[4,5], desc:'바닥이 보이지 않는다. 줄이 끝없이 풀린다.' },
    { id:'s_end',    name:'세계의 끝 해구', icon:'🕳️', x:92, y:24, lvl:25, cost:26000,
      tiers:[5,6], desc:'여기서 낚이는 것에는 이름이 없다.' }
  ];
  const SPOT_BY_ID = {};
  SPOTS.forEach(s => { SPOT_BY_ID[s.id] = s; });

  /* ---------- 시설 (지도 노드) ---------- */
  const PLACES = [
    { id:'p_shop',     name:'잡화 상점', icon:'🏪', x:22, y:20, screen:'shop',     desc:'낚시 장비와 포션을 판매한다.' },
    { id:'p_cardshop', name:'카드 상점', icon:'🃏', x:44, y:16, screen:'cardshop', desc:'전투 카드를 사고 제작한다.' }
  ];

  /* ---------- 제작 레시피 (카드 상점) ---------- */
  const RECIPES = [
    { id:'r_upgrade', name:'카드 강화', desc:'보유 카드 1장을 강화(+)한다.',
      cost:{ gold:120, mat_essence:1 }, kind:'upgradeCard' },
    { id:'r_remove',  name:'카드 제거', desc:'덱에서 카드 1장을 영구히 없앤다.',
      cost:{ gold:150 }, kind:'removeCard' },
    { id:'r_random_rare', name:'희귀 카드 합성', desc:'희귀 등급 카드 1장을 무작위로 얻는다.',
      cost:{ gold:300, mat_rune:1 }, kind:'randomCard', rarity:'rare' },
    { id:'r_random_epic', name:'영웅 카드 합성', desc:'영웅 등급 카드 1장을 무작위로 얻는다.',
      cost:{ gold:800, mat_core:1, mat_rune:2 }, kind:'randomCard', rarity:'epic' },
    { id:'r_reroll_affix', name:'장비 재감정', desc:'장비 1개의 랜덤 옵션을 다시 굴린다.',
      cost:{ gold:250, mat_rune:1 }, kind:'rerollAffix' }
  ];

  FG.data = {
    RARITY, RARITY_ORDER, STATS, AFFIXES, SLOTS,
    ITEMS, MONSTERS, MONSTER_BY_ID, CARDS, CARD_LIST,
    SPOTS, SPOT_BY_ID, PLACES, RECIPES
  };
})(window.FG);
