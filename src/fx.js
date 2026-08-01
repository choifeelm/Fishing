/* =========================================================
   fx.js — 전투 연출 (피해 숫자 / 화면 흔들림 / 타격 / 카드 연출)
   순수 DOM + CSS 애니메이션. 캔버스를 쓰지 않는다.
   ========================================================= */
(function (FG) {
  'use strict';
  const ui = FG.ui, $ = ui.$, el = ui.el;

  function layer() {
    let l = $('#fx-layer');
    if (!l) {
      l = el('div', null);
      l.id = 'fx-layer';
      document.body.appendChild(l);
    }
    return l;
  }

  const reduced = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function centerOf(node) {
    if (!node) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const r = node.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  /* ================= 떠오르는 숫자 ================= */
  // kind: dmg | big | block | heal | buff | miss
  function popNumber(target, text, kind) {
    const p = centerOf(target);
    const n = el('div', 'fx-num fx-' + (kind || 'dmg'), text);
    // 같은 자리에 겹치지 않도록 살짝 흩뿌린다
    n.style.left = (p.x + (Math.random() * 46 - 23)) + 'px';
    n.style.top = (p.y - 18 + (Math.random() * 20 - 10)) + 'px';
    layer().appendChild(n);
    setTimeout(() => n.remove(), 1100);
  }

  /* ================= 화면 흔들림 ================= */
  let shakeTimer = null;
  function shake(power) {
    if (reduced()) return;
    const stage = $('#battle-stage');
    if (!stage) return;
    const lv = power >= 3 ? 'hard' : (power >= 2 ? 'mid' : 'soft');
    stage.classList.remove('fx-shake-soft', 'fx-shake-mid', 'fx-shake-hard');
    // 리플로우를 강제해 같은 애니메이션을 다시 재생시킨다
    void stage.offsetWidth;
    stage.classList.add('fx-shake-' + lv);
    clearTimeout(shakeTimer);
    shakeTimer = setTimeout(() => {
      stage.classList.remove('fx-shake-soft', 'fx-shake-mid', 'fx-shake-hard');
    }, 460);
  }

  /* ================= 타격 ================= */
  // 대상에 섬광 + 밀려남 + 충격파
  function impact(target, opts) {
    opts = opts || {};
    if (!target) return;
    const dir = opts.dir || 1;
    const power = opts.power || 1;

    if (!reduced()) {
      target.classList.remove('fx-knock-l', 'fx-knock-r');
      void target.offsetWidth;
      target.classList.add(dir > 0 ? 'fx-knock-r' : 'fx-knock-l');
      setTimeout(() => target.classList.remove('fx-knock-l', 'fx-knock-r'), 360);
    }

    // 하얀 섬광
    const por = target.querySelector('.portrait') || target;
    por.classList.add('fx-flash');
    setTimeout(() => por.classList.remove('fx-flash'), 180);

    // 충격 링
    const p = centerOf(por);
    const ring = el('div', 'fx-ring' + (power >= 2 ? ' big' : ''));
    ring.style.left = p.x + 'px';
    ring.style.top = p.y + 'px';
    layer().appendChild(ring);
    setTimeout(() => ring.remove(), 520);

    // 베기 자국
    if (opts.slash) {
      const s = el('div', 'fx-slash');
      s.style.left = p.x + 'px';
      s.style.top = p.y + 'px';
      s.style.transform = 'translate(-50%,-50%) rotate(' + (Math.random() * 50 - 25 - 20) + 'deg)';
      layer().appendChild(s);
      setTimeout(() => s.remove(), 340);
    }

    // 파편
    if (!reduced() && opts.debris !== false) {
      const count = Math.min(10, 4 + Math.round(power * 3));
      for (let i = 0; i < count; i++) {
        const d = el('div', 'fx-debris');
        const ang = Math.random() * Math.PI * 2;
        const dist = 30 + Math.random() * 60 * power;
        d.style.left = p.x + 'px';
        d.style.top = p.y + 'px';
        d.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
        d.style.setProperty('--dy', (Math.sin(ang) * dist - 20) + 'px');
        d.style.background = opts.color || '#ff9a5c';
        layer().appendChild(d);
        setTimeout(() => d.remove(), 620);
      }
    }
  }

  /* ================= 방어 ================= */
  function shieldPop(target) {
    if (!target) return;
    const p = centerOf(target.querySelector('.portrait') || target);
    const s = el('div', 'fx-shield');
    s.style.left = p.x + 'px';
    s.style.top = p.y + 'px';
    layer().appendChild(s);
    setTimeout(() => s.remove(), 620);
  }

  /* ================= 회복 ================= */
  function healBurst(target) {
    if (!target) return;
    const p = centerOf(target.querySelector('.portrait') || target);
    for (let i = 0; i < 8; i++) {
      const d = el('div', 'fx-spark');
      d.style.left = (p.x + (Math.random() * 60 - 30)) + 'px';
      d.style.top = (p.y + (Math.random() * 40 - 10)) + 'px';
      d.style.animationDelay = (i * 45) + 'ms';
      layer().appendChild(d);
      setTimeout(() => d.remove(), 900 + i * 45);
    }
  }

  /* ================= 카드 사용 연출 ================= */
  // 손패의 카드가 무대 중앙으로 날아가 커졌다가 사라진다
  function playCard(cardNode, onArrive) {
    if (!cardNode || reduced()) { if (onArrive) onArrive(); return; }
    const r = cardNode.getBoundingClientRect();
    const stage = $('#battle-stage');
    const sr = stage ? stage.getBoundingClientRect()
                     : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };

    const ghost = cardNode.cloneNode(true);
    ghost.classList.add('fx-card-ghost');
    ghost.style.left = r.left + 'px';
    ghost.style.top = r.top + 'px';
    ghost.style.width = r.width + 'px';
    ghost.style.height = r.height + 'px';
    layer().appendChild(ghost);

    const tx = sr.left + sr.width / 2 - (r.left + r.width / 2);
    const ty = sr.top + sr.height * 0.62 - (r.top + r.height / 2);

    requestAnimationFrame(() => {
      ghost.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(1.35) rotate(2deg)';
      ghost.style.opacity = '1';
    });
    setTimeout(() => {
      ghost.classList.add('fx-card-burst');
      if (onArrive) onArrive();
    }, 220);
    setTimeout(() => ghost.remove(), 520);
  }

  /* ================= 턴 배너 ================= */
  function banner(text, kind) {
    const b = el('div', 'fx-banner ' + (kind || ''), text);
    layer().appendChild(b);
    setTimeout(() => b.remove(), 1200);
  }

  /* ================= 화면 가장자리 붉은 섬광 ================= */
  function hurtVignette() {
    let v = $('#fx-vignette');
    if (!v) {
      v = el('div', null); v.id = 'fx-vignette';
      layer().appendChild(v);
    }
    v.classList.remove('on');
    void v.offsetWidth;
    v.classList.add('on');
  }

  /* ================= 정리 ================= */
  function clear() {
    const l = $('#fx-layer');
    if (l) l.innerHTML = '';
  }

  /* ================= 배경 기포 ================= */
  // 전투 무대에 떠오르는 기포를 한 번만 만들어 둔다 (CSS 애니메이션이 굴린다)
  let bubblesReady = false;
  function initBubbles() {
    if (bubblesReady) return;
    const box = $('#battle-bg');
    if (!box) return;
    bubblesReady = true;
    if (reduced()) return;
    const n = 16;
    let html = '';
    for (let i = 0; i < n; i++) {
      const size = 3 + Math.random() * 9;
      const dur = 9 + Math.random() * 12;
      html += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;' +
              'width:' + size.toFixed(1) + 'px;height:' + size.toFixed(1) + 'px;' +
              'animation-duration:' + dur.toFixed(1) + 's;' +
              'animation-delay:-' + (Math.random() * dur).toFixed(1) + 's;' +
              '--drift:' + (Math.random() * 60 - 30).toFixed(0) + 'px"></i>';
    }
    box.innerHTML = html;
  }

  FG.fx = { popNumber, shake, impact, shieldPop, healBurst, playCard, banner, hurtVignette, clear, initBubbles };
})(window.FG);
