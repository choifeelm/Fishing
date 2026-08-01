#!/usr/bin/env node
/* =========================================================
   build-voxels.js — 도트 원화를 브라우저에서 쓸 수 있게 내보낸다.
   3D 낚시터가 같은 원화를 복셀(큐브 더미)로 세우는 데 쓴다.
   출력: src/voxels.js  (FG.voxels)
   ========================================================= */
'use strict';
const fs = require('fs');
const path = require('path');
const SHAPES = require('../art/shapes.js');
const { FIXED, P, SPR } = require('../art/sprites.js');

const root = path.join(__dirname, '..');

// 3D 에서 실제로 필요한 것만 골라 내보낸다 (파일 크기 절약)
const WANTED = new Set();
// 몬스터 전부 — 릴링 중 걸린 놈을 보여준다
Object.keys(SPR).forEach(id => { if (id.startsWith('m_')) WANTED.add(id); });
// 미끼·루어는 바늘 끝에 매단다
['lure_feather','lure_jig','lure_glow','lure_rune','lure_eye',
 'bait_worm','bait_shrimp','bait_fry','bait_krill',
 'junk_boot','junk_can','junk_weed'].forEach(id => WANTED.add(id));

const shapes = {};
const palettes = {};
const sprites = {};

WANTED.forEach(id => {
  const entry = SPR[id];
  if (!entry) throw new Error('없는 스프라이트: ' + id);
  const [shapeName, palName] = entry;
  if (!SHAPES[shapeName]) throw new Error(id + ': 없는 형태 ' + shapeName);
  if (!P[palName]) throw new Error(id + ': 없는 팔레트 ' + palName);
  shapes[shapeName] = SHAPES[shapeName];
  palettes[palName] = P[palName];
  sprites[id] = [shapeName, palName];
});

const out =
`/* =========================================================
   voxels.js — 자동 생성 파일. 직접 고치지 마세요.
   art/shapes.js + art/sprites.js 를 고치고
   node tools/build-voxels.js 로 다시 만드세요.
   3D 낚시터가 이 격자를 복셀로 세운다.
   ========================================================= */
window.FG = window.FG || {};
FG.voxels = {
  fixed: ${JSON.stringify(FIXED)},
  palettes: ${JSON.stringify(palettes)},
  shapes: ${JSON.stringify(shapes)},
  sprites: ${JSON.stringify(sprites)}
};
`;

fs.writeFileSync(path.join(root, 'src', 'voxels.js'), out);
const kb = (Buffer.byteLength(out) / 1024).toFixed(1);
console.log('생성: src/voxels.js (' + kb + ' KB) — 형태 ' + Object.keys(shapes).length +
            '개, 팔레트 ' + Object.keys(palettes).length + '개, 스프라이트 ' + Object.keys(sprites).length + '개');
