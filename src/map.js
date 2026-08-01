/* =========================================================
   map.js — 세계 지도 (낚시터 / 상점 노드)
   ========================================================= */
(function (FG) {
  'use strict';
  const D = FG.data, C = FG.core, U = FG.U;
  const ui = FG.ui, $ = ui.$, el = ui.el;

  let selected = null;

  function isUnlocked(spotId) {
    return FG.state.unlockedSpots.indexOf(spotId) >= 0;
  }

  function render() {
    const st = FG.state;
    const nodes = $('#map-nodes');
    nodes.innerHTML = '';

    // 낚시터
    D.SPOTS.forEach(s => {
      const unlocked = isUnlocked(s.id);
      const n = el('div', 'map-node' + (unlocked ? '' : ' locked') + (selected === s.id ? ' selected' : ''));
      n.style.left = s.x + '%';
      n.style.top = s.y + '%';
      n.innerHTML =
        '<div class="pin">' + (unlocked ? C.spr(s.id, s.icon) : C.spr('ui_lock', '🔒')) + '</div>' +
        '<div class="label">' + s.name + '</div>' +
        '<div class="sub">' + (unlocked ? 'Lv.' + s.lvl + '+' : '🔒 Lv.' + s.lvl) + '</div>';
      n.onclick = () => { selected = s.id; render(); showSpot(s); };
      nodes.appendChild(n);
    });

    // 시설
    D.PLACES.forEach(p => {
      const n = el('div', 'map-node' + (selected === p.id ? ' selected' : ''));
      n.style.left = p.x + '%';
      n.style.top = p.y + '%';
      n.innerHTML =
        '<div class="pin">' + C.spr(p.id, p.icon) + '</div>' +
        '<div class="label">' + p.name + '</div>' +
        '<div class="sub">시설</div>';
      n.onclick = () => { selected = p.id; render(); showPlace(p); };
      nodes.appendChild(n);
    });

    drawRoutes();

    if (!selected) {
      $('#map-detail').innerHTML = '<p class="muted">지도에서 장소를 선택하세요.</p>';
    }
  }

  // 낚시터를 순서대로 잇는 항로. 다음 목적지는 강조하고, 미개척 구간은 흐리게.
  function drawRoutes() {
    const svg = document.getElementById('map-routes');
    if (!svg) return;
    let out = '';
    for (let i = 0; i < D.SPOTS.length - 1; i++) {
      const a = D.SPOTS[i], b = D.SPOTS[i + 1];
      const aOpen = isUnlocked(a.id), bOpen = isUnlocked(b.id);
      const cls = bOpen ? 'route open' : (aOpen ? 'route next' : 'route');
      // 살짝 휘어진 항로로 그린다
      const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.12;
      const my = (a.y + b.y) / 2 - (b.x - a.x) * 0.12;
      out += '<path class="' + cls + '" d="M' + a.x + ' ' + a.y +
             ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + b.x + ' ' + b.y + '"/>';
    }
    svg.innerHTML = out;
  }

  function tierDots(a, b) {
    let s = '';
    for (let i = 1; i <= 6; i++) s += (i >= a && i <= b) ? '★' : '☆';
    return s;
  }

  function showSpot(s) {
    const st = FG.state;
    const box = $('#map-detail');
    const unlocked = isUnlocked(s.id);
    box.innerHTML = '';

    box.appendChild(el('h3', null, C.spr(s.id, s.icon) + ' ' + s.name));
    box.appendChild(el('div', 'muted small', s.desc));
    box.appendChild(el('div', 'small', '몬스터 등급대 <span class="tierdots">' + tierDots(s.tiers[0], s.tiers[1]) + '</span>'));

    const actions = el('div', 'd-actions');
    if (unlocked) {
      const b = el('button', 'primary', '🎣 낚시하러 가기');
      b.onclick = () => {
        st.currentSpot = s.id;
        ui.show('fishing');
      };
      actions.appendChild(b);
    } else if (st.level < s.lvl) {
      actions.appendChild(el('div', 'muted', '🔒 레벨 ' + s.lvl + ' 이상 필요 (현재 Lv.' + st.level + ')'));
    } else {
      const b = el('button', 'primary', '🔓 개척하기 (🪙 ' + U.fmt(s.cost) + ')');
      b.disabled = st.gold < s.cost;
      b.onclick = () => {
        if (st.gold < s.cost) return;
        st.gold -= s.cost;
        st.unlockedSpots.push(s.id);
        ui.toast(s.name + ' 개척 완료!', 'good');
        C.save(st);
        render(); showSpot(s); ui.refreshHud();
      };
      actions.appendChild(b);
      if (st.gold < s.cost) actions.appendChild(el('div', 'muted small', '골드가 ' + U.fmt(s.cost - st.gold) + ' 부족합니다.'));
    }
    box.appendChild(actions);
  }

  function showPlace(p) {
    const box = $('#map-detail');
    box.innerHTML = '';
    box.appendChild(el('h3', null, C.spr(p.id, p.icon) + ' ' + p.name));
    box.appendChild(el('div', 'muted small', p.desc));
    const actions = el('div', 'd-actions');
    const b = el('button', 'primary', '들어가기');
    b.onclick = () => ui.show(p.screen);
    actions.appendChild(b);
    box.appendChild(actions);
  }

  ui.onEnter.map = render;
  FG.map = { render };
})(window.FG);
