/* =========================================================
   main.js — 부트스트랩
   ========================================================= */
(function (FG) {
  'use strict';
  const C = FG.core, U = FG.U, ui = FG.ui, $ = ui.$;

  function boot() {
    // 상태 로드
    const loaded = C.load();
    FG.state = loaded || C.newGame();

    // 내비게이션
    ui.$$('[data-nav]').forEach(b => {
      b.addEventListener('click', () => ui.show(b.dataset.nav));
    });
    $('#btn-save').addEventListener('click', () => {
      if (C.save(FG.state)) ui.toast('저장했습니다.', 'good');
      else ui.toast('저장에 실패했습니다.', 'bad');
    });

    // 모달 배경 클릭으로 닫기 방지 (선택 실수 방지) — ESC 로만 닫힘
    $('#modal-backdrop').addEventListener('click', ev => {
      if (ev.target.id === 'modal-backdrop') { /* 무시 */ }
    });
    window.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') ui.closeModal(true);
    });

    // 시스템 초기화
    FG.fishing.init();
    FG.battle.init();
    FG.inventory.init();
    FG.shops.init();

    ui.show('map');
    ui.refreshHud();

    // 자동 저장
    setInterval(() => C.save(FG.state), 20000);
    window.addEventListener('beforeunload', () => C.save(FG.state));

    if (!FG.state.seenIntro) {
      FG.state.seenIntro = true;
      intro();
    } else if (loaded) {
      ui.toast('저장된 게임을 불러왔습니다.', 'good');
    }
  }

  function intro() {
    ui.modal(
      '<h2>🎣 심연의 낚시꾼</h2>' +
      '<p class="center muted">물속에는 물고기만 있는 게 아니다.</p>' +
      '<div class="loot-list">' +
      '<div class="loot-row"><span class="l-icon">🎣</span><div style="flex:1"><b>낚시</b><div class="muted small">캐스팅 → 입질에 챔질 → 릴링. 화면을 <b>누르고 있으면</b> 릴을 감고, 놓으면 장력이 빠집니다.</div></div></div>' +
      '<div class="loot-row"><span class="l-icon">🐡</span><div style="flex:1"><b>몬스터 전투</b><div class="muted small">몬스터가 낚이면 카드 배틀이 시작됩니다. 이기면 사체와 전리품을 얻습니다.</div></div></div>' +
      '<div class="loot-row"><span class="l-icon">🪝</span><div style="flex:1"><b>루어 교체</b><div class="muted small">새로운 루어로 바꿀 때마다 <b>신선도</b>가 올라 더 높은 등급의 몬스터가 낚입니다.</div></div></div>' +
      '<div class="loot-row"><span class="l-icon">🔪</span><div style="flex:1"><b>분해</b><div class="muted small">칼을 장착하고 사체·장비를 분해해 재료를 얻어 카드 상점에서 사용하세요.</div></div></div>' +
      '<div class="loot-row"><span class="l-icon">🃏</span><div style="flex:1"><b>카드</b><div class="muted small">카드도 낚입니다. 덱 보관함에서 최소 10장의 덱을 구성하세요.</div></div></div>' +
      '</div>',
      [{ label: '🗺️ 시작하기', fn: () => { C.save(FG.state); } }]
    );
  }

  // 디버그/초기화용
  FG.reset = function () {
    C.wipe();
    location.reload();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.FG);
