#!/usr/bin/env node
/* =========================================================
   build-sprites.js — 도트 원화를 스프라이트 시트 PNG 로 굽고,
                      base64 로 인라인한 styles/sprites.css 를 만든다.

   사용법:  node tools/build-sprites.js [--preview 경로.png]

   외부 파일을 참조하지 않으므로 오프라인/CSP 환경에서도 그대로 뜬다.
   ========================================================= */
'use strict';
const fs = require('fs');
const path = require('path');
const { encodePNG } = require('./png.js');
const SHAPES = require('../art/shapes.js');
const { FIXED, P, SPR } = require('../art/sprites.js');

const TILE = 16;      // 원화 한 칸
const COLS = 12;      // 시트 가로 칸 수
const root = path.join(__dirname, '..');

function hexToRgba(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 255];
}

/* 문자 → RGBA. 팔레트 슬롯 1~6 과 고정색을 해석한다. */
function colorFor(ch, pal) {
  if (ch === '.') return [0, 0, 0, 0];
  if (FIXED[ch]) return hexToRgba(FIXED[ch]);
  const idx = '123456'.indexOf(ch);
  if (idx < 0) throw new Error('알 수 없는 문자: "' + ch + '"');
  const hex = pal[idx];
  if (!hex) throw new Error('팔레트에 ' + (idx + 1) + '번 색이 없음');
  return hexToRgba(hex);
}

/* ================= 시트 굽기 ================= */
const ids = Object.keys(SPR);
const rows = Math.ceil(ids.length / COLS);
const SHEET_W = COLS * TILE;
const SHEET_H = rows * TILE;
const rgba = new Uint8Array(SHEET_W * SHEET_H * 4);

const index = {};   // id → {col,row}

ids.forEach((id, i) => {
  const [shapeName, palName] = SPR[id];
  const shape = SHAPES[shapeName];
  if (!shape) throw new Error(id + ': 없는 형태 "' + shapeName + '"');
  const pal = P[palName];
  if (!pal) throw new Error(id + ': 없는 팔레트 "' + palName + '"');

  const col = i % COLS, row = Math.floor(i / COLS);
  index[id] = { col, row };

  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const c = colorFor(shape[y][x], pal);
      const px = ((row * TILE + y) * SHEET_W + (col * TILE + x)) * 4;
      rgba[px] = c[0]; rgba[px + 1] = c[1]; rgba[px + 2] = c[2]; rgba[px + 3] = c[3];
    }
  }
});

const png = encodePNG(SHEET_W, SHEET_H, rgba);
const b64 = png.toString('base64');

/* ================= CSS 생성 ================= */
let css = '/* =========================================================\n';
css += '   sprites.css — 자동 생성 파일. 직접 고치지 마세요.\n';
css += '   원화는 art/shapes.js, 색은 art/sprites.js 에서 고치고\n';
css += '   node tools/build-sprites.js 로 다시 만드세요.\n';
css += '   시트 ' + SHEET_W + '×' + SHEET_H + 'px · 스프라이트 ' + ids.length + '개 · 16×16 도트\n';
css += '   ========================================================= */\n\n';

// --spr-size 를 .spr 자신에게 선언하면 부모가 물려준 값이 밀려난다.
// 기본값은 var() 폴백으로만 두어, 어느 조상에서든 크기를 정할 수 있게 한다.
css += '.spr{\n';
css += '  --spr-col:0;\n';
css += '  --spr-row:0;\n';
css += '  --_s:var(--spr-size,32px);\n';
css += '  display:inline-block;\n';
css += '  width:var(--_s);\n';
css += '  height:var(--_s);\n';
css += '  flex:0 0 auto;\n';
css += '  background-image:url("data:image/png;base64,' + b64 + '");\n';
css += '  background-repeat:no-repeat;\n';
css += '  background-size:calc(var(--_s) * ' + COLS + ') calc(var(--_s) * ' + rows + ');\n';
css += '  background-position:calc(var(--_s) * var(--spr-col) * -1) calc(var(--_s) * var(--spr-row) * -1);\n';
css += '  image-rendering:pixelated;\n';
css += '  -ms-interpolation-mode:nearest-neighbor;\n';
css += '  vertical-align:middle;\n';
css += '}\n\n';

ids.forEach(id => {
  const { col, row } = index[id];
  css += '.s-' + id + '{--spr-col:' + col + ';--spr-row:' + row + '}\n';
});

fs.writeFileSync(path.join(root, 'styles', 'sprites.css'), css);

/* ================= 미리보기 (선택) ================= */
const pi = process.argv.indexOf('--preview');
if (pi > -1 && process.argv[pi + 1]) {
  const SC = 4;   // 4배 확대
  const PW = SHEET_W * SC, PH = SHEET_H * SC;
  const pv = new Uint8Array(PW * PH * 4);
  for (let y = 0; y < PH; y++) {
    for (let x = 0; x < PW; x++) {
      const sx = Math.floor(x / SC), sy = Math.floor(y / SC);
      const s = (sy * SHEET_W + sx) * 4, d = (y * PW + x) * 4;
      // 투명 픽셀은 체크무늬 배경으로 깔아 형태를 확인하기 쉽게
      if (rgba[s + 3] === 0) {
        const c = (Math.floor(x / 8) + Math.floor(y / 8)) % 2 ? 60 : 44;
        pv[d] = c; pv[d + 1] = c; pv[d + 2] = c + 6; pv[d + 3] = 255;
      } else {
        pv[d] = rgba[s]; pv[d + 1] = rgba[s + 1]; pv[d + 2] = rgba[s + 2]; pv[d + 3] = 255;
      }
    }
  }
  fs.writeFileSync(process.argv[pi + 1], encodePNG(PW, PH, pv));
  console.log('미리보기: ' + process.argv[pi + 1] + ' (' + PW + '×' + PH + ')');
}

console.log('시트 ' + SHEET_W + '×' + SHEET_H + 'px, 스프라이트 ' + ids.length + '개');
console.log('PNG ' + (png.length / 1024).toFixed(1) + ' KB → base64 ' + (b64.length / 1024).toFixed(1) + ' KB');
console.log('생성: styles/sprites.css');
