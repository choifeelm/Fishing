/* =========================================================
   inventory.js — 디아블로식 그리드 인벤토리 / 장비 / 분해
   ========================================================= */
(function (FG) {
  'use strict';
  const D = FG.data, C = FG.core, U = FG.U;
  const ui = FG.ui, $ = ui.$, el = ui.el;

  let selectedUid = null;
  let drag = null;   // { uid, item, offX, offY, node, ghost }
  let CELL = 44;

  function readCell() {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--cell');
    const n = parseInt(v, 10);
    if (n > 0) CELL = n;
  }

  /* ================= 렌더 ================= */
  function render() {
    readCell();
    renderEquip();
    renderGrid();
    renderDetail();
    const free = C.Inv.countFree(FG.state.inventory);
    $('#inv-space').textContent = '빈 칸 ' + free + ' / ' + (C.INV_COLS * C.INV_ROWS);
  }

  function renderGrid() {
    const st = FG.state;
    const g = $('#inv-grid');
    g.style.width = (C.INV_COLS * CELL + 1) + 'px';
    g.style.height = (C.INV_ROWS * CELL + 1) + 'px';
    g.innerHTML = '';

    st.inventory.forEach(it => {
      if (it.x < 0) return;
      const n = el('div', 'inv-item b-' + it.rarity + (selectedUid === it.uid ? ' selected' : ''));
      n.style.left = (it.x * CELL + 1) + 'px';
      n.style.top = (it.y * CELL + 1) + 'px';
      n.style.width = (it.w * CELL - 2) + 'px';
      n.style.height = (it.h * CELL - 2) + 'px';
      n.style.borderColor = (D.RARITY[it.rarity] || D.RARITY.common).color;
      n.dataset.uid = it.uid;

      // 칸을 많이 차지하는 아이템은 스프라이트도 크게 (짧은 변에 맞춤)
      const sprSize = U.clamp(Math.min(it.w, it.h) * CELL * 0.78, 18, 66);
      let inner = '<div class="i-icon" style="--spr-size:' + Math.round(sprSize) + 'px">' +
        C.displayIcon(it) + '</div>';
      if (it.stacks > 1) inner += '<div class="i-stack">' + it.stacks + '</div>';
      n.innerHTML = inner;

      ui.bindTooltip(n, () => ui.itemTooltip(it));
      n.addEventListener('pointerdown', ev => beginDrag(ev, it, n));
      n.addEventListener('dblclick', () => quickAction(it));
      g.appendChild(n);
    });
  }

  function renderEquip() {
    const st = FG.state;
    const box = $('#equip-slots');
    box.innerHTML = '';
    D.SLOTS.forEach(S => {
      const it = st.equipped[S.id];
      const n = el('div', 'eslot' + (it ? ' filled b-' + it.rarity : ''));
      if (it) n.style.borderColor = (D.RARITY[it.rarity] || D.RARITY.common).color;
      n.innerHTML = '<div class="es-label">' + S.name + '</div>' +
        '<div class="es-icon">' + (it ? C.displayIcon(it) : C.spr('slot_' + S.id, S.icon)) + '</div>' +
        '<div class="es-name ' + (it ? 'r-' + it.rarity : 'muted') + '">' +
        (it ? C.itemName(it) + (it.type === 'bait' ? ' ×' + it.stacks : '') : '비어 있음') + '</div>';
      if (it) {
        ui.bindTooltip(n, () => ui.itemTooltip(it));
        n.onclick = () => unequip(S.id);
      } else {
        n.onclick = () => {
          const cands = st.inventory.filter(x => x.type === S.id);
          if (!cands.length) { ui.toast(S.name + ' 아이템이 없습니다.', 'bad'); return; }
          ui.chooser(C.spr('slot_' + S.id, S.icon) + ' ' + S.name + ' 장착', cands.map(x => ({
            value: x.uid,
            html: '<span class="l-icon">' + C.displayIcon(x) + '</span><div style="flex:1">' +
              '<div class="r-' + x.rarity + '">' + C.itemName(x) + '</div>' +
              '<div class="muted small">' + statLine(x) + '</div></div>'
          })), uid => equip(uid));
        };
      }
      box.appendChild(n);
    });

    // 합산 스탯
    const t = C.totalStats(st);
    const tot = $('#equip-totals');
    tot.innerHTML = '';
    for (const k in D.STATS) {
      if (!t[k]) continue;
      tot.appendChild(el('div', 'trow', '<span>' + D.STATS[k].name + '</span><b>' + D.STATS[k].fmt(t[k]) + '</b>'));
    }
    tot.appendChild(el('div', 'trow total', '<span>총 체력</span><b>' + st.hpMax + '</b>'));
  }

  function statLine(it) {
    const s = C.itemStats(it);
    const parts = [];
    for (const k in s) {
      const S = D.STATS[k]; if (!S) continue;
      parts.push(S.name + ' ' + S.fmt(s[k]));
    }
    return parts.join(' · ') || (D.RARITY[it.rarity] || D.RARITY.common).name;
  }

  /* ================= 상세 패널 ================= */
  function renderDetail() {
    const st = FG.state;
    const box = $('#item-detail');
    const it = selectedUid ? C.Inv.get(st.inventory, selectedUid) : null;
    if (!it) { box.innerHTML = '<p class="muted">아이템을 선택하세요.</p>'; return; }

    const R = D.RARITY[it.rarity] || D.RARITY.common;
    box.innerHTML = '';

    if (it.type === 'corpse') {
      const m = D.MONSTER_BY_ID[it.monsterId];
      box.appendChild(el('h3', 'r-' + it.rarity, C.displayIcon(it) + ' ' + C.corpseName(it)));
      box.appendChild(el('div', 'd-sub', R.name + ' · 몬스터 사체 · ' + it.w + '×' + it.h));
      if (m) {
        const s = el('div', 'd-stats');
        s.appendChild(el('div', 'srow', '<span>티어</span><b>' + m.tier + '</b>'));
        s.appendChild(el('div', 'srow', '<span>분해 재료</span><b>' +
          uniq(m.salvage).map(id => D.ITEMS[id].name).join(', ') + '</b>'));
        box.appendChild(s);
      }
      box.appendChild(el('div', 'muted small', '판매가 🪙 ' + U.fmt(C.corpseValue(it))));
      const acts = el('div', 'd-actions');
      acts.appendChild(btn('🔪 분해', 'primary', () => dismantle(it)));
      acts.appendChild(btn('🪙 판매', 'ghost', () => sell(it)));
      box.appendChild(acts);
      return;
    }

    const def = C.itemDef(it);
    if (!def) { box.innerHTML = '<p class="muted">알 수 없는 아이템</p>'; return; }

    box.appendChild(el('h3', 'r-' + it.rarity, C.spr(it.def, def.icon) + ' ' + C.itemName(it)));
    const typeName = (D.SLOTS.find(s => s.id === def.type) || {}).name ||
      (def.type === 'consumable' ? '소비 아이템' : '재료');
    box.appendChild(el('div', 'd-sub', R.name + ' · ' + typeName + ' · ' + def.w + '×' + def.h +
      (def.stack > 1 ? ' · ' + it.stacks + '개' : '')));

    if (it.stats) {
      const s = el('div', 'd-stats');
      for (const k in it.stats) {
        const S = D.STATS[k]; if (!S) continue;
        s.appendChild(el('div', 'srow', '<span title="' + S.hint + '">' + S.name + '</span><b>' + S.fmt(it.stats[k]) + '</b>'));
      }
      box.appendChild(s);
    }
    if (it.affixes && it.affixes.length) {
      const s = el('div', 'd-stats');
      it.affixes.forEach(a => {
        const S = D.STATS[a.k]; if (!S) return;
        s.appendChild(el('div', 'srow d-affix', '<span>' + S.name + '</span><b class="d-affix">' + S.fmt(a.v) + '</b>'));
      });
      box.appendChild(s);
    }
    if (def.use) {
      box.appendChild(el('div', 'small', '<span style="color:#9fe6ef">사용: ' + ui.describeUse(def.use) + '</span>'));
      if (def.inBattle) box.appendChild(el('div', 'muted small', '전투 중에만 사용 가능'));
    }
    box.appendChild(el('div', 'muted small', '판매가 🪙 ' + U.fmt(C.itemValue(it))));
    if (def.flavor) box.appendChild(el('div', 'd-flavor', def.flavor));

    const acts = el('div', 'd-actions');
    const slot = D.SLOTS.find(s => s.id === def.type);
    if (slot) acts.appendChild(btn('장착', 'primary', () => equip(it.uid)));
    if (def.use && !def.inBattle) acts.appendChild(btn('사용', 'primary', () => useItem(it)));
    if (def.base) acts.appendChild(btn('🔪 분해', 'ghost', () => dismantle(it)));
    acts.appendChild(btn('🪙 판매', 'ghost', () => sell(it)));
    box.appendChild(acts);
  }

  function uniq(a) { return a.filter((v, i) => a.indexOf(v) === i); }

  function btn(label, cls, fn) {
    const b = el('button', cls, label);
    b.onclick = fn;
    return b;
  }

  /* ================= 장착 / 해제 ================= */
  function equip(uid) {
    const st = FG.state;
    const it = C.Inv.get(st.inventory, uid);
    if (!it) return;
    const slot = it.type;
    if (!D.SLOTS.find(s => s.id === slot)) { ui.toast('장착할 수 없는 아이템입니다.', 'bad'); return; }

    const old = st.equipped[slot];
    C.Inv.remove(st.inventory, uid);
    it.x = -1; it.y = -1;
    st.equipped[slot] = it;

    if (old) {
      if (!C.Inv.add(st.inventory, old)) {
        // 되돌리기
        st.equipped[slot] = old;
        C.Inv.add(st.inventory, it);
        ui.toast('인벤토리 공간이 부족합니다.', 'bad');
        render(); return;
      }
    }
    // 루어 교체 시 신선도 반영
    if (slot === 'lure') {
      st.recentLures = st.recentLures || [];
      const fresh = st.recentLures.indexOf(it.def) < 0;
      st.recentLures.unshift(it.def);
      st.recentLures = st.recentLures.slice(0, 3);
      st.lureFreshness = Math.min(6, st.lureFreshness + (fresh ? 3 : 1));
      ui.toast('루어 신선도 +' + (fresh ? 3 : 1) + ' (현재 ' + st.lureFreshness + ')', 'good');
    }

    C.recomputeHp(st);
    selectedUid = null;
    ui.toast(C.itemName(it) + ' 장착', 'good');
    render(); ui.refreshHud(); C.save(st);
  }

  function unequip(slot) {
    const st = FG.state;
    const it = st.equipped[slot];
    if (!it) return;
    if (!C.Inv.add(st.inventory, it)) { ui.toast('인벤토리 공간이 부족합니다.', 'bad'); return; }
    st.equipped[slot] = null;
    C.recomputeHp(st);
    ui.toast(C.itemName(it) + ' 해제');
    render(); ui.refreshHud(); C.save(st);
  }

  /* ================= 사용 ================= */
  function useItem(it) {
    const st = FG.state;
    const def = C.itemDef(it);
    const use = def.use;
    if (use.k === 'heal') {
      if (st.hp >= st.hpMax) { ui.toast('이미 체력이 가득합니다.', 'bad'); return; }
      st.hp = Math.min(st.hpMax, st.hp + use.v);
      ui.toast('체력 ' + use.v + ' 회복', 'good');
    } else if (use.k === 'luckBuff') {
      st.buffs.luck = use.v; st.buffs.luckCasts = 5;
      ui.toast('행운 +' + use.v + ' (5회 캐스팅)', 'good');
    } else if (use.k === 'rarityBuff') {
      st.buffs.rarity = use.v; st.buffs.rarityCasts = 5;
      ui.toast('등급 보정 +' + use.v + ' (5회 캐스팅)', 'good');
    } else {
      ui.toast('전투 중에만 사용할 수 있습니다.', 'bad'); return;
    }
    it.stacks--;
    if (it.stacks <= 0) { C.Inv.remove(st.inventory, it.uid); selectedUid = null; }
    render(); ui.refreshHud(); C.save(st);
  }

  function quickAction(it) {
    const def = C.itemDef(it);
    if (it.type === 'corpse') { dismantle(it); return; }
    if (!def) return;
    if (D.SLOTS.find(s => s.id === def.type)) { equip(it.uid); return; }
    if (def.use && !def.inBattle) { useItem(it); return; }
    ui.toast('여기서 사용할 수 없습니다.');
  }

  /* ================= 분해 ================= */
  function dismantle(it) {
    const st = FG.state;
    const knife = st.equipped.knife;
    if (!knife) { ui.toast('분해하려면 칼을 장착해야 합니다.', 'bad'); return; }
    const salv = C.itemStats(knife).salvage || 1;

    let outputs = [];
    let title = '';

    if (it.type === 'corpse') {
      const m = D.MONSTER_BY_ID[it.monsterId];
      if (!m) return;
      title = C.corpseName(it);
      const ri = D.RARITY_ORDER.indexOf(it.rarity);
      const rolls = 1 + Math.floor(salv / 4) + ri;
      const counts = {};
      for (let i = 0; i < rolls; i++) {
        const id = U.pick(m.salvage);
        counts[id] = (counts[id] || 0) + U.ri(1, 1 + Math.floor(salv / 5));
      }
      // 고등급은 상위 재료 보너스
      if (ri >= 3 && U.chance(0.5)) {
        const up = m.tier >= 5 ? 'mat_core' : (m.tier >= 3 ? 'mat_rune' : 'mat_essence');
        counts[up] = (counts[up] || 0) + 1;
      }
      outputs = Object.keys(counts).map(id => ({ id, n: counts[id] }));
    } else {
      const def = C.itemDef(it);
      if (!def || !def.base) { ui.toast('분해할 수 없는 아이템입니다.', 'bad'); return; }
      title = C.itemName(it);
      const ri = D.RARITY_ORDER.indexOf(it.rarity);
      const counts = {};
      const base = def.tier >= 4 ? 'mat_rune' : (def.tier >= 3 ? 'mat_essence' : (def.tier >= 2 ? 'mat_fin' : 'mat_scale'));
      counts[base] = 1 + Math.floor(salv / 5) + ri;
      if (ri >= 2) counts['mat_essence'] = (counts['mat_essence'] || 0) + 1;
      if (ri >= 4) counts['mat_core'] = (counts['mat_core'] || 0) + 1;
      outputs = Object.keys(counts).map(id => ({ id, n: counts[id] }));
    }

    // 실행
    C.Inv.remove(st.inventory, it.uid);
    const gained = [];
    let overflow = 0;
    outputs.forEach(o => {
      const mi = C.makeItem(o.id, { stacks: o.n });
      if (C.Inv.add(st.inventory, mi)) gained.push({ id: o.id, n: o.n });
      else { overflow += D.ITEMS[o.id].price * o.n; st.gold += D.ITEMS[o.id].price * o.n; }
    });
    st.stats.salvaged++;
    selectedUid = null;

    let html = '<h2>🔪 분해 완료</h2><p class="center muted">' + title + '</p><div class="loot-list">';
    gained.forEach(g => {
      html += '<div class="loot-row"><span class="l-icon">' + D.ITEMS[g.id].icon + '</span>' +
        '<div style="flex:1">' + D.ITEMS[g.id].name + ' <b>×' + g.n + '</b></div></div>';
    });
    html += '</div>';
    if (overflow) html += '<p class="center muted small">공간 부족으로 일부는 자동 판매 (+' + U.fmt(overflow) + 'G)</p>';
    ui.modal(html, [{ label: '확인' }]);

    render(); ui.refreshHud(); C.save(st);
  }

  /* ================= 판매 ================= */
  function sell(it) {
    const st = FG.state;
    const v = C.valueOf(it);
    C.Inv.remove(st.inventory, it.uid);
    st.gold += v;
    selectedUid = null;
    ui.toast('판매: +' + U.fmt(v) + 'G', 'gold');
    render(); ui.refreshHud(); C.save(st);
  }

  /* ================= 드래그 & 드롭 ================= */
  function beginDrag(ev, it, node) {
    if (ev.button != null && ev.button > 0) return;   // 우클릭 제외 (터치는 0)
    ev.preventDefault();
    selectedUid = it.uid;
    renderDetail();
    $$('.inv-item').forEach(n => n.classList.toggle('selected', n.dataset.uid === it.uid));

    const g = $('#inv-grid');
    const gr = g.getBoundingClientRect();
    const ir = node.getBoundingClientRect();

    drag = {
      it: it, node: node,
      offX: ev.clientX - ir.left,
      offY: ev.clientY - ir.top,
      gridRect: gr,
      ghost: el('div', 'ghost-cell')
    };
    drag.ghost.style.width = (it.w * CELL - 2) + 'px';
    drag.ghost.style.height = (it.h * CELL - 2) + 'px';
    g.appendChild(drag.ghost);
    node.classList.add('dragging');
    ui.hideTooltip();

    window.addEventListener('pointermove', onDragMove);
    window.addEventListener('pointerup', onDragEnd);
    window.addEventListener('pointercancel', onDragEnd);
  }

  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function onDragMove(ev) {
    if (!drag) return;
    ev.preventDefault();          // 터치 중 화면 스크롤 방지
    const gr = drag.gridRect;
    // 아이템 좌상단이 놓일 셀
    const localX = ev.clientX - drag.offX - gr.left;
    const localY = ev.clientY - drag.offY - gr.top;
    const cx = Math.round(localX / CELL);
    const cy = Math.round(localY / CELL);
    const tx = U.clamp(cx, 0, C.INV_COLS - drag.it.w);
    const ty = U.clamp(cy, 0, C.INV_ROWS - drag.it.h);

    drag.tx = tx; drag.ty = ty;
    const ok = C.Inv.canPlace(FG.state.inventory, drag.it, tx, ty, drag.it.uid);
    drag.ok = ok;
    drag.ghost.className = 'ghost-cell ' + (ok ? 'ok' : 'bad');
    drag.ghost.style.left = (tx * CELL + 1) + 'px';
    drag.ghost.style.top = (ty * CELL + 1) + 'px';

    // 드래그 중인 노드를 커서에 붙임
    drag.node.style.left = (ev.clientX - drag.offX - gr.left) + 'px';
    drag.node.style.top = (ev.clientY - drag.offY - gr.top) + 'px';
  }

  function onDragEnd() {
    if (!drag) return;
    window.removeEventListener('pointermove', onDragMove);
    window.removeEventListener('pointerup', onDragEnd);
    window.removeEventListener('pointercancel', onDragEnd);

    if (drag.ok && drag.tx != null) {
      drag.it.x = drag.tx;
      drag.it.y = drag.ty;
      C.save(FG.state);
    }
    if (drag.ghost) drag.ghost.remove();
    drag.node.classList.remove('dragging');
    drag = null;
    renderGrid();
  }

  /* ================= 초기화 ================= */
  function init() {
    $('#inv-grid').addEventListener('click', ev => {
      const n = ev.target.closest('.inv-item');
      if (!n) { selectedUid = null; renderGrid(); renderDetail(); return; }
      selectedUid = n.dataset.uid;
      renderGrid(); renderDetail();
    });
    $('#btn-sort-inv').addEventListener('click', () => {
      C.Inv.sort(FG.state.inventory);
      ui.toast('정렬 완료');
      render(); C.save(FG.state);
    });
  }

  ui.onEnter.inventory = render;
  FG.inventory = { init, render };
})(window.FG);
