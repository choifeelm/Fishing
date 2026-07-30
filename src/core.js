/* =========================================================
   core.js — RNG / 상태 / 아이템 생성 / 인벤토리 / 저장
   ========================================================= */
(function (FG) {
  'use strict';
  const D = FG.data;

  /* ================= 유틸 ================= */
  const U = {
    rand: (a, b) => a + Math.random() * (b - a),
    ri: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    pick: arr => arr[Math.floor(Math.random() * arr.length)],
    clamp: (v, a, b) => v < a ? a : (v > b ? b : v),
    chance: p => Math.random() < p,
    uid: (() => { let n = 1; return () => 'u' + (n++) + '_' + Math.random().toString(36).slice(2, 6); })(),
    fmt: n => Math.round(n).toLocaleString('ko-KR'),
    shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    weighted(entries) { // [[value, weight], ...]
      let total = 0;
      for (const e of entries) total += e[1];
      if (total <= 0) return entries.length ? entries[0][0] : null;
      let r = Math.random() * total;
      for (const e of entries) { r -= e[1]; if (r <= 0) return e[0]; }
      return entries[entries.length - 1][0];
    }
  };

  /* ================= 등급 굴리기 ================= */
  // bonus 가 높을수록 상위 등급 가중치가 커진다.
  function rollRarity(bonus, maxTierIndex) {
    bonus = Math.max(0, bonus || 0);
    const cap = maxTierIndex == null ? 5 : U.clamp(maxTierIndex, 0, 5);
    const bias = 1 + bonus * 0.30;
    const entries = [];
    D.RARITY_ORDER.forEach((rid, i) => {
      if (i > cap) return;
      entries.push([rid, D.RARITY[rid].weight * Math.pow(bias, i)]);
    });
    return U.weighted(entries);
  }

  /* ================= 아이템 인스턴스 생성 ================= */
  function makeItem(defId, opts) {
    opts = opts || {};
    const def = D.ITEMS[defId];
    if (!def) throw new Error('unknown item: ' + defId);

    const it = {
      uid: U.uid(),
      def: defId,
      type: def.type,
      w: def.w, h: def.h,
      x: -1, y: -1,
      stacks: opts.stacks || 1
    };

    const isGear = !!def.base;
    if (isGear) {
      const rarity = opts.rarity || 'common';
      it.rarity = rarity;
      const R = D.RARITY[rarity];
      it.stats = {};
      for (const k in def.base) {
        const raw = def.base[k] * R.mult * U.rand(0.92, 1.10);
        it.stats[k] = Math.max(1, Math.round(raw));
      }
      it.affixes = rollAffixes(R.affixes, def.tier);
      it.prefix = it.affixes.length ? bestAffixPrefix(it.affixes) : null;
      it.ilvl = def.tier;
    } else {
      it.rarity = 'common';
    }
    return it;
  }

  function rollAffixes(count, tier) {
    const out = [];
    if (!count) return out;
    const pool = D.AFFIXES.slice();
    U.shuffle(pool);
    const scale = 1 + (tier - 1) * 0.35;
    for (let i = 0; i < count && i < pool.length; i++) {
      const a = pool[i];
      const v = Math.max(1, Math.round(U.ri(a.range[0], a.range[1]) * scale));
      out.push({ k: a.k, v: v, pre: a.pre });
    }
    return out;
  }

  function bestAffixPrefix(affixes) {
    let best = affixes[0];
    for (const a of affixes) if (a.v > best.v) best = a;
    return best.pre;
  }

  function itemName(it) {
    const def = D.ITEMS[it.def];
    if (!def) return '???';
    return (it.prefix ? it.prefix + ' ' : '') + def.name;
  }

  function itemDef(it) { return D.ITEMS[it.def]; }

  // 최종 스탯 (기본 + 접사)
  function itemStats(it) {
    const out = {};
    if (it.stats) for (const k in it.stats) out[k] = (out[k] || 0) + it.stats[k];
    if (it.affixes) for (const a of it.affixes) out[a.k] = (out[a.k] || 0) + a.v;
    return out;
  }

  function itemValue(it) {
    const def = itemDef(it);
    if (!def) return 1;
    const R = D.RARITY[it.rarity] || D.RARITY.common;
    let v = def.price * (def.base ? R.priceMult : 1);
    if (it.affixes) v += it.affixes.length * def.tier * 12;
    return Math.max(1, Math.round(v * (it.stacks || 1)));
  }

  /* ================= 몬스터 사체 아이템 ================= */
  // 잡은 몬스터는 인벤토리에 사체로 들어가며, 칼로 분해 가능.
  function makeCorpse(mon, rarity) {
    const sizes = { 1: [1, 2], 2: [2, 2], 3: [2, 2], 4: [2, 3], 5: [2, 3], 6: [3, 3] };
    const sz = sizes[mon.tier] || [2, 2];
    return {
      uid: U.uid(),
      def: null,
      type: 'corpse',
      monsterId: mon.id,
      rarity: rarity || 'common',
      w: sz[0], h: sz[1],
      x: -1, y: -1,
      stacks: 1
    };
  }

  function corpseName(it) {
    const m = D.MONSTER_BY_ID[it.monsterId];
    return (m ? m.name : '알 수 없는 것') + ' 사체';
  }

  function displayName(it) {
    if (it.type === 'corpse') return corpseName(it);
    return itemName(it);
  }
  /* ---------- 도트 스프라이트 ----------
     styles/sprites.css 는 tools/build-sprites.js 가 생성한다.
     스프라이트 id 는 아이템/몬스터/카드/낚시터 id 와 그대로 일치하므로
     별도 매핑 표가 필요 없다. 시트에 없는 id 는 이모지로 대체한다.
  ------------------------------------------------------------------ */
  const SPRITE_IDS = (function () {
    // sprites.css 에 정의된 .s-<id> 목록을 런타임에 수집해 둔다.
    const set = Object.create(null);
    try {
      for (const sheet of document.styleSheets) {
        let rules;
        try { rules = sheet.cssRules; } catch (e) { continue; }   // 크로스 오리진
        if (!rules) continue;
        for (const r of rules) {
          if (!r.selectorText) continue;
          const m = /^\.s-([A-Za-z0-9_]+)$/.exec(r.selectorText.trim());
          if (m) set[m[1]] = true;
        }
      }
    } catch (e) { /* 스프라이트 없이도 동작해야 한다 */ }
    return set;
  })();

  function hasSprite(id) { return !!(id && SPRITE_IDS[id]); }

  // 스프라이트 마크업. 없으면 fallback(이모지) 을 그대로 돌려준다.
  function spr(id, fallback) {
    if (!hasSprite(id)) return fallback == null ? '' : fallback;
    return '<i class="spr s-' + id + '"></i>';
  }

  function displayIcon(it) {
    if (it.type === 'corpse') {
      const m = D.MONSTER_BY_ID[it.monsterId];
      return spr(it.monsterId, m ? m.icon : '❓');
    }
    if (it.type === 'card' && it.cardDef) {
      const cd = D.CARDS[it.cardDef];
      return spr(it.cardDef, cd ? cd.art : '❓');
    }
    const def = itemDef(it);
    return spr(it.def, def ? def.icon : '❓');
  }
  function corpseValue(it) {
    const m = D.MONSTER_BY_ID[it.monsterId];
    if (!m) return 5;
    const R = D.RARITY[it.rarity] || D.RARITY.common;
    return Math.round((10 + m.tier * 22) * R.priceMult * 0.6);
  }
  function valueOf(it) {
    return it.type === 'corpse' ? corpseValue(it) : itemValue(it);
  }

  /* ================= 카드 인스턴스 ================= */
  function makeCard(defId, upgraded) {
    return { uid: U.uid(), def: defId, up: !!upgraded };
  }
  // 카드의 실제 수치 (강화 반영)
  function cardEffects(c) {
    const def = D.CARDS[c.def];
    if (!def) return {};
    return Object.assign({}, def.e, c.up ? def.up : null);
  }
  function cardDesc(c) {
    const def = D.CARDS[c.def];
    if (!def) return '';
    const e = cardEffects(c);
    return def.desc.replace(/\{(\w+)\}/g, (m, k) => {
      const v = e[k];
      return v == null ? '?' : (Math.round(v * 10) / 10);
    });
  }
  function cardName(c) {
    const def = D.CARDS[c.def];
    return (def ? def.name : '???') + (c.up ? '+' : '');
  }

  /* ================= 인벤토리 (디아블로식 그리드) ================= */
  const INV_COLS = 12, INV_ROWS = 9;

  const Inv = {
    cols: INV_COLS, rows: INV_ROWS,

    occupancy(items, ignoreUid) {
      const g = [];
      for (let y = 0; y < INV_ROWS; y++) g.push(new Array(INV_COLS).fill(null));
      for (const it of items) {
        if (ignoreUid && it.uid === ignoreUid) continue;
        if (it.x < 0 || it.y < 0) continue;
        for (let dy = 0; dy < it.h; dy++)
          for (let dx = 0; dx < it.w; dx++) {
            const yy = it.y + dy, xx = it.x + dx;
            if (yy < INV_ROWS && xx < INV_COLS) g[yy][xx] = it.uid;
          }
      }
      return g;
    },

    canPlace(items, it, x, y, ignoreUid) {
      if (x < 0 || y < 0 || x + it.w > INV_COLS || y + it.h > INV_ROWS) return false;
      const g = this.occupancy(items, ignoreUid || it.uid);
      for (let dy = 0; dy < it.h; dy++)
        for (let dx = 0; dx < it.w; dx++)
          if (g[y + dy][x + dx]) return false;
      return true;
    },

    findSpot(items, it) {
      for (let y = 0; y <= INV_ROWS - it.h; y++)
        for (let x = 0; x <= INV_COLS - it.w; x++)
          if (this.canPlace(items, it, x, y, it.uid)) return { x, y };
      return null;
    },

    // 아이템 추가. 스택 가능하면 합침. 공간 없으면 false.
    add(items, it) {
      const def = it.def ? D.ITEMS[it.def] : null;
      const maxStack = def && def.stack ? def.stack : 1;
      if (maxStack > 1) {
        let remain = it.stacks || 1;
        for (const ex of items) {
          if (ex.def !== it.def) continue;
          if (ex.stacks >= maxStack) continue;
          const space = maxStack - ex.stacks;
          const move = Math.min(space, remain);
          ex.stacks += move; remain -= move;
          if (remain <= 0) return true;
        }
        while (remain > 0) {
          const chunk = Math.min(maxStack, remain);
          const copy = Object.assign({}, it, { uid: U.uid(), stacks: chunk });
          const spot = this.findSpot(items, copy);
          if (!spot) return false;
          copy.x = spot.x; copy.y = spot.y;
          items.push(copy);
          remain -= chunk;
        }
        return true;
      }
      const spot = this.findSpot(items, it);
      if (!spot) return false;
      it.x = spot.x; it.y = spot.y;
      items.push(it);
      return true;
    },

    remove(items, uid) {
      const i = items.findIndex(t => t.uid === uid);
      if (i < 0) return null;
      return items.splice(i, 1)[0];
    },

    get(items, uid) { return items.find(t => t.uid === uid) || null; },

    countFree(items) {
      const g = this.occupancy(items);
      let n = 0;
      for (let y = 0; y < INV_ROWS; y++) for (let x = 0; x < INV_COLS; x++) if (!g[y][x]) n++;
      return n;
    },

    // 정렬: 타입 → 등급 → 크기 순으로 재배치
    sort(items) {
      const typeOrder = { rod:0, reel:1, lure:2, bait:3, hat:4, outfit:5, weapon:6, knife:7, corpse:8, consumable:9, material:10 };
      const rOrder = D.RARITY_ORDER;
      const list = items.slice().sort((a, b) => {
        const ta = typeOrder[a.type] ?? 99, tb = typeOrder[b.type] ?? 99;
        if (ta !== tb) return ta - tb;
        const ra = rOrder.indexOf(b.rarity) - rOrder.indexOf(a.rarity);
        if (ra !== 0) return ra;
        return (b.w * b.h) - (a.w * a.h);
      });
      list.forEach(it => { it.x = -1; it.y = -1; });
      const placed = [];
      for (const it of list) {
        const spot = this.findSpot(placed, it);
        if (spot) { it.x = spot.x; it.y = spot.y; placed.push(it); }
        else placed.push(it); // 이론상 발생하지 않음
      }
      items.length = 0;
      placed.forEach(i => items.push(i));
    }
  };

  /* ================= 게임 상태 ================= */
  function xpForLevel(lv) { return Math.round(50 * Math.pow(1.35, lv - 1)); }

  function newGame() {
    const st = {
      version: 1,
      level: 1, xp: 0,
      gold: 150,
      hp: 60, hpMax: 60,
      inventory: [],
      equipped: { rod: null, reel: null, lure: null, bait: null, hat: null, outfit: null, weapon: null, knife: null },
      cards: [],
      decks: [{ name: '기본 덱', cards: [] }],
      activeDeck: 0,
      codex: {},                 // monsterId -> { count, bestRarity }
      unlockedSpots: ['s_pier'],
      currentSpot: 's_pier',
      lureFreshness: 0,
      lastLureDef: null,
      recentLures: ['lure_feather'],
      buffs: { luck: 0, luckCasts: 0, rarity: 0, rarityCasts: 0 },
      stats: { casts: 0, caught: 0, battlesWon: 0, battlesLost: 0, salvaged: 0 },
      shopStock: null, cardShopStock: null,
      seenIntro: false
    };

    // 시작 장비
    const starters = [
      makeItem('rod_bamboo'), makeItem('reel_wood'),
      makeItem('lure_feather'), makeItem('bait_worm', { stacks: 20 }),
      makeItem('out_vest'), makeItem('knife_small')
    ];
    st.equipped.rod = starters[0];
    st.equipped.reel = starters[1];
    st.equipped.lure = starters[2];
    st.equipped.bait = starters[3];
    st.equipped.outfit = starters[4];
    st.equipped.knife = starters[5];
    st.lastLureDef = 'lure_feather';

    // 시작 인벤토리
    Inv.add(st.inventory, makeItem('pot_hp_s', { stacks: 3 }));
    Inv.add(st.inventory, makeItem('lure_jig'));
    Inv.add(st.inventory, makeItem('bait_worm', { stacks: 15 }));

    // 시작 덱 (10장)
    const starterDeck = ['c_hook','c_hook','c_hook','c_hook','c_gaff',
                         'c_scales','c_scales','c_scales','c_reel','c_bait'];
    starterDeck.forEach(id => {
      const c = makeCard(id);
      st.cards.push(c);
      st.decks[0].cards.push(c.uid);
    });

    recomputeHp(st);
    st.hp = st.hpMax;
    return st;
  }

  /* ================= 합산 스탯 ================= */
  function totalStats(st) {
    const t = {};
    for (const k in D.STATS) t[k] = 0;
    for (const slot in st.equipped) {
      const it = st.equipped[slot];
      if (!it) continue;
      const s = itemStats(it);
      for (const k in s) t[k] = (t[k] || 0) + s[k];
    }
    // 레벨 보너스
    t.maxHp += (st.level - 1) * 4;
    // 임시 버프
    if (st.buffs) {
      if (st.buffs.luckCasts > 0) t.luck += st.buffs.luck;
      if (st.buffs.rarityCasts > 0) t.rarityBonus += st.buffs.rarity;
    }
    return t;
  }

  function recomputeHp(st) {
    const t = totalStats(st);
    st.hpMax = 60 + t.maxHp;
    if (st.hp > st.hpMax) st.hp = st.hpMax;
    if (st.hp <= 0) st.hp = 1;
    return st.hpMax;
  }

  function addXp(st, amount) {
    st.xp += amount;
    let ups = 0;
    while (st.xp >= xpForLevel(st.level)) {
      st.xp -= xpForLevel(st.level);
      st.level++; ups++;
    }
    if (ups) recomputeHp(st);
    return ups;
  }

  function codexCount(st) { return Object.keys(st.codex || {}).length; }

  function recordCodex(st, monsterId, rarity) {
    const c = st.codex[monsterId] || { count: 0, bestRarity: 'common' };
    c.count++;
    const ri = D.RARITY_ORDER.indexOf(rarity);
    if (ri > D.RARITY_ORDER.indexOf(c.bestRarity)) c.bestRarity = rarity;
    st.codex[monsterId] = c;
  }

  /* ================= 재료 카운트 ================= */
  function countMaterial(st, defId) {
    let n = 0;
    for (const it of st.inventory) if (it.def === defId) n += it.stacks || 1;
    return n;
  }
  function consumeMaterial(st, defId, amount) {
    if (countMaterial(st, defId) < amount) return false;
    let remain = amount;
    for (let i = st.inventory.length - 1; i >= 0 && remain > 0; i--) {
      const it = st.inventory[i];
      if (it.def !== defId) continue;
      const take = Math.min(it.stacks, remain);
      it.stacks -= take; remain -= take;
      if (it.stacks <= 0) st.inventory.splice(i, 1);
    }
    return true;
  }
  function canAfford(st, cost) {
    for (const k in cost) {
      if (k === 'gold') { if (st.gold < cost.gold) return false; }
      else if (countMaterial(st, k) < cost[k]) return false;
    }
    return true;
  }
  function payCost(st, cost) {
    if (!canAfford(st, cost)) return false;
    for (const k in cost) {
      if (k === 'gold') st.gold -= cost.gold;
      else consumeMaterial(st, k, cost[k]);
    }
    return true;
  }

  /* ================= 덱 ================= */
  function activeDeck(st) { return st.decks[st.activeDeck] || st.decks[0]; }
  function deckCards(st) {
    const d = activeDeck(st);
    return d.cards.map(uid => st.cards.find(c => c.uid === uid)).filter(Boolean);
  }
  function deckValid(st) { return deckCards(st).length >= 10; }

  /* ================= 저장 / 불러오기 ================= */
  const SAVE_KEY = 'abyss-angler-save-v1';
  function save(st) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(st));
      return true;
    } catch (e) { console.warn('save failed', e); return false; }
  }
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const st = JSON.parse(raw);
      if (!st || st.version !== 1) return null;
      // 안전장치: 누락 필드 보정
      st.buffs = st.buffs || { luck: 0, luckCasts: 0, rarity: 0, rarityCasts: 0 };
      st.stats = st.stats || { casts: 0, caught: 0, battlesWon: 0, battlesLost: 0, salvaged: 0 };
      st.codex = st.codex || {};
      recomputeHp(st);
      return st;
    } catch (e) { console.warn('load failed', e); return null; }
  }
  function wipe() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

  FG.U = U;
  FG.core = {
    rollRarity, makeItem, makeCorpse, makeCard,
    itemName, itemDef, itemStats, itemValue, corpseName, corpseValue, valueOf,
    displayName, displayIcon, spr, hasSprite,
    cardEffects, cardDesc, cardName,
    Inv, INV_COLS, INV_ROWS,
    newGame, totalStats, recomputeHp, addXp, xpForLevel,
    codexCount, recordCodex,
    countMaterial, consumeMaterial, canAfford, payCost,
    activeDeck, deckCards, deckValid,
    save, load, wipe
  };
})(window.FG);
