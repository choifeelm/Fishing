/* =========================================================
   sprites.js — 팔레트 + 스프라이트 인스턴스 정의
   형태(shapes.js) 하나를 팔레트만 바꿔 구우면 티어별 변형이 된다.
   각 팔레트는 ramp 4색(1~4) + 강조 2색(5,6).
   ========================================================= */
'use strict';

/* 고정색 */
const FIXED = {
  k: '#0d1117',   // 외곽선
  w: '#f2f7ff',   // 흰 하이라이트
  e: '#080b10'    // 눈
};

/* 팔레트: [어두움1, 어두움2, 중간3, 밝음4, 강조5, 강조밝음6] */
const P = {
  // 재질
  bamboo:  ['#5a4326', '#7d6033', '#a88a4a', '#cbb072', '#3f6b34', '#5f9647'],
  steel:   ['#3b4550', '#586674', '#8496a6', '#b6c6d4', '#2c3540', '#46525f'],
  bone:    ['#7e7663', '#a9a08a', '#d2cbb6', '#efead9', '#6b6252', '#8d8371'],
  dragonb: ['#5c1f22', '#8a3033', '#b8474a', '#dd6f70', '#c9a03a', '#f0cc63'],
  abyss:   ['#2a1d44', '#42306a', '#5f4a94', '#8570bd', '#1d6b70', '#33a8ad'],
  wood:    ['#4a3320', '#6b4a2c', '#96703f', '#bd9a63', '#3a2a1a', '#5a4128'],
  brass:   ['#6b5320', '#96762f', '#c1a044', '#e2c56e', '#4a3a18', '#7a6228'],
  silver:  ['#4d5560', '#727d8c', '#a3aebb', '#d1d9e3', '#39404a', '#5b6472'],
  cloth:   ['#3d4450', '#565f6d', '#78838f', '#9ea8b3', '#7a4020', '#a85c2c'],
  rubber:  ['#22303a', '#334652', '#4a6270', '#688391', '#1a2630', '#2a3a46'],
  scale:   ['#1f4a3f', '#2e6b58', '#419078', '#5cb497', '#8a6a20', '#c19a35'],

  // 물고기 · 몬스터
  slime:   ['#2c5a2a', '#3f7d38', '#59a44c', '#7cc86c', '#8fce4a', '#b6e86f'],
  carpgold:['#7a4a18', '#a86a24', '#d09038', '#eab861', '#c93a3a', '#ef6a63'],
  swamp:   ['#3a4a24', '#526b33', '#728e46', '#96b062', '#8a6a2a', '#b89440'],
  mudfish: ['#3a3d33', '#565a4a', '#7c8168', '#a3a888', '#4a5240', '#6a7258'],
  poison:  ['#4a2a5a', '#66407d', '#8759a0', '#a97dc0', '#9ad33a', '#c4ef63'],
  ghost:   ['#2c4450', '#3f6070', '#588292', '#78a4b4', '#7ad4e0', '#a8ecf4'],
  deepred: ['#4a1c24', '#6e2c36', '#963f4c', '#bd5f6c', '#e0a53a', '#f7cd66'],
  electric:['#2a3a5a', '#3d5480', '#5473a8', '#7396c8', '#e0d84a', '#f6f18a'],
  boneblu: ['#5a6470', '#7c8894', '#a4b0bd', '#ccd6e0', '#3f4852', '#5c6672'],
  kraken:  ['#3a1f3a', '#563056', '#754575', '#96609a', '#c04a6a', '#e0708e'],
  seadrag: ['#1d3a4a', '#2c5568', '#3f7690', '#5c9cb6', '#c9a03a', '#f0cc63'],
  ice:     ['#2c4a5c', '#3f6a80', '#598ea6', '#7ab4cc', '#a8e4f4', '#d6f4ff'],
  levia:   ['#1a2a3a', '#28405a', '#3a5c80', '#5280a6', '#4ac0c8', '#7ee4ea'],
  godgold: ['#5a4a20', '#7d6a2c', '#a89240', '#cbb968', '#4ac0c8', '#7ee4ea'],
  // 어두운 UI 위에 얹히므로 순수 검정에 가깝게 두면 실루엣이 사라진다.
  voidink: ['#2e2440', '#453558', '#5e4878', '#7f63a0', '#a850c4', '#cf82e4'],
  worldtre:['#2a4a2a', '#3d6b38', '#54904c', '#72b468', '#c9a03a', '#f0cc63'],

  // 소모품 · 재료
  potred:  ['#4a3a3a', '#66504f', '#8a6f6d', '#ab8d8a', '#a82c2c', '#e05555'],
  potblue: ['#33404a', '#4a5a66', '#6b7d8a', '#8fa2b0', '#2c6ba8', '#5aa0e0'],
  potgold: ['#4a4230', '#665a42', '#8a7c5c', '#aba078', '#b8912c', '#f0c855'],
  potgreen:['#334a3a', '#4a6650', '#6b8a72', '#8fab96', '#2c9a52', '#5ad486'],
  essence: ['#1d4a52', '#2c6b75', '#3f909c', '#5cb4c2', '#3ad0e0', '#8af0f8'],
  runeblue:['#26305a', '#3a4780', '#5060a8', '#7182c8', '#5ad4f0', '#a0ecff'],
  voidcore:['#2a1a3a', '#402a56', '#5a3d75', '#785696', '#c04ae0', '#e08af8'],
  seaweed: ['#2a4a3a', '#3d6b50', '#54906c', '#72b48c', '#2a6b4a', '#3f9068'],
  rust:    ['#4a3020', '#6b4630', '#8f6244', '#b3855f', '#7a4a2a', '#a56a3f'],

  // 장소
  pierwood:['#4a3320', '#6b4a2c', '#96703f', '#bd9a63', '#1d4a5c', '#2c6b80'],
  reeds:   ['#3a4a24', '#526b33', '#728e46', '#c8b060', '#1d4a5c', '#2c6b80'],
  stormsky:['#2a3040', '#3d4658', '#566274', '#e8e070', '#1d3a4a', '#2c5568'],
  wreck:   ['#3a3328', '#564c3a', '#786a52', '#9c8b6c', '#1d3a4a', '#2c5568'],
  rift:    ['#20193a', '#302552', '#43356e', '#a854c4', '#1d4a5c', '#2c6b80'],
  trench:  ['#191527', '#262038', '#372e4e', '#4d4168', '#1d4050', '#2a5a6e'],
  shopfac: ['#4a3a2a', '#6b5540', '#8f7658', '#b39a78', '#a82c2c', '#e05555'],
  cardfac: ['#2c3550', '#404d70', '#5c6d96', '#8090bd', '#c9a03a', '#f0cc63']
};

