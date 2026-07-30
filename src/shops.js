/* =========================================================
   shops.js — 잡화 상점 / 카드 상점 / 덱 보관함 / 도감
   ========================================================= */
(function (FG) {
  'use strict';
  const D = FG.data, C = FG.core, U = FG.U;
  const ui = FG.ui, $ = ui.$, el = ui.el;

  /* =====================================================
     잡화 상점
     ===================================================== */
  function tierCap() {
    const lv = FG.state.level;
    return U.clamp(1 + Math.floor(lv / 5), 1, 5);
  }

  function genShopStock() {
    const st = FG.state;
    const cap = tierCap();
    const stock = [];
    const types = ['rod', 'reel', 'lure', 'bait', 'hat', 'outfit', 'weapon', 'knife'];
    U.shuffle(types);

    // 장비 4종
    for (let i = 0; i < 4; i++) {
      const type = types[i];
      const pool = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].type === type && D.ITEMS[id].tier <= cap);
      if (!pool.length) continue;
      const defId = U.weighted(pool.map(id => [id, Math.pow(1.4, D.ITEMS[id].tier)]));
      const rar = C.rollRarity(1 + st.level * 0.1, Math.min(4, cap));
      const it = C.makeItem(defId, { rarity: rar });
      stock.push({ it: it, price: Math.round(C.itemValue(it) * 2.4) });
    }
    // 포션 3종
    const pots = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].type === 'consumable' && D.ITEMS[id].tier <= cap);
    U.shuffle(pots);
    pots.slice(0, 3).forEach(id => {
      const it = C.makeItem(id, { stacks: U.ri(1, 3) });
      stock.push({ it: it, price: Math.round(D.ITEMS[id].price * 1.6 * it.stacks) });
    });
    // 생먹이 묶음
    const baits = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].type === 'bait' && D.ITEMS[id].tier <= cap);
    const bid = U.pick(baits);
    const bit = C.makeItem(bid, { stacks: 10 });
    stock.push({ it: bit, price: Math.round(D.ITEMS[bid].price * 1.3 * 10 / 3) });

    st.shopStock = stock;
  }

  function renderShop() {
    const st = FG.state;
    if (!st.shopStock) genShopStock();
    const box = $('#shop-stock');
    box.innerHTML = '';

    // 휴식
    const restCost = Math.max(20, (st.hpMax - st.hp) * 3);
    const rest = el('div', 'shop-row');
    rest.innerHTML = '<span class="s-icon">🛏️</span><div class="s-body">' +
      '<div class="s-name">휴식 (체력 완전 회복)</div>' +
      '<div class="s-meta">현재 ' + Math.max(0, st.hp) + ' / ' + st.hpMax + '</div></div>';
    const rb = el('button', 'primary', st.hp >= st.hpMax ? '가득 찼음' : '🪙 ' + U.fmt(restCost));
    rb.disabled = st.hp >= st.hpMax || st.gold < restCost;
    rb.onclick = () => {
      st.gold -= restCost; st.hp = st.hpMax;
      ui.toast('푹 쉬었다. 체력 회복!', 'good');
      renderShop(); ui.refreshHud(); C.save(st);
    };
    rest.appendChild(rb);
    box.appendChild(rest);

    st.shopStock.forEach((entry, i) => {
      const it = entry.it;
      const row = el('div', 'shop-row b-' + it.rarity);
      row.innerHTML = '<span class="s-icon">' + C.displayIcon(it) + '</span>' +
        '<div class="s-body"><div class="s-name r-' + it.rarity + '">' + C.displayName(it) +
        (it.stacks > 1 ? ' ×' + it.stacks : '') + '</div>' +
        '<div class="s-meta">' + shopMeta(it) + '</div></div>' +
        '<span class="s-price">🪙 ' + U.fmt(entry.price) + '</span>';
      ui.bindTooltip(row, () => ui.itemTooltip(it));
      const b = el('button', 'primary', '구매');
      b.disabled = st.gold < entry.price;
      b.onclick = () => buy(i);
      row.appendChild(b);
      box.appendChild(row);
    });

    renderSellList();
    ui.refreshHud();
  }

  function shopMeta(it) {
    const def = C.itemDef(it);
    const R = D.RARITY[it.rarity];
    if (!def) return R.name;
    if (def.base) {
      const s = C.itemStats(it);
      const parts = [];
      for (const k in s) { const S = D.STATS[k]; if (S) parts.push(S.name + ' ' + S.fmt(s[k])); }
      return R.name + ' · ' + parts.join(' · ');
    }
    if (def.use) return ui.describeUse(def.use);
    return R.name;
  }

  function buy(i) {
    const st = FG.state;
    const entry = st.shopStock[i];
    if (!entry) return;
    if (st.gold < entry.price) { ui.toast('골드가 부족합니다.', 'bad'); return; }
    if (!C.Inv.add(st.inventory, entry.it)) { ui.toast('인벤토리 공간이 부족합니다.', 'bad'); return; }
    st.gold -= entry.price;
    st.shopStock.splice(i, 1);
    ui.toast('구매: ' + C.displayName(entry.it), 'gold');
    renderShop(); C.save(st);
  }

  function renderSellList() {
    const st = FG.state;
    const box = $('#shop-sell');
    box.innerHTML = '';
    if (!st.inventory.length) {
      box.appendChild(el('p', 'muted', '팔 아이템이 없습니다.'));
      return;
    }
    st.inventory.slice().sort((a, b) => C.valueOf(b) - C.valueOf(a)).forEach(it => {
      const v = C.valueOf(it);
      const row = el('div', 'shop-row');
      row.innerHTML = '<span class="s-icon">' + C.displayIcon(it) + '</span>' +
        '<div class="s-body"><div class="s-name r-' + it.rarity + '">' + C.displayName(it) +
        (it.stacks > 1 ? ' ×' + it.stacks : '') + '</div>' +
        '<div class="s-meta">' + shopMeta(it) + '</div></div>' +
        '<span class="s-price">🪙 ' + U.fmt(v) + '</span>';
      ui.bindTooltip(row, () => ui.itemTooltip(it));
      const b = el('button', 'ghost', '판매');
      b.onclick = () => {
        C.Inv.remove(st.inventory, it.uid);
        st.gold += v;
        ui.toast('판매: +' + U.fmt(v) + 'G', 'gold');
        renderShop(); C.save(st);
      };
      row.appendChild(b);
      box.appendChild(row);
    });
  }

  /* =====================================================
     카드 상점
     ===================================================== */
  function genCardStock() {
    const st = FG.state;
    const cap = tierCap();
    const rarPool = ['common', 'common', 'magic', 'magic', 'rare'];
    if (cap >= 3) rarPool.push('rare');
    if (cap >= 4) rarPool.push('epic');
    const stock = [];
    for (let i = 0; i < 5; i++) {
      const want = U.pick(rarPool);
      let pool = D.CARD_LIST.filter(id => D.CARDS[id].rarity === want);
      if (!pool.length) pool = D.CARD_LIST;
      const defId = U.pick(pool);
      const upgraded = U.chance(0.15);
      stock.push({
        def: defId, up: upgraded,
        price: Math.round(D.CARDS[defId].price * (upgraded ? 1.8 : 1) * U.rand(0.9, 1.15))
      });
    }
    st.cardShopStock = stock;
  }

  function renderCardShop() {
    const st = FG.state;
    if (!st.cardShopStock) genCardStock();
    const box = $('#cardshop-stock');
    box.innerHTML = '';
    if (!st.cardShopStock.length) box.appendChild(el('p', 'muted', '재고가 없습니다. 새로고침하세요.'));

    st.cardShopStock.forEach((entry, i) => {
      const c = { uid: 'preview', def: entry.def, up: entry.up };
      const n = ui.cardNode(c, { price: entry.price, badge: entry.up ? '강화' : null });
      if (st.gold < entry.price) n.classList.add('unplayable');
      n.onclick = () => {
        if (st.gold < entry.price) { ui.toast('골드가 부족합니다.', 'bad'); return; }
        st.gold -= entry.price;
        const card = C.makeCard(entry.def, entry.up);
        st.cards.push(card);
        st.cardShopStock.splice(i, 1);
        ui.toast('카드 구매: ' + C.cardName(card), 'gold');
        renderCardShop(); C.save(st);
      };
      box.appendChild(n);
    });

    renderCraft();
    ui.refreshHud();
  }

  function renderCraft() {
    const st = FG.state;
    const box = $('#cardshop-craft');
    box.innerHTML = '';
    D.RECIPES.forEach(r => {
      const row = el('div', 'craft-row');
      const costTxt = Object.keys(r.cost).map(k =>
        k === 'gold' ? '🪙 ' + U.fmt(r.cost.gold)
          : C.spr(k, D.ITEMS[k].icon) + ' ' + D.ITEMS[k].name + ' ×' + r.cost[k] + ' (보유 ' + C.countMaterial(st, k) + ')'
      ).join(' · ');
      row.innerHTML = '<div class="c-body"><div><b>' + r.name + '</b></div>' +
        '<div class="muted small">' + r.desc + '</div>' +
        '<div class="c-cost">' + costTxt + '</div></div>';
      const b = el('button', 'primary', '실행');
      b.disabled = !C.canAfford(st, r.cost);
      b.onclick = () => runRecipe(r);
      row.appendChild(b);
      box.appendChild(row);
    });
  }

  function runRecipe(r) {
    const st = FG.state;
    if (!C.canAfford(st, r.cost)) { ui.toast('재료가 부족합니다.', 'bad'); return; }

    if (r.kind === 'upgradeCard') {
      const cands = st.cards.filter(c => !c.up);
      if (!cands.length) { ui.toast('강화할 카드가 없습니다.', 'bad'); return; }
      ui.chooser('강화할 카드 선택', cands.map(c => ({
        value: c.uid,
        html: '<span class="l-icon">' + D.CARDS[c.def].art + '</span><div style="flex:1">' +
          '<div>' + C.cardName(c) + '</div><div class="muted small">' + C.cardDesc(c) + '</div></div>'
      })), uid => {
        const c = st.cards.find(x => x.uid === uid);
        if (!c) return;
        C.payCost(st, r.cost);
        c.up = true;
        ui.toast('강화 완료: ' + C.cardName(c), 'good');
        renderCardShop(); C.save(st);
      });
      return;
    }

    if (r.kind === 'removeCard') {
      if (st.cards.length <= 10) { ui.toast('카드가 10장 이하여서 제거할 수 없습니다.', 'bad'); return; }
      ui.chooser('제거할 카드 선택', st.cards.map(c => ({
        value: c.uid,
        html: '<span class="l-icon">' + D.CARDS[c.def].art + '</span><div style="flex:1">' +
          '<div>' + C.cardName(c) + '</div><div class="muted small">' + C.cardDesc(c) + '</div></div>'
      })), uid => {
        C.payCost(st, r.cost);
        st.cards = st.cards.filter(x => x.uid !== uid);
        st.decks.forEach(d => { d.cards = d.cards.filter(u => u !== uid); });
        ui.toast('카드를 제거했습니다.');
        renderCardShop(); C.save(st);
      });
      return;
    }

    if (r.kind === 'randomCard') {
      C.payCost(st, r.cost);
      let pool = D.CARD_LIST.filter(id => D.CARDS[id].rarity === r.rarity);
      if (!pool.length) pool = D.CARD_LIST;
      const c = C.makeCard(U.pick(pool));
      st.cards.push(c);
      ui.modal('<h2>🃏 합성 성공</h2><div class="center" style="display:flex;justify-content:center;margin-top:10px"></div>',
        [{ label: '확인' }]);
      $('#modal').querySelector('.center').appendChild(ui.cardNode(c));
      renderCardShop(); C.save(st);
      return;
    }

    if (r.kind === 'rerollAffix') {
      const cands = st.inventory.filter(i => i.affixes && i.affixes.length);
      const eq = Object.keys(st.equipped).map(k => st.equipped[k]).filter(i => i && i.affixes && i.affixes.length);
      const all = cands.concat(eq);
      if (!all.length) { ui.toast('랜덤 옵션이 있는 장비가 없습니다.', 'bad'); return; }
      ui.chooser('재감정할 장비 선택', all.map(it => ({
        value: it.uid,
        html: '<span class="l-icon">' + C.displayIcon(it) + '</span><div style="flex:1">' +
          '<div class="r-' + it.rarity + '">' + C.itemName(it) + '</div>' +
          '<div class="muted small">' + it.affixes.map(a => D.STATS[a.k].name + ' ' + D.STATS[a.k].fmt(a.v)).join(' · ') + '</div></div>'
      })), uid => {
        const it = all.find(x => x.uid === uid);
        if (!it) return;
        C.payCost(st, r.cost);
        // 접사 재생성
        const fresh = C.makeItem(it.def, { rarity: it.rarity });
        it.affixes = fresh.affixes;
        it.prefix = fresh.prefix;
        C.recomputeHp(st);
        ui.modal('<h2>🔮 재감정 완료</h2><p class="center r-' + it.rarity + '">' + C.itemName(it) + '</p>' +
          '<div class="loot-list">' + it.affixes.map(a =>
            '<div class="loot-row"><span class="l-icon">✨</span><div style="flex:1" class="d-affix">' +
            D.STATS[a.k].name + ' ' + D.STATS[a.k].fmt(a.v) + '</div></div>').join('') + '</div>',
          [{ label: '확인' }]);
        renderCardShop(); ui.refreshHud(); C.save(st);
      });
      return;
    }
  }

  /* =====================================================
     덱 보관함
     ===================================================== */
  let cardFilter = '';

  function renderDeck() {
    const st = FG.state;
    const sel = $('#deck-select');
    sel.innerHTML = '';
    st.decks.forEach((d, i) => {
      const o = el('option', null, d.name + ' (' + d.cards.length + ')');
      o.value = i;
      sel.appendChild(o);
    });
    sel.value = st.activeDeck;
    sel.onchange = () => { st.activeDeck = parseInt(sel.value, 10); renderDeck(); C.save(st); };

    const deck = C.activeDeck(st);
    const inDeck = C.deckCards(st);
    $('#deck-count').textContent = inDeck.length + '장' + (inDeck.length < 10 ? ' — 최소 10장 필요!' : '');
    $('#deck-count').style.color = inDeck.length < 10 ? '#e05555' : '';

    const dbox = $('#deck-cards');
    dbox.innerHTML = '';
    if (!inDeck.length) dbox.appendChild(el('p', 'muted', '덱이 비어 있습니다. 오른쪽에서 카드를 추가하세요.'));
    inDeck.forEach(c => {
      const n = ui.cardNode(c, { badge: '−' });
      n.title = '클릭하여 덱에서 제외';
      n.onclick = () => {
        const i = deck.cards.indexOf(c.uid);
        if (i >= 0) deck.cards.splice(i, 1);
        renderDeck(); C.save(st);
      };
      dbox.appendChild(n);
    });

    const pool = st.cards.filter(c => deck.cards.indexOf(c.uid) < 0)
      .filter(c => !cardFilter || C.cardName(c).indexOf(cardFilter) >= 0);
    $('#pool-count').textContent = pool.length + '장';
    const pbox = $('#pool-cards');
    pbox.innerHTML = '';
    if (!pool.length) pbox.appendChild(el('p', 'muted', '추가할 카드가 없습니다.'));
    pool.forEach(c => {
      const n = ui.cardNode(c, { badge: '+' });
      n.title = '클릭하여 덱에 추가';
      n.onclick = () => { deck.cards.push(c.uid); renderDeck(); C.save(st); };
      pbox.appendChild(n);
    });
  }

  /* =====================================================
     도감
     ===================================================== */
  function renderCodex() {
    const st = FG.state;
    const box = $('#codex-list');
    box.innerHTML = '';
    D.MONSTERS.forEach(m => {
      const rec = st.codex[m.id];
      const n = el('div', 'codex-card' + (rec ? '' : ' unknown'));
      n.innerHTML = '<div class="cx-icon">' + (rec ? C.spr(m.id, m.icon) : '❔') + '</div>' +
        '<div class="cx-name">' + (rec ? m.name : '???') + '</div>' +
        '<div class="cx-count">T' + m.tier + (rec ? ' · ' + rec.count + '마리' : ' · 미발견') + '</div>' +
        (rec ? '<div class="cx-count r-' + rec.bestRarity + '">최고 ' + D.RARITY[rec.bestRarity].name + '</div>' : '');
      if (rec) {
        ui.bindTooltip(n, () => '<h4>' + m.name + '</h4>' +
          '<div class="tt-stats">' +
          '<div class="tt-row"><span>체력</span><b>' + m.hp + '</b></div>' +
          '<div class="tt-row"><span>티어</span><b>' + m.tier + '</b></div>' +
          '<div class="tt-row"><span>분해 재료</span><b>' +
          m.salvage.filter((v, i, a) => a.indexOf(v) === i).map(id => D.ITEMS[id].name).join(', ') + '</b></div>' +
          '</div>');
      }
      box.appendChild(n);
    });
  }

  /* =====================================================
     초기화
     ===================================================== */
  function init() {
    $('#btn-reroll-shop').addEventListener('click', () => {
      const st = FG.state;
      if (st.gold < 50) { ui.toast('골드가 부족합니다.', 'bad'); return; }
      st.gold -= 50; genShopStock(); renderShop(); C.save(st);
    });
    $('#btn-reroll-cardshop').addEventListener('click', () => {
      const st = FG.state;
      if (st.gold < 80) { ui.toast('골드가 부족합니다.', 'bad'); return; }
      st.gold -= 80; genCardStock(); renderCardShop(); C.save(st);
    });
    $('#card-filter').addEventListener('input', e => {
      cardFilter = e.target.value.trim();
      renderDeck();
    });
  }

  ui.onEnter.shop = renderShop;
  ui.onEnter.cardshop = renderCardShop;
  ui.onEnter.deck = renderDeck;
  ui.onEnter.codex = renderCodex;

  FG.shops = { init, renderShop, renderCardShop, renderDeck, renderCodex };
})(window.FG);
