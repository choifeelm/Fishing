/* =========================================================
   fishing.js — 낚시터: 캐스팅 / 입질 / 릴링 미니게임 / 전리품
   ========================================================= */
(function (FG) {
  'use strict';
  const D = FG.data, C = FG.core, U = FG.U;
  const ui = FG.ui, $ = ui.$, el = ui.el;

  /* ================= 상태 ================= */
  let phase = 'idle';       // idle | casting | waiting | bite | fight
  let raf = null, lastT = 0;
  let castPower = 0, castDir = 1, castLocked = 0;
  let biteTimer = 0, biteWindow = 0;
  let holding = false;

  const fight = {
    fishPos: 50, fishTarget: 50, fishSpeed: 30, retarget: 0,
    zonePos: 50, zoneVel: 0, zoneW: 16,
    progress: 0, tension: 0, tensionCap: 100,
    tensionRate: 18, progRate: 12,
    timeLeft: 20, timeMax: 20,
    pending: null
  };

  function spot() { return D.SPOT_BY_ID[FG.state.currentSpot] || D.SPOTS[0]; }

  /* ================= 화면 진입/이탈 ================= */
  ui.onEnter.fishing = function () {
    const s = spot();
    $('#fish-spot-name').innerHTML = C.spr(s.id, s.icon) + ' ' + s.name;
    $('#fish-scene').dataset.spot = s.id;   // 낚시터별 색 테마
    $('#fish-spot-info').innerHTML =
      '등급대 <span class="tierdots">' + dots(s.tiers[0], s.tiers[1]) + '</span>';
    reset();
    renderGear();
    initMotes();
    if (want3d()) apply3d(true); else apply3d(false);
    if (scene3d) scene3d.setSpot(s.id);   // 낚시터별 수중 지형
  };
  ui.onLeave.fishing = function () {
    stopLoop(); reset();
    if (scene3d) scene3d.stop();   // 화면 밖에서는 GPU 를 놀린다
  };

  // 물속 부유물은 한 번만 만들어 두고 CSS 가 굴린다
  let motesReady = false;
  function initMotes() {
    if (motesReady) return;
    const box = $('#fish-motes');
    if (!box) return;
    motesReady = true;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let html = '';
    for (let i = 0; i < 22; i++) {
      const sz = (1 + Math.random() * 2.6).toFixed(1);
      const dur = (12 + Math.random() * 16).toFixed(1);
      html += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;' +
              'top:' + (30 + Math.random() * 70).toFixed(1) + '%;' +
              'width:' + sz + 'px;height:' + sz + 'px;' +
              'animation-duration:' + dur + 's;animation-delay:-' + (Math.random() * dur).toFixed(1) + 's"></i>';
    }
    box.innerHTML = html;
  }

  function dots(a, b) {
    let t = '';
    for (let i = 1; i <= 6; i++) t += (i >= a && i <= b) ? '★' : '☆';
    return t;
  }

  function reset() {
    phase = 'idle';
    holding = false;
    stopLoop();
    $('#cast-meter').classList.add('hidden');
    $('#fight-ui').classList.add('hidden');
    $('#fish-bobber').classList.remove('bite');
    $('#fish-bobber').style.left = '50%';
    $('#fish-bobber').style.top = '-14px';
    updateLine();
    if (scene3d) scene3d.setBobber(50);
    $('#btn-cast').disabled = false;
    $('#btn-cast').textContent = '🎣 캐스팅';
    msg('캐스팅하여 낚시를 시작하세요');
    notify3d();
  }

  function msg(t) { $('#fish-message').innerHTML = t; }

  /* ================= 3D 씬 (선택) ================= */
  // WebGL 이 없거나 실패하면 조용히 2D 로 남는다.
  let scene3d = null, use3d = false;
  const KEY_3D = 'abyss-angler-3d';

  function want3d() {
    try { return localStorage.getItem(KEY_3D) === '1'; } catch (e) { return false; }
  }
  function set3d(on) {
    try { localStorage.setItem(KEY_3D, on ? '1' : '0'); } catch (e) {}
  }

  function ensure3d() {
    if (scene3d) return scene3d;
    if (!FG.fish3d || !FG.voxels) return null;
    const cv = $('#fish-canvas');
    if (!cv) return null;
    try { scene3d = FG.fish3d.create(cv); FG.__scene3d = scene3d; } catch (e) { console.warn('3D 초기화 실패', e); scene3d = null; }
    return scene3d;
  }

  function apply3d(on) {
    const scene = on ? ensure3d() : scene3d;
    if (on && !scene) {
      ui.toast('이 기기에서는 3D 를 쓸 수 없습니다.', 'bad');
      use3d = false;
    } else {
      use3d = on;
    }
    document.getElementById('fish-scene').classList.toggle('is3d', use3d);
    const btn = $('#btn-3d');
    if (btn) { btn.textContent = use3d ? '3D' : '2D'; btn.classList.toggle('on', use3d); }
    if (scene) { use3d ? scene.start() : scene.stop(); }
    set3d(use3d);
    if (use3d && scene) scene.setPhase(phase, null);
  }

  function toggle3d() { apply3d(!use3d); }

  // 낚시 단계가 바뀔 때 3D 씬에 알린다
  function notify3d(info) {
    if (use3d && scene3d) scene3d.setPhase(phase, info);
  }

  // 화면 왼쪽 위(낚싯대 끝)에서 찌까지 줄을 잇는다
  function updateLine() {
    const line = $('#fish-line'), bob = $('#fish-bobber'), scene = $('#fish-scene');
    if (!line || !bob || !scene) return;
    const sr = scene.getBoundingClientRect(), br = bob.getBoundingClientRect();
    if (!sr.width) return;
    const x0 = 0, y0 = sr.height * 0.07;                    // 낚싯대 끝(화면 밖 왼쪽 위)
    const x1 = br.left - sr.left + br.width / 2;
    const y1 = br.top - sr.top + br.height / 2;
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    line.style.width = len + 'px';
    line.style.left = x0 + 'px';
    line.style.top = y0 + 'px';
    line.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
  }

  /* ================= 장비 표시 ================= */
  function renderGear() {
    const st = FG.state, t = C.totalStats(st);
    const strip = $('#fish-gear');
    strip.innerHTML = '';
    ['rod', 'reel', 'lure', 'bait'].forEach(slot => {
      const S = D.SLOTS.find(x => x.id === slot);
      const it = st.equipped[slot];
      const chip = el('div', 'gear-chip');
      const name = it ? C.itemName(it) : '없음';
      const stackTxt = (it && it.type === 'bait') ? ' ×' + it.stacks : '';
      chip.innerHTML = '<span class="g-icon">' + (it ? C.displayIcon(it) : C.spr('slot_' + slot, S.icon)) + '</span>' +
        '<span class="' + (it ? 'r-' + it.rarity : 'muted') + '">' + name + stackTxt + '</span>';
      if (it) ui.bindTooltip(chip, () => ui.itemTooltip(it));
      strip.appendChild(chip);
    });
    const info = el('div', 'gear-chip');
    info.innerHTML = '<span class="g-icon">📈</span><span class="muted">등급 보정 ' +
      '<b style="color:#4ec9d4">+' + (t.rarityBonus + st.lureFreshness) + '</b>' +
      ' · 몬스터 <b style="color:#4ec9d4">' + monsterChance(t) + '%</b></span>';
    strip.appendChild(info);

    $('#freshness-val').textContent = st.lureFreshness;
  }

  function monsterChance(t) {
    return Math.min(85, Math.round(26 + t.monsterRate));
  }

  /* ================= 루어 교체 (신선도 상승) ================= */
  function swapLure() {
    const st = FG.state;
    const lures = st.inventory.filter(i => i.type === 'lure');
    const entries = lures.map(it => ({
      value: it.uid,
      html: '<span class="l-icon">' + C.displayIcon(it) + '</span>' +
        '<div style="flex:1"><div class="r-' + it.rarity + '">' + C.itemName(it) + '</div>' +
        '<div class="muted small">등급 보정 +' + (C.itemStats(it).rarityBonus || 0) +
        ' · 몬스터 +' + (C.itemStats(it).monsterRate || 0) + '%</div></div>' +
        (isFresh(it) ? '<b style="color:#6ee7a0">신선 +3</b>' : '<b class="muted">+1</b>')
    }));
    ui.chooser('🪝 루어 교체 — 새로운 루어일수록 고등급 몬스터가 낚입니다', entries, uid => {
      const it = C.Inv.get(st.inventory, uid);
      if (!it) return;
      const gain = isFresh(it) ? 3 : 1;
      const old = st.equipped.lure;
      C.Inv.remove(st.inventory, uid);
      st.equipped.lure = it;
      it.x = -1; it.y = -1;
      if (old) {
        if (!C.Inv.add(st.inventory, old)) {
          st.equipped.lure = old; // 되돌림
          C.Inv.add(st.inventory, it);
          ui.toast('인벤토리 공간이 부족합니다.', 'bad');
          return;
        }
      }
      // 최근 사용 기록
      st.recentLures = st.recentLures || [];
      st.recentLures.unshift(it.def);
      st.recentLures = st.recentLures.slice(0, 3);
      st.lastLureDef = it.def;

      st.lureFreshness = Math.min(6, st.lureFreshness + gain);
      C.recomputeHp(st);
      ui.toast('루어 교체! 신선도 +' + gain + ' (현재 ' + st.lureFreshness + ')', 'good');
      renderGear(); ui.refreshHud(); C.save(st);
    });
  }

  function isFresh(it) {
    const st = FG.state;
    const recent = st.recentLures || [];
    return recent.indexOf(it.def) < 0;
  }

  /* ================= 캐스팅 ================= */
  function startCast() {
    if (phase !== 'idle') return;
    const st = FG.state;
    if (!st.equipped.rod) { ui.toast('낚싯대를 장착하세요.', 'bad'); return; }
    phase = 'casting';
    notify3d();
    castPower = 0; castDir = 1;
    $('#cast-meter').classList.remove('hidden');
    $('#btn-cast').textContent = '⏹️ 멈추기!';
    msg('클릭하여 캐스팅 거리 결정');
    startLoop();
  }

  function lockCast() {
    castLocked = castPower;
    phase = 'waiting';
    notify3d();
    $('#cast-meter').classList.add('hidden');
    $('#btn-cast').disabled = true;
    $('#btn-cast').textContent = '⏳ 대기 중…';

    const bob = $('#fish-bobber');
    bob.style.left = (18 + castLocked * 0.64) + '%';
    bob.style.top = '4px';
    updateLine();
    if (scene3d) scene3d.setBobber(18 + castLocked * 0.64);   // 3D 찌도 캐스팅 지점으로

    const t = C.totalStats(FG.state);
    const speed = 1 + t.biteSpeed / 100;
    biteTimer = U.rand(1.1, 3.6) / speed;
    msg('…찌를 지켜보세요');
    consumeBait();
  }

  function consumeBait() {
    const st = FG.state;
    const b = st.equipped.bait;
    if (!b) return;
    b.stacks--;
    if (b.stacks <= 0) {
      st.equipped.bait = null;
      ui.toast('생먹이를 모두 소진했습니다.', 'bad');
    }
    renderGear();
  }

  function onBite() {
    phase = 'bite';
    notify3d();
    biteWindow = 1.05;
    $('#fish-bobber').classList.add('bite');
    msg('<span style="color:#ffd75e">지금! 클릭해서 챔질!</span>');
  }

  function hook() {
    $('#fish-bobber').classList.remove('bite');
    beginFight();
  }

  function missBite() {
    $('#fish-bobber').classList.remove('bite');
    msg('놓쳤습니다…');
    ui.toast('입질을 놓쳤습니다.', 'bad');
    setTimeout(reset, 900);
    phase = 'idle';
    stopLoop();
  }

  /* ================= 릴링 미니게임 ================= */
  function beginFight() {
    const st = FG.state, t = C.totalStats(st);
    st.stats.casts++;

    // 이번에 무엇이 낚였는지 미리 결정 (난이도 산출에 필요)
    fight.pending = rollCatch(t);
    const diff = fight.pending.difficulty;

    fight.fishPos = 50; fight.fishTarget = 50; fight.retarget = 0;
    fight.zonePos = 50; fight.zoneVel = 0;
    fight.zoneW = U.clamp(18 + t.control * 0.5, 16, 40);
    fight.fishSpeed = 22 + diff * 7;
    fight.progress = 0;
    fight.tension = 0;
    fight.tensionCap = 100 + t.tensionMax;
    // 낮은 난이도에서는 계속 감기만 해도 잡히고, 높은 난이도에서는
    // 장력이 먼저 차므로 손을 놓아 빼주는 리듬이 필요해진다.
    fight.tensionRate = 13 + diff * 2.3;
    fight.progRate = 19 + t.fishPower * 0.55;
    // 제한 시간: 손을 놓고 방치하면 물고기가 도망친다
    fight.timeMax = U.clamp(22 + t.control * 0.18, 22, 32);
    fight.timeLeft = fight.timeMax;

    phase = 'fight';
    // 걸린 것이 몬스터면 그 복셀을, 아니면 잡동사니를 보여준다
    const pend = fight.pending;
    let sprId = null;
    if (pend) {
      if (pend.kind === 'monster') sprId = pend.monster.id;
      else if (pend.kind === 'junk') sprId = 'junk_boot';
      else sprId = (st.equipped.lure && st.equipped.lure.def) || 'lure_jig';
    }
    notify3d({ spriteId: sprId });
    $('#fight-ui').classList.remove('hidden');
    $('#btn-cast').textContent = '🎣 릴링 중…';
    msg('');
    startLoop();
  }

  function updateFight(dt) {
    // 물고기 이동 (랜덤 워크)
    fight.retarget -= dt;
    if (fight.retarget <= 0) {
      fight.retarget = U.rand(0.32, 1.05);
      fight.fishTarget = U.rand(4, 96);
    }
    const dir = Math.sign(fight.fishTarget - fight.fishPos);
    fight.fishPos = U.clamp(fight.fishPos + dir * fight.fishSpeed * dt, 0, 100);

    // 플레이어 구역 (누르면 오른쪽, 놓으면 왼쪽으로 중력)
    const accel = holding ? 205 : -175;
    fight.zoneVel = U.clamp(fight.zoneVel + accel * dt, -66, 66);
    fight.zoneVel *= (1 - 2.0 * dt);
    fight.zonePos += fight.zoneVel * dt;
    const half = fight.zoneW / 2;
    if (fight.zonePos < half) { fight.zonePos = half; fight.zoneVel = 0; }
    if (fight.zonePos > 100 - half) { fight.zonePos = 100 - half; fight.zoneVel = 0; }

    // 판정
    const inZone = Math.abs(fight.fishPos - fight.zonePos) <= half;
    if (inZone) {
      fight.progress += fight.progRate * dt;
      fight.tension += fight.tensionRate * dt;
    } else {
      fight.progress -= 5 * dt;
      fight.tension -= 32 * dt;
    }
    fight.progress = U.clamp(fight.progress, 0, 100);
    fight.tension = Math.max(0, fight.tension);

    // 렌더
    $('#fight-fish').style.left = fight.fishPos + '%';
    const z = $('#fight-zone');
    z.style.left = (fight.zonePos - half) + '%';
    z.style.width = fight.zoneW + '%';
    z.style.background = inZone
      ? 'linear-gradient(rgba(110,231,160,.5),rgba(50,180,120,.42))'
      : 'linear-gradient(rgba(90,220,150,.22),rgba(40,150,100,.18))';
    if (use3d && scene3d) scene3d.setReel(fight.progress / 100, fight.fishPos);
    $('#fight-progress').style.width = fight.progress + '%';
    $('#fight-tension').style.width = Math.min(100, fight.tension / fight.tensionCap * 100) + '%';

    // 제한 시간
    fight.timeLeft -= dt;
    const tRatio = Math.max(0, fight.timeLeft / fight.timeMax);
    $('#fight-timer').style.width = (tRatio * 100) + '%';
    $('#fight-timer').parentNode.classList.toggle('low', tRatio < 0.3);

    if (fight.progress >= 100) { finishFight(true); return; }
    if (fight.tension >= fight.tensionCap) { finishFight(false, 'snap'); return; }
    if (fight.timeLeft <= 0) { finishFight(false, 'timeout'); return; }
  }

  function finishFight(success, reason) {
    phase = 'idle';
    stopLoop();
    holding = false;
    $('#fight-ui').classList.add('hidden');

    if (!success) {
      if (reason === 'timeout') {
        msg('<span style="color:#e05555">물고기가 도망쳤습니다…</span>');
        ui.toast('시간 초과 — 놓쳤습니다.', 'bad');
      } else {
        msg('<span style="color:#e05555">줄이 끊어졌습니다!</span>');
        ui.toast('장력 초과 — 놓쳤습니다.', 'bad');
      }
      fight.pending = null;
      decayFreshness();
      setTimeout(reset, 1100);
      return;
    }

    const result = fight.pending;
    fight.pending = null;
    decayFreshness();
    consumeBuffCast();
    resolveCatch(result);
  }

  function decayFreshness() {
    const st = FG.state;
    if (st.lureFreshness > 0) st.lureFreshness--;
    renderGear();
  }

  function consumeBuffCast() {
    const b = FG.state.buffs;
    if (b.luckCasts > 0) { b.luckCasts--; if (b.luckCasts === 0) b.luck = 0; }
    if (b.rarityCasts > 0) { b.rarityCasts--; if (b.rarityCasts === 0) b.rarity = 0; }
  }

  /* ================= 무엇이 낚이는가 ================= */
  function rollCatch(t) {
    const st = FG.state, s = spot();
    const bonus = t.rarityBonus + st.lureFreshness + (castLocked / 100) * 2;

    const mChance = monsterChance(t);
    const entries = [
      ['monster', mChance],
      ['gear', 15],
      ['card', 11],
      ['consumable', 12],
      ['material', 18],
      ['junk', Math.max(4, 22 - t.luck)]
    ];
    const kind = U.weighted(entries);
    const maxTierIdx = Math.min(5, s.tiers[1] - 1);
    const rarity = C.rollRarity(bonus, maxTierIdx);

    if (kind === 'monster') {
      const tier = pickMonsterTier(s, bonus);
      const pool = D.MONSTERS.filter(m => m.tier === tier);
      const mon = U.pick(pool.length ? pool : D.MONSTERS);
      return { kind: 'monster', monster: mon, rarity: rarity, difficulty: tier + rarityIdx(rarity) * 0.5 };
    }
    return { kind: kind, rarity: rarity, tierCap: s.tiers[1], difficulty: 1 + rarityIdx(rarity) * 0.7 };
  }

  function rarityIdx(r) { return D.RARITY_ORDER.indexOf(r); }

  // 루어 신선도 / 등급 보정이 높을수록 상위 티어 몬스터
  function pickMonsterTier(s, bonus) {
    const lo = s.tiers[0];
    let hi = s.tiers[1];
    if (bonus >= 7) hi = Math.min(6, hi + 1);
    const entries = [];
    for (let tt = lo; tt <= hi; tt++) {
      entries.push([tt, Math.pow(1 + bonus * 0.24, tt - lo)]);
    }
    return U.weighted(entries);
  }

  /* ================= 전리품 처리 ================= */
  function resolveCatch(res) {
    const st = FG.state;

    if (res.kind === 'monster') {
      reset();   // 낚시 UI를 먼저 정리해 두어야 전투에서 돌아와도 잠기지 않는다
      const R = D.RARITY[res.rarity];
      ui.modal(
        '<h2>' + C.spr(res.monster.id, res.monster.icon) + ' ' + res.monster.name + '</h2>' +
        '<p class="center"><span class="r-' + res.rarity + '">' + R.name + '</span> · 티어 ' + res.monster.tier + '</p>' +
        '<p class="center muted">몬스터가 낚였습니다! 전투를 시작합니다.</p>',
        [{ label: '⚔️ 전투 시작', fn: () => FG.battle.start(res.monster, res.rarity) }],
        { force: true }
      );
      return;
    }

    const got = generateLoot(res);
    const lootRows = [];
    let overflow = false;
    got.forEach(it => {
      if (it._virtual) { lootRows.push(it); return; }   // 카드: 인벤토리를 차지하지 않음
      if (C.Inv.add(st.inventory, it)) {
        lootRows.push(it);
      } else {
        overflow = true;
        st.gold += C.valueOf(it);
      }
    });

    st.stats.caught++;
    const xp = 3 + res.tierCap * 2 + rarityIdx(res.rarity) * 3;
    const ups = C.addXp(st, xp);

    let html = '<h2>🎣 낚아 올렸다!</h2><div class="loot-list">';
    lootRows.forEach(it => {
      const isCard = it.type === 'card';
      const icon = isCard ? C.spr(it.cardDef, D.CARDS[it.cardDef].art) : C.displayIcon(it);
      const name = isCard ? D.CARDS[it.cardDef].name : C.displayName(it);
      html += '<div class="loot-row"><span class="l-icon">' + icon + '</span>' +
        '<div style="flex:1"><span class="r-' + it.rarity + '">' + name + '</span>' +
        (it.stacks > 1 ? ' <b>×' + it.stacks + '</b>' : '') +
        '<div class="muted small">' + subLabel(it) + '</div></div></div>';
    });
    html += '</div><p class="center muted small">경험치 +' + xp + (overflow ? ' · 인벤토리가 가득 차 일부는 자동 판매되었습니다.' : '') + '</p>';
    if (ups) html += '<p class="center" style="color:#6ee7a0">레벨 업! Lv.' + st.level + '</p>';

    ui.modal(html, [{ label: '확인', fn: reset }]);
    ui.refreshHud();
    renderGear();
    C.save(st);
  }

  function subLabel(it) {
    const R = D.RARITY[it.rarity];
    if (it.type === 'card') return '카드';
    const def = C.itemDef(it);
    if (!def) return R.name;
    const typeName = (D.SLOTS.find(s => s.id === def.type) || {}).name ||
      (def.type === 'consumable' ? '소비 아이템' : '재료');
    return R.name + ' · ' + typeName;
  }

  function generateLoot(res) {
    const st = FG.state, t = C.totalStats(st);
    const out = [];
    const cap = res.tierCap;

    if (res.kind === 'gear') {
      const types = ['rod', 'reel', 'lure', 'bait', 'hat', 'outfit', 'weapon', 'knife'];
      const type = U.pick(types);
      const defId = pickDefByType(type, cap);
      if (defId) out.push(C.makeItem(defId, { rarity: res.rarity }));
    } else if (res.kind === 'consumable') {
      const pool = Object.keys(D.ITEMS).filter(id =>
        D.ITEMS[id].type === 'consumable' && D.ITEMS[id].tier <= cap);
      const defId = U.pick(pool.length ? pool : ['pot_hp_s']);
      out.push(C.makeItem(defId, { stacks: U.ri(1, 1 + Math.floor(t.luck / 5)) }));
    } else if (res.kind === 'material') {
      const pool = Object.keys(D.ITEMS).filter(id =>
        D.ITEMS[id].type === 'material' && !id.startsWith('junk_') && D.ITEMS[id].tier <= cap);
      const defId = U.pick(pool.length ? pool : ['mat_scale']);
      out.push(C.makeItem(defId, { stacks: U.ri(1, 2 + Math.floor(t.luck / 4)) }));
    } else if (res.kind === 'card') {
      // 카드는 인벤토리를 차지하지 않고 카드 보관함으로
      const cardDef = pickCardByRarity(res.rarity);
      const c = C.makeCard(cardDef);
      st.cards.push(c);
      ui.toast('카드 획득: ' + C.cardName(c), 'good');
      // 표시용 더미
      out.push({ uid: U.uid(), def: null, type: 'card', rarity: D.CARDS[cardDef].rarity, w: 1, h: 1, stacks: 1, cardDef: cardDef, _virtual: true });
      return out;
    } else { // junk
      const defId = U.pick(['junk_boot', 'junk_can', 'junk_weed']);
      out.push(C.makeItem(defId, { stacks: 1 }));
    }
    return out;
  }

  function pickDefByType(type, maxTier) {
    const pool = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].type === type && D.ITEMS[id].tier <= maxTier);
    if (!pool.length) return null;
    const entries = pool.map(id => [id, Math.pow(1.5, D.ITEMS[id].tier)]);
    return U.weighted(entries);
  }

  function pickCardByRarity(rarity) {
    // 장비 등급을 카드 등급으로 매핑 (카드는 common~epic)
    const map = { common: 'common', magic: 'magic', rare: 'rare', epic: 'epic', legend: 'epic', mythic: 'epic' };
    const want = map[rarity] || 'common';
    let pool = D.CARD_LIST.filter(id => D.CARDS[id].rarity === want);
    if (!pool.length) pool = D.CARD_LIST;
    return U.pick(pool);
  }

  /* ================= 루프 ================= */
  function startLoop() {
    if (raf) return;
    lastT = performance.now();
    raf = requestAnimationFrame(tick);
  }
  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  }
  function tick(now) {
    raf = null;
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    if (phase === 'casting') {
      castPower += castDir * 115 * dt;
      if (castPower >= 100) { castPower = 100; castDir = -1; }
      if (castPower <= 0) { castPower = 0; castDir = 1; }
      $('#cast-fill').style.width = castPower + '%';
    } else if (phase === 'waiting') {
      biteTimer -= dt;
      if (biteTimer <= 0) onBite();
    } else if (phase === 'bite') {
      biteWindow -= dt;
      if (biteWindow <= 0) { missBite(); return; }
    } else if (phase === 'fight') {
      updateFight(dt);
    }

    if (phase === 'casting' || phase === 'waiting' || phase === 'bite' || phase === 'fight') {
      raf = requestAnimationFrame(tick);
    }
  }

  /* ================= 입력 ================= */
  function onPrimary() {
    if (phase === 'idle') startCast();
    else if (phase === 'casting') lockCast();
    else if (phase === 'bite') hook();
  }

  function init() {
    $('#btn-cast').addEventListener('click', onPrimary);
    const b3 = $('#btn-3d');
    if (b3) b3.addEventListener('click', toggle3d);

    $('#btn-swap-lure').addEventListener('click', () => {
      if (phase !== 'idle') { ui.toast('낚시 중에는 교체할 수 없습니다.', 'bad'); return; }
      swapLure();
    });

    // 낚시 화면 누름 = 주 동작 (캐스팅 / 챔질), 릴링 중에는 누르고 있으면 감김
    // pointer 이벤트라 마우스와 터치가 같은 코드로 동작한다
    $('#fish-scene').addEventListener('pointerdown', e => {
      if (ui.currentScreen() !== 'fishing') return;
      if (phase === 'fight') { holding = true; e.preventDefault(); return; }
      onPrimary();
    });
    const release = () => { holding = false; };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    // 화면 밖으로 손가락이 나가도 놓은 것으로 처리
    window.addEventListener('blur', release);
    // 스페이스바 지원
    window.addEventListener('keydown', e => {
      if (ui.currentScreen() !== 'fishing') return;
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (phase === 'fight') holding = true;
      else if (!e.repeat) onPrimary();
    });
    window.addEventListener('keyup', e => {
      if (e.code === 'Space') holding = false;
    });
  }

  FG.fishing = { init, renderGear, reset };
  // 자동 테스트가 내부 상태를 들여다보는 창구 (게임 로직은 쓰지 않는다)
  FG.__fishPhase = () => phase;
  FG.__fightState = () => (phase === 'fight' ? { progress: fight.progress, tension: fight.tension, timeLeft: fight.timeLeft, fishPos: fight.fishPos } : null);
})(window.FG);