/* 스프라이트 인스턴스: id → [형태, 팔레트] */
const SPR = {
  /* ===== 몬스터 ===== */
  m_slime_carp:      ['fish',        'slime'],
  m_tooth_crucian:   ['fish_teeth',  'carpgold'],
  m_bog_frog:        ['frog',        'swamp'],
  m_steel_catfish:   ['catfish',     'mudfish'],
  m_poison_puffer:   ['puffer',      'poison'],
  m_drowned_shrimp:  ['shrimp',      'ghost'],
  m_abyss_angler:    ['angler',      'deepred'],
  m_eel_lord:        ['eel',         'electric'],
  m_bone_shark:      ['shark',       'boneblu'],
  m_kraken_larva:    ['squid',       'kraken'],
  m_sea_priest:      ['dragon',      'seadrag'],
  m_ice_whale:       ['whale',       'ice'],
  m_leviathan:       ['whale',       'levia'],
  m_water_god:       ['trident_god', 'godgold'],
  m_black_kraken:    ['squid',       'voidink'],
  m_jormungandr:     ['serpent',     'voidink'],
  m_world_carp:      ['carp_dragon', 'worldtre'],

  /* ===== 낚싯대 ===== */
  rod_bamboo:  ['rod', 'bamboo'],
  rod_steel:   ['rod', 'steel'],
  rod_deep:    ['rod', 'bone'],
  rod_dragon:  ['rod', 'dragonb'],
  rod_abyss:   ['rod', 'abyss'],

  /* ===== 릴 ===== */
  reel_wood:    ['reel', 'wood'],
  reel_brass:   ['reel', 'brass'],
  reel_precise: ['reel', 'silver'],
  reel_abyss:   ['reel', 'abyss'],

  /* ===== 루어 ===== */
  lure_feather: ['lure_spoon', 'bone'],
  lure_jig:     ['lure_spoon', 'steel'],
  lure_glow:    ['lure_orb',   'slime'],
  lure_rune:    ['lure_orb',   'runeblue'],
  lure_eye:     ['mat_eye',    'deepred'],

  /* ===== 생먹이 ===== */
  bait_worm:   ['worm',   'potred'],
  bait_shrimp: ['shrimp', 'carpgold'],
  bait_fry:    ['fish',   'ghost'],
  bait_krill:  ['krill',  'essence'],

  /* ===== 모자 ===== */
  hat_straw:   ['hat_straw',   'bamboo'],
  hat_rain:    ['hat_cap',     'rubber'],
  hat_captain: ['hat_tricorn', 'cloth'],
  hat_dragon:  ['helm',        'seadrag'],

  /* ===== 의상 ===== */
  out_vest:  ['vest',  'cloth'],
  out_suit:  ['vest',  'rubber'],
  out_scale: ['armor', 'scale'],
  out_diver: ['armor', 'levia'],

  /* ===== 무기 ===== */
  wep_harpoon: ['harpoon', 'steel'],
  wep_trident: ['trident', 'brass'],
  wep_wave:    ['sword',   'silver'],
  wep_abyss:   ['sword',   'abyss'],

  /* ===== 칼 ===== */
  knife_small:   ['knife',   'steel'],
  knife_sashimi: ['knife',   'silver'],
  knife_cleaver: ['cleaver', 'steel'],
  knife_rune:    ['knife',   'runeblue'],

  /* ===== 포션 ===== */
  pot_hp_s:  ['bottle_round', 'potred'],
  pot_hp_m:  ['bottle_flask', 'potred'],
  pot_hp_l:  ['bottle_jug',   'potred'],
  pot_str:   ['bottle_round', 'potgold'],
  pot_block: ['bottle_round', 'potblue'],
  pot_draw:  ['bottle_flask', 'potblue'],
  pot_luck:  ['clover',       'potgreen'],
  pot_lure:  ['bottle_jug',   'essence'],

  /* ===== 재료 ===== */
  mat_scale:   ['mat_scale', 'scale'],
  mat_tooth:   ['mat_tooth', 'bone'],
  mat_fin:     ['mat_fin',   'ghost'],
  mat_eye:     ['mat_eye',   'poison'],
  mat_essence: ['mat_drop',  'essence'],
  mat_rune:    ['mat_rune',  'runeblue'],
  mat_core:    ['mat_core',  'voidcore'],
  junk_boot:   ['junk_boot', 'rust'],
  junk_can:    ['junk_can',  'rust'],
  junk_weed:   ['junk_weed', 'seaweed'],

  /* ===== 낚시터 · 시설 ===== */
  s_pier:      ['spot_pier',      'pierwood'],
  s_bog:       ['spot_reed',      'reeds'],
  s_storm:     ['spot_storm',     'stormsky'],
  s_wreck:     ['spot_wreck',     'wreck'],
  s_rift:      ['spot_rift',      'rift'],
  s_end:       ['spot_trench',    'trench'],
  p_shop:      ['place_shop',     'shopfac'],
  p_cardshop:  ['place_cardshop', 'cardfac'],

  /* ===== 카드 그림 (기존 스프라이트 재사용) ===== */
  c_hook:     ['lure_spoon',  'steel'],
  c_gaff:     ['cleaver',     'steel'],
  c_harpoon:  ['harpoon',     'steel'],
  c_net:      ['junk_weed',   'silver'],
  c_wave:     ['sword',       'levia'],
  c_filet:    ['knife',       'silver'],
  c_deepcall: ['mat_eye',     'voidink'],
  c_bulwark:  ['armor',       'steel'],
  c_abyssjaw: ['shark',       'voidink'],
  c_scales:   ['mat_scale',   'scale'],
  c_reel:     ['reel',        'brass'],
  c_bait:     ['worm',        'potred'],
  c_anchor:   ['harpoon',     'silver'],
  c_potionup: ['bottle_round','potred'],
  c_tension:  ['reel',        'silver'],
  c_chum:     ['mat_drop',    'potred'],
  c_second:   ['rod',         'bamboo'],
  c_whirl:    ['squid',       'levia'],
  c_strength: ['mat_core',    'potgold'],
  c_barbs:    ['mat_tooth',   'scale'],
  c_deepmind: ['mat_eye',     'essence'],
  c_abyssal:  ['mat_core',    'voidcore'],

  /* ===== UI ===== */
  ui_player: ['angler_person', 'cloth'],
  ui_lock:   ['lock',          'brass'],
  ui_map:    ['ui_map',        'pierwood'],
  ui_bag:    ['ui_bag',        'cloth'],
  ui_deck:   ['ui_deck',       'cardfac'],
  ui_book:   ['ui_book',       'shopfac'],
  ui_save:   ['ui_save',       'silver'],

  /* ===== 슬롯 자리표시 (비어 있을 때) ===== */
  slot_rod:    ['rod',        'steel'],
  slot_reel:   ['reel',       'steel'],
  slot_lure:   ['lure_spoon', 'steel'],
  slot_bait:   ['worm',       'steel'],
  slot_hat:    ['hat_cap',    'steel'],
  slot_outfit: ['vest',       'steel'],
  slot_weapon: ['sword',      'steel'],
  slot_knife:  ['knife',      'steel']
};

module.exports = { FIXED, P, SPR };
