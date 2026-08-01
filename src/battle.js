/* =========================================================
   battle.js — 카드 배틀 (턴제 / 덱-핸드-버림 / 상태이상)
   ========================================================= */
(function (FG) {
  'use strict';
  const D = FG.data, C = FG.core, U = FG.U;
  const ui = FG.ui, $ = ui.$, el = ui.el;

  let B = null;   // 현재 전투 상태

  /* ================= 전투 시작 ================= */
  function start(mon, rarity) {
    const st = FG.state;
    if (!C.deckValid(st)) {
      ui.modal('<h2>덱이 부족합니다</h2><p class="center muted">전투에는 최소 10장의 카드가 필요합니다. 덱 보관함에서 카드를 구성하세요.</p>',
        [{ label: '덱 보관함으로', fn: () => ui.show('deck') }, { label: '취소', cls: 'ghost', fn: () => ui.show('fishing') }]);
      return;
    }
    const R = D.RARITY[rarity] || D.RARITY.common;
    const ri = D.RARITY_ORDER.indexOf(rarity);
    const t = C.totalStats(st);

    B = {
      mon: mon, rarity: rarity, ri: ri,
      dmgScale: 1 + ri * 0.13,
      ehpMax: Math.round(mon.hp * R.mult),
      ehp: Math.round(mon.hp * R.mult),
      eBlock: 0, eStr: 0, eVuln: 0, eWeak: 0,
      patternIdx: 0, intent: null,
      pBlock: t.block, pStr: 0, pThorns: 0, pDrawPerTurn: 0, pWeak: 0,
      atkStat: t.atk,
      energyMax: 3, energy: 3,
      draw: [], hand: [], discard: [], exhaust: [],
      turn: 0, over: false, acting: false, log: []
    };

    // 덱 셔플
    B.draw = U.shuffle(C.deckCards(st).slice());

    ui.show('battle');
    FG.fx.clear();
    FG.fx.initBubbles();
    $('#enemy-icon').innerHTML = C.spr(mon.id, mon.icon);
    $('#enemy-name').innerHTML = '<span class="r-' + rarity + '">' + mon.name + '</span> ' +
      '<small class="muted">(' + R.name + ' · T' + mon.tier + ')</small>';

    pushLog(mon.name + '이(가) 나타났다!');
    nextIntent();
    startPlayerTurn();
  }

  /* ================= 로그 ================= */
  function pushLog(t) {
    B.log.unshift(t);
    B.log = B.log.slice(0, 8);
    const box = $('#battle-log');
    box.innerHTML = B.log.map(l => '<div>' + l + '</div>').join('');
  }

  /* ================= 턴 진행 ================= */
  function startPlayerTurn() {
    B.turn++;
    FG.fx.banner('당신의 턴');
    B.energy = B.energyMax;
    B.pBlock = C.totalStats(FG.state).block;   // 매 턴 방어도 초기화(장비 방어도만 유지)
    drawCards(5 + B.pDrawPerTurn);
    render();
  }

  function drawCards(n) {
    for (let i = 0; i < n; i++) {
      if (!B.draw.length) {
        if (!B.discard.length) break;
        B.draw = U.shuffle(B.discard.splice(0));
        pushLog('버림 더미를 섞어 덱으로.');
      }
      if (B.hand.length >= 10) break;
      B.hand.push(B.draw.pop());
    }
  }

  function endTurn() {
    if (!B || B.over || B.acting) return;
    B.acting = true;
    // 손패 버리기
    B.discard.push.apply(B.discard, B.hand.splice(0));
    // 플레이어에게 걸린 상태이상은 플레이어 턴이 끝날 때 감소
    if (B.pWeak > 0) B.pWeak--;
    render();
    setTimeout(enemyTurn, 320);
  }

  function enemyTurn() {
    if (B.over) { B.acting = false; return; }
    FG.fx.banner(B.mon.name + '의 턴', 'enemy');
    const act = B.intent;
    B.eBlock = 0;

    if (act) {
      if (act.k === 'attack') {
        const times = act.times || 1;
        for (let i = 0; i < times; i++) {
          if (B.over) break;
          let dmg = (act.v * B.dmgScale) + B.eStr;
          if (B.eWeak > 0) dmg *= 0.75;
          dealToPlayer(Math.round(dmg));
        }
      } else if (act.k === 'block') {
        B.eBlock += Math.round(act.v * B.dmgScale);
        FG.fx.shieldPop($('#battle-enemy'));
        FG.fx.popNumber($('#battle-enemy'), '+' + B.eBlock + ' 방어', 'block');
        pushLog(B.mon.name + '이(가) 방어 태세 (' + B.eBlock + ').');
      } else if (act.k === 'buff') {
        B.eStr += act.v;
        FG.fx.popNumber($('#battle-enemy'), '힘 +' + act.v, 'buff');
        pushLog(B.mon.name + '의 힘 +' + act.v + '.');
      } else if (act.k === 'debuff') {
        applyPlayerWeak(act.v);
        FG.fx.popNumber($('#battle-player'), '약화 +' + act.v, 'buff');
        pushLog(B.mon.name + '이(가) 당신을 약화시켰다 (' + act.v + ').');
      }
    }

    // 적에게 걸린 상태이상은 적 턴이 끝날 때 감소
    if (B.eVuln > 0) B.eVuln--;
    if (B.eWeak > 0) B.eWeak--;

    B.patternIdx = (B.patternIdx + 1) % B.mon.pattern.length;
    nextIntent();
    B.acting = false;
    if (!B.over) startPlayerTurn();
  }

  function nextIntent() {
    B.intent = B.mon.pattern[B.patternIdx];
  }

  function applyPlayerWeak(v) {
    B.pWeak = (B.pWeak || 0) + v;
  }

  /* ================= 피해 처리 ================= */
  function dealToEnemy(raw, source) {
    const FX = FG.fx;
    let dmg = raw;
    const crit = B.eVuln > 0;
    if (crit) dmg = Math.round(dmg * 1.5);
    const absorbed = Math.min(B.eBlock, dmg);
    B.eBlock -= absorbed;
    const real = dmg - absorbed;
    B.ehp -= real;

    const node = $('#battle-enemy');
    const power = real >= 25 ? 3 : (real >= 12 ? 2 : 1);
    FX.impact(node, { dir: 1, power: power, slash: real > 0, color: '#ff9a5c' });
    FX.shake(power);
    if (absorbed > 0) FX.popNumber(node, '🛡 ' + absorbed, 'block');
    if (real > 0) FX.popNumber(node, '-' + real, power >= 3 || crit ? 'big' : 'dmg');
    else if (absorbed > 0) FX.popNumber(node, '막힘', 'miss');

    pushLog((source || '공격') + ' → ' + B.mon.name + ' 피해 ' + real + (absorbed ? ' (방어 ' + absorbed + ')' : ''));
    if (B.ehp <= 0) { B.ehp = 0; win(); }
  }

  function dealToPlayer(raw) {
    const st = FG.state, FX = FG.fx;
    let dmg = raw;
    const absorbed = Math.min(B.pBlock, dmg);
    B.pBlock -= absorbed;
    const real = dmg - absorbed;
    st.hp -= real;

    const node = $('#battle-player');
    const power = real >= 20 ? 3 : (real >= 10 ? 2 : 1);
    FX.impact(node, { dir: -1, power: power, slash: real > 0, color: '#e05555' });
    if (real > 0) {
      FX.shake(power);
      FX.hurtVignette();
      FX.popNumber(node, '-' + real, power >= 3 ? 'big' : 'dmg');
    }
    if (absorbed > 0) { FX.shieldPop(node); FX.popNumber(node, '🛡 ' + absorbed, 'block'); }

    pushLog(B.mon.name + '의 공격 → 피해 ' + real + (absorbed ? ' (방어 ' + absorbed + ')' : ''));
    // 반격
    if (B.pThorns > 0 && real >= 0) {
      B.ehp -= B.pThorns;
      pushLog('가시 반격 ' + B.pThorns + '!');
      if (B.ehp <= 0) { B.ehp = 0; win(); return; }
    }
    if (st.hp <= 0) { st.hp = 0; lose(); }
  }

  function flash(sel) {
    const n = $(sel);
    n.classList.add('hit');
    setTimeout(() => n.classList.remove('hit'), 300);
  }

  /* ================= 카드 사용 ================= */
  function playCard(idx) {
    if (!B || B.over || B.acting) return;
    const c = B.hand[idx];
    if (!c) return;
    const def = D.CARDS[c.def];
    if (def.cost > B.energy) { ui.toast('에너지가 부족합니다.', 'bad'); return; }

    B.energy -= def.cost;
    const node = $('#hand') ? $('#hand').children[idx] : null;
    B.hand.splice(idx, 1);

    const orb = $('#energy-orb');
    if (orb && def.cost > 0) {
      orb.classList.remove('fx-spend'); void orb.offsetWidth; orb.classList.add('fx-spend');
    }

    const e = C.cardEffects(c);
    // 카드가 무대로 날아간 뒤 효과가 터지도록 살짝 지연
    FG.fx.playCard(node, () => {});
    applyEffects(e, def);

    if (e.exhaust) B.exhaust.push(c);
    else B.discard.push(c);

    if (!B.over) render();
  }

  function applyEffects(e, def) {
    const st = FG.state;
    let baseDmg = 0;

    if (e.dmg != null) baseDmg = e.dmg;
    if (e.dmgPerCodex != null) baseDmg = e.dmgPerCodex * C.codexCount(st);
    if (e.dmgPerBlock != null) baseDmg = Math.round(e.dmgPerBlock * B.pBlock);

    if (baseDmg > 0) {
      const times = e.times || 1;
      for (let i = 0; i < times; i++) {
        if (B.over) break;
        let dmg = baseDmg + B.pStr + B.atkStat;
        if (B.pWeak > 0) dmg = Math.round(dmg * 0.75);
        dealToEnemy(Math.max(0, Math.round(dmg)), def.name);
      }
    }
    if (B.over) return;

    const FX = FG.fx, pNode = $('#battle-player'), eNode = $('#battle-enemy');
    let gainedBlock = 0;
    if (e.block != null) { B.pBlock += e.block; gainedBlock += e.block; }
    if (e.blockPerCard != null) { const b = e.blockPerCard * B.hand.length; B.pBlock += b; gainedBlock += b; }
    if (gainedBlock > 0) { FX.shieldPop(pNode); FX.popNumber(pNode, '+' + gainedBlock + ' 방어', 'block'); }
    if (e.draw != null) { drawCards(e.draw); FX.popNumber(pNode, '+' + e.draw + ' 뽑기', 'buff'); }
    if (e.energy != null) { B.energy += e.energy; FX.popNumber(pNode, '+' + e.energy + ' 에너지', 'buff'); }
    if (e.heal != null) {
      st.hp = Math.min(st.hpMax, st.hp + e.heal);
      FX.healBurst(pNode); FX.popNumber(pNode, '+' + e.heal, 'heal');
      pushLog('체력 ' + e.heal + ' 회복.');
    }
    if (e.vuln != null) { B.eVuln += e.vuln; FX.popNumber(eNode, '취약 +' + e.vuln, 'buff'); pushLog(B.mon.name + ' 취약 +' + e.vuln); }
    if (e.weak != null) { B.eWeak += e.weak; FX.popNumber(eNode, '약화 +' + e.weak, 'buff'); pushLog(B.mon.name + ' 약화 +' + e.weak); }
    if (e.strength != null) { B.pStr += e.strength; FX.popNumber(pNode, '힘 +' + e.strength, 'buff'); pushLog('힘 +' + e.strength); }
    if (e.thorns != null) { B.pThorns += e.thorns; FX.popNumber(pNode, '가시 +' + e.thorns, 'buff'); pushLog('가시 +' + e.thorns); }
    if (e.drawPerTurn != null) { B.pDrawPerTurn += e.drawPerTurn; FX.popNumber(pNode, '뽑기 +' + e.drawPerTurn, 'buff'); pushLog('매 턴 뽑기 +' + e.drawPerTurn); }
    if (e.selfDmg != null) {
      st.hp -= e.selfDmg;
      pushLog('반동 피해 ' + e.selfDmg + '.');
      if (st.hp <= 0) { st.hp = 0; lose(); }
    }
  }

  /* ================= 포션 ================= */
  function openPotions() {
    const st = FG.state;
    const pots = st.inventory.filter(i => {
      const def = C.itemDef(i);
      return def && def.type === 'consumable' && def.inBattle;
    });
    const entries = pots.map(it => ({
      value: it.uid,
      html: '<span class="l-icon">' + C.displayIcon(it) + '</span>' +
        '<div style="flex:1"><div>' + C.itemName(it) + ' <b>×' + it.stacks + '</b></div>' +
        '<div class="muted small">' + ui.describeUse(C.itemDef(it).use) + '</div></div>'
    }));
    ui.chooser('🧪 포션 사용', entries, uid => usePotion(uid));
  }

  function usePotion(uid) {
    const st = FG.state;
    const it = C.Inv.get(st.inventory, uid);
    if (!it) return;
    const def = C.itemDef(it);
    const use = def.use;
    if (use.k === 'heal') { st.hp = Math.min(st.hpMax, st.hp + use.v); pushLog('포션: 체력 +' + use.v); }
    else if (use.k === 'strength') { B.pStr += use.v; pushLog('포션: 힘 +' + use.v); }
    else if (use.k === 'block') { B.pBlock += use.v; pushLog('포션: 방어 +' + use.v); }
    else if (use.k === 'draw') { drawCards(use.v); pushLog('포션: ' + use.v + '장 뽑기'); }
    it.stacks--;
    if (it.stacks <= 0) C.Inv.remove(st.inventory, uid);
    render();
  }

  /* ================= 승리 / 패배 / 도망 ================= */
  function win() {
    if (B.over) return;
    B.over = true;
    const st = FG.state, mon = B.mon;
    const R = D.RARITY[B.rarity];
    const t = C.totalStats(st);

    const gold = Math.round(U.ri(mon.gold[0], mon.gold[1]) * R.mult);
    const xp = Math.round(mon.xp * R.mult);
    st.gold += gold;
    const ups = C.addXp(st, xp);
    st.stats.battlesWon++;
    C.recordCodex(st, mon.id, B.rarity);

    // 사체 + 추가 전리품
    const loot = [];
    const corpse = C.makeCorpse(mon, B.rarity);
    loot.push(corpse);

    const extra = 1 + Math.floor(t.luck / 6) + B.ri;
    for (let i = 0; i < extra; i++) {
      if (U.chance(0.55)) {
        const defId = U.pick(mon.salvage);
        loot.push(C.makeItem(defId, { stacks: U.ri(1, 2) }));
      }
    }
    // 장비 드랍
    if (U.chance(0.22 + t.luck * 0.012 + B.ri * 0.05)) {
      const types = ['rod', 'reel', 'lure', 'bait', 'hat', 'outfit', 'weapon', 'knife'];
      const type = U.pick(types);
      const pool = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].type === type && D.ITEMS[id].tier <= mon.tier);
      if (pool.length) {
        const rar = C.rollRarity(t.rarityBonus + B.ri * 2, Math.min(5, mon.tier));
        loot.push(C.makeItem(U.pick(pool), { rarity: rar }));
      }
    }
    // 카드 드랍
    let cardGot = null;
    if (U.chance(0.30 + B.ri * 0.06)) {
      const map = { common: 'common', magic: 'magic', rare: 'rare', epic: 'epic', legend: 'epic', mythic: 'epic' };
      const want = map[B.rarity] || 'common';
      let pool = D.CARD_LIST.filter(id => D.CARDS[id].rarity === want);
      if (!pool.length) pool = D.CARD_LIST;
      cardGot = C.makeCard(U.pick(pool));
      st.cards.push(cardGot);
    }

    let overflow = 0;
    const kept = [];
    loot.forEach(it => {
      if (C.Inv.add(st.inventory, it)) kept.push(it);
      else { overflow += C.valueOf(it); st.gold += C.valueOf(it); }
    });

    let html = '<h2 style="color:#6ee7a0">승리!</h2>';
    html += '<p class="center">' + C.spr(mon.id, mon.icon) + ' <span class="r-' + B.rarity + '">' + mon.name + '</span> 을(를) 잡았다.</p>';
    html += '<div class="loot-list">';
    html += '<div class="loot-row"><span class="l-icon">🪙</span><div style="flex:1">골드 <b style="color:#ffd75e">+' + U.fmt(gold) + '</b></div></div>';
    html += '<div class="loot-row"><span class="l-icon">✨</span><div style="flex:1">경험치 <b>+' + xp + '</b></div></div>';
    kept.forEach(it => {
      html += '<div class="loot-row"><span class="l-icon">' + C.displayIcon(it) + '</span>' +
        '<div style="flex:1"><span class="r-' + it.rarity + '">' + C.displayName(it) + '</span>' +
        (it.stacks > 1 ? ' <b>×' + it.stacks + '</b>' : '') + '</div></div>';
    });
    if (cardGot) {
      html += '<div class="loot-row"><span class="l-icon">🃏</span><div style="flex:1">카드 획득: <b>' + C.cardName(cardGot) + '</b></div></div>';
    }
    html += '</div>';
    if (overflow) html += '<p class="center muted small">인벤토리가 가득 차 일부는 자동 판매되었습니다 (+' + U.fmt(overflow) + 'G).</p>';
    html += '<p class="center muted small">사체는 인벤토리에서 <b>칼로 분해</b>할 수 있습니다.</p>';
    if (ups) html += '<p class="center" style="color:#6ee7a0">레벨 업! Lv.' + st.level + '</p>';

    C.save(st);
    ui.modal(html, [
      { label: '🎣 계속 낚시', fn: () => { ui.show('fishing'); FG.fishing.reset(); } },
      { label: '🎒 인벤토리', cls: 'ghost', fn: () => ui.show('inventory') }
    ]);
    ui.refreshHud();
  }

  function lose() {
    if (B.over) return;
    B.over = true;
    const st = FG.state;
    st.stats.battlesLost++;
    const lost = Math.floor(st.gold * 0.2);
    st.gold -= lost;
    st.hp = Math.max(1, Math.floor(st.hpMax * 0.3));

    C.save(st);
    ui.modal(
      '<h2 style="color:#e05555">패배…</h2>' +
      '<p class="center">' + B.mon.name + '에게 끌려 내려갔다.</p>' +
      '<p class="center muted">골드 ' + U.fmt(lost) + ' 손실 · 체력 ' + st.hp + '로 회복</p>' +
      '<p class="center muted small">상점에서 휴식하거나 포션을 준비하세요.</p>',
      [{ label: '지도로', fn: () => ui.show('map') }]
    );
    ui.refreshHud();
  }

  function flee() {
    if (B.over) return;
    ui.modal('<h2>도망치시겠습니까?</h2><p class="center muted">전리품을 얻지 못하고 골드 10%를 잃습니다.</p>', [
      {
        label: '도망친다', cls: 'danger', fn: () => {
          B.over = true;
          const st = FG.state;
          const lost = Math.floor(st.gold * 0.1);
          st.gold -= lost;
          ui.toast('도망쳤습니다. 골드 ' + U.fmt(lost) + ' 손실.', 'bad');
          C.save(st);
          ui.show('fishing'); FG.fishing.reset(); ui.refreshHud();
        }
      },
      { label: '계속 싸운다', cls: 'ghost' }
    ]);
  }

  /* ================= 렌더 ================= */
  function render() {
    if (!B) return;
    const st = FG.state;

    // 적
    setTrail('#enemy-hp-fill', B.ehp / B.ehpMax * 100);
    $('#enemy-hp-fill').style.width = (B.ehp / B.ehpMax * 100) + '%';
    $('#enemy-hp-text').textContent = B.ehp + ' / ' + B.ehpMax;
    $('#enemy-status').innerHTML = chips([
      B.eBlock > 0 ? ['blk', '🛡️ ' + B.eBlock] : null,
      B.eVuln > 0 ? ['vuln', '취약 ' + B.eVuln] : null,
      B.eWeak > 0 ? ['weak', '약화 ' + B.eWeak] : null,
      B.eStr > 0 ? ['str', '힘 ' + B.eStr] : null
    ]);
    const intentBox = $('#enemy-intent');
    const nextTxt = intentText();
    if (intentBox.innerHTML !== nextTxt) {
      intentBox.innerHTML = nextTxt;
      intentBox.classList.remove('fx-intent'); void intentBox.offsetWidth;
      intentBox.classList.add('fx-intent');
    }

    // 플레이어
    setTrail('#player-hp-fill', st.hp / st.hpMax * 100);
    $('#player-hp-fill').style.width = (st.hp / st.hpMax * 100) + '%';
    $('#player-hp-text').textContent = Math.max(0, st.hp) + ' / ' + st.hpMax;
    $('#player-status').innerHTML = chips([
      B.pBlock > 0 ? ['blk', '🛡️ ' + B.pBlock] : null,
      B.pStr > 0 ? ['str', '힘 ' + B.pStr] : null,
      B.pThorns > 0 ? ['str', '가시 ' + B.pThorns] : null,
      B.pWeak > 0 ? ['weak', '약화 ' + B.pWeak] : null
    ]);

    $('#energy-val').textContent = B.energy;
    $('#energy-orb').querySelector('small').textContent = '/' + B.energyMax;
    $('#pile-draw').textContent = B.draw.length;
    $('#pile-discard').textContent = B.discard.length;

    // 손패
    const hand = $('#hand');
    hand.innerHTML = '';
    B.hand.forEach((c, i) => {
      const def = D.CARDS[c.def];
      const n = ui.cardNode(c);
      if (def.cost > B.energy) n.classList.add('unplayable');
      n.onclick = () => playCard(i);
      // 카드 앞면에 이름·비용·설명이 이미 있으므로 툴팁은 달지 않는다
      n.style.animationDelay = (i * 45) + 'ms';
      hand.appendChild(n);
    });
  }

  // 체력바 뒤에 천천히 줄어드는 잔상을 둔다 (닳는 양이 눈에 보이도록)
  function setTrail(fillSel, pct) {
    const fill = $(fillSel);
    if (!fill) return;
    const bar = fill.parentNode;
    let trail = bar.querySelector('.trail');
    if (!trail) {
      trail = el('i', 'trail');
      trail.style.width = pct + '%';
      bar.insertBefore(trail, fill);
      return;
    }
    const cur = parseFloat(trail.style.width) || 0;
    // 늘어날 때(회복)는 즉시, 줄어들 때만 천천히 따라온다
    if (pct >= cur) trail.style.width = pct + '%';
    else setTimeout(() => { trail.style.width = pct + '%'; }, 40);
  }

  function chips(list) {
    return list.filter(Boolean).map(x => '<span class="status-chip ' + x[0] + '">' + x[1] + '</span>').join('');
  }

  function intentText() {
    const a = B.intent;
    if (!a) return '<span class="muted">…</span>';
    if (a.k === 'attack') {
      let dmg = Math.round(a.v * B.dmgScale + B.eStr);
      if (B.eWeak > 0) dmg = Math.round(dmg * 0.75);
      const times = a.times || 1;
      return '⚔️ 공격 <b style="color:#ff8a3d">' + dmg + '</b>' + (times > 1 ? ' ×' + times : '');
    }
    if (a.k === 'block') return '🛡️ 방어 <b>' + Math.round(a.v * B.dmgScale) + '</b>';
    if (a.k === 'buff') return '💪 강화 <b>+' + a.v + '</b>';
    if (a.k === 'debuff') return '🌫️ 약화 <b>' + a.v + '</b>';
    return '?';
  }

  /* ================= 초기화 ================= */
  function init() {
    $('#btn-end-turn').addEventListener('click', endTurn);
    $('#btn-flee').addEventListener('click', flee);
    $('#btn-potions').addEventListener('click', openPotions);
    window.addEventListener('keydown', e => {
      if (ui.currentScreen() !== 'battle' || !B || B.over) return;
      if (e.key === 'Enter') { e.preventDefault(); endTurn(); }
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 9) { e.preventDefault(); playCard(n - 1); }
    });
  }

  FG.battle = { start, init };
})(window.FG);
