/* =========================================================
   ui.js — 공용 UI (화면 전환 / 토스트 / 툴팁 / 모달 / HUD / 카드)
   ========================================================= */
(function (FG) {
  'use strict';
  const D = FG.data, C = FG.core, U = FG.U;

  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.prototype.slice.call(document.querySelectorAll(sel));
  function el(tag, cls, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  /* ================= 화면 전환 ================= */
  let current = 'map';
  const onEnter = {};   // screen -> fn
  const onLeave = {};   // screen -> fn

  function show(screen) {
    if (onLeave[current]) { try { onLeave[current](); } catch (e) { console.error(e); } }
    current = screen;
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + screen));
    $$('#dock [data-nav]').forEach(b => b.classList.toggle('active', b.dataset.nav === screen));
    // 전투 중에는 독을 치워 화면에 집중시킨다
    document.body.classList.toggle('in-battle', screen === 'battle');
    hideTooltip();
    if (onEnter[screen]) { try { onEnter[screen](); } catch (e) { console.error(e); } }
    refreshHud();
  }
  function currentScreen() { return current; }

  /* ================= HUD ================= */
  function refreshHud() {
    const st = FG.state;
    if (!st) return;
    const need = C.xpForLevel(st.level);
    $('#hud-level').textContent = 'Lv.' + st.level;
    $('#hud-xp').style.width = Math.min(100, st.xp / need * 100) + '%';
    $('#hud-xp-text').textContent = st.xp + '/' + need;
    $('#hud-gold').textContent = U.fmt(st.gold);
    $('#hud-hp').textContent = Math.max(0, Math.round(st.hp)) + '/' + st.hpMax;
    $('#hud-collection').textContent = C.codexCount(st);
    const sg = $('#shop-gold'); if (sg) sg.textContent = U.fmt(st.gold);
    const cg = $('#cardshop-gold'); if (cg) cg.textContent = U.fmt(st.gold);
  }

  /* ================= 토스트 ================= */
  function toast(msg, kind) {
    const box = $('#toasts');
    const t = el('div', 'toast ' + (kind || ''), msg);
    box.appendChild(t);
    setTimeout(() => {
      t.style.transition = 'opacity .3s, transform .3s';
      t.style.opacity = '0'; t.style.transform = 'translateX(24px)';
      setTimeout(() => t.remove(), 320);
    }, 2400);
    while (box.children.length > 6) box.firstChild.remove();
  }

  /* ================= 툴팁 ================= */
  const tip = () => $('#tooltip');
  function showTooltip(html, ev) {
    const t = tip();
    t.innerHTML = html;
    t.classList.remove('hidden');
    moveTooltip(ev);
  }
  function moveTooltip(ev) {
    const t = tip();
    if (t.classList.contains('hidden')) return;
    const pad = 14;
    let x = ev.clientX + pad, y = ev.clientY + pad;
    const r = t.getBoundingClientRect();
    if (x + r.width > window.innerWidth - 8) x = ev.clientX - r.width - pad;
    if (y + r.height > window.innerHeight - 8) y = ev.clientY - r.height - pad;
    t.style.left = Math.max(4, x) + 'px';
    t.style.top = Math.max(4, y) + 'px';
  }
  function hideTooltip() { tip().classList.add('hidden'); }

  function bindTooltip(node, htmlFn) {
    node.addEventListener('mouseenter', ev => showTooltip(htmlFn(), ev));
    node.addEventListener('mousemove', moveTooltip);
    node.addEventListener('mouseleave', hideTooltip);
  }

  /* ================= 아이템 툴팁 HTML ================= */
  function itemTooltip(it) {
    const R = D.RARITY[it.rarity] || D.RARITY.common;
    if (it.type === 'corpse') {
      const m = D.MONSTER_BY_ID[it.monsterId];
      let h = '<h4 class="r-' + it.rarity + '">' + C.corpseName(it) + '</h4>';
      h += '<div class="muted small">' + R.name + ' · 몬스터 사체 · ' + it.w + '×' + it.h + '</div>';
      if (m) h += '<div class="tt-stats"><div class="tt-row"><span>티어</span><b>' + m.tier + '</b></div></div>';
      h += '<div class="muted small" style="margin-top:6px">칼로 <b>분해</b>하여 재료를 얻을 수 있습니다.</div>';
      h += '<div class="muted small">판매가 🪙 ' + C.corpseValue(it) + '</div>';
      return h;
    }
    const def = C.itemDef(it);
    if (!def) return '???';
    let h = '<h4 class="r-' + it.rarity + '">' + C.itemName(it) + '</h4>';
    const typeName = (D.SLOTS.find(s => s.id === def.type) || {}).name ||
      (def.type === 'consumable' ? '소비 아이템' : '재료');
    h += '<div class="muted small">' + R.name + ' · ' + typeName + ' · ' + def.w + '×' + def.h + '</div>';

    if (it.stats) {
      h += '<div class="tt-stats">';
      for (const k in it.stats) {
        const S = D.STATS[k]; if (!S) continue;
        h += '<div class="tt-row"><span>' + S.name + '</span><b>' + S.fmt(it.stats[k]) + '</b></div>';
      }
      h += '</div>';
    }
    if (it.affixes && it.affixes.length) {
      h += '<div class="tt-stats">';
      for (const a of it.affixes) {
        const S = D.STATS[a.k]; if (!S) continue;
        h += '<div class="tt-row d-affix"><span>' + S.name + '</span><b class="d-affix">' + S.fmt(a.v) + '</b></div>';
      }
      h += '</div>';
    }
    if (def.use) {
      const useTxt = describeUse(def.use);
      h += '<div class="small" style="margin-top:5px;color:#9fe6ef">사용: ' + useTxt + '</div>';
      h += '<div class="muted small">' + (def.inBattle ? '전투 중 사용 가능' : '전투 밖에서 사용') + '</div>';
    }
    if (def.stack > 1) h += '<div class="muted small">보유 ' + it.stacks + ' / 최대 ' + def.stack + '</div>';
    h += '<div class="muted small">판매가 🪙 ' + C.itemValue(it) + '</div>';
    if (def.flavor) h += '<div class="d-flavor">' + def.flavor + '</div>';
    return h;
  }

  function describeUse(use) {
    switch (use.k) {
      case 'heal': return '체력 ' + use.v + ' 회복';
      case 'strength': return '힘 +' + use.v;
      case 'block': return '방어도 +' + use.v;
      case 'draw': return '카드 ' + use.v + '장 뽑기';
      case 'luckBuff': return '행운 +' + use.v + ' (5회 캐스팅)';
      case 'rarityBuff': return '등급 보정 +' + use.v + ' (5회 캐스팅)';
      default: return '?';
    }
  }

  /* ================= 카드 DOM ================= */
  function cardNode(c, opts) {
    opts = opts || {};
    const def = D.CARDS[c.def];
    if (!def) return el('div', 'card', '???');
    const n = el('div', 'card t-' + def.type + (c.up ? ' up' : ''));
    const typeName = { attack: '공격', skill: '기술', power: '지속' }[def.type] || '';
    n.innerHTML =
      '<div class="c-cost">' + def.cost + '</div>' +
      '<div class="c-name">' + C.cardName(c) + '</div>' +
      '<div class="c-art">' + C.spr(c.def, def.art) + '</div>' +
      '<div class="c-type">' + typeName + ' · ' + D.RARITY[def.rarity].name + '</div>' +
      '<div class="c-desc">' + C.cardDesc(c) + '</div>';
    if (opts.price != null) n.appendChild(el('div', 'c-price', '🪙 ' + U.fmt(opts.price)));
    if (opts.badge) n.appendChild(el('div', 'c-badge', opts.badge));
    n.style.borderColor = D.RARITY[def.rarity].color;
    return n;
  }

  /* ================= 모달 ================= */
  let modalForced = false;
  function modalIsForced() { return modalForced; }

  // opts.force = true 이면 ESC 로 닫을 수 없음 (전투 조우 등 회피 방지)
  function modal(html, actions, opts) {
    modalForced = !!(opts && opts.force);
    const bd = $('#modal-backdrop'), m = $('#modal');
    m.innerHTML = html;
    const row = el('div', 'modal-actions');
    (actions || [{ label: '확인' }]).forEach(a => {
      const b = el('button', a.cls || 'primary', a.label);
      b.onclick = () => {
        if (a.keepOpen !== true) closeModal();
        if (a.fn) a.fn();
      };
      row.appendChild(b);
    });
    m.appendChild(row);
    bd.classList.remove('hidden');
  }
  function closeModal(fromEsc) {
    if (fromEsc && modalForced) return;
    modalForced = false;
    $('#modal-backdrop').classList.add('hidden');
  }

  // 아이템/카드 선택 모달
  function chooser(title, entries, onPick) {
    // entries: [{ html, value, disabled }]
    modalForced = false;
    const bd = $('#modal-backdrop'), m = $('#modal');
    m.innerHTML = '<h2>' + title + '</h2>';
    const wrap = el('div', 'loot-list');
    if (!entries.length) wrap.appendChild(el('p', 'muted center', '대상이 없습니다.'));
    entries.forEach(e => {
      const r = el('div', 'loot-row', e.html);
      if (e.disabled) { r.style.opacity = '.45'; }
      else {
        r.style.cursor = 'pointer';
        r.onmouseenter = () => r.style.background = '#1a2432';
        r.onmouseleave = () => r.style.background = '';
        r.onclick = () => { closeModal(); onPick(e.value); };
      }
      wrap.appendChild(r);
    });
    m.appendChild(wrap);
    const row = el('div', 'modal-actions');
    const b = el('button', 'ghost', '취소');
    b.onclick = closeModal;
    row.appendChild(b);
    m.appendChild(row);
    bd.classList.remove('hidden');
  }

  FG.ui = {
    $, $$, el, show, currentScreen, onEnter, onLeave,
    refreshHud, toast, showTooltip, hideTooltip, bindTooltip, moveTooltip,
    itemTooltip, describeUse, cardNode, modal, closeModal, chooser, modalIsForced
  };
})(window.FG);
