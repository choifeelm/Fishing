#!/usr/bin/env node
/* =========================================================
   build.js — CSS/JS 를 index.html 에 인라인해서
              단일 파일 dist/abyss-angler.html 을 만든다.
              오프라인/모바일에서 파일 하나만 열면 실행된다.

   사용법:  node build.js
   ========================================================= */
'use strict';
const fs = require('fs');
const path = require('path');

const root = __dirname;
const outDir = path.join(root, 'dist');
const outFile = path.join(outDir, 'abyss-angler.html');

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function read(rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error('없는 파일: ' + rel);
  return fs.readFileSync(p, 'utf8');
}

// </script> 가 문자열 안에 있으면 인라인 시 조기 종료되므로 분리
function safeJs(src) {
  return src.replace(/<\/script/gi, '<\\/script');
}

let cssCount = 0, jsCount = 0;

// <link rel="stylesheet" href="..."> → <style>
html = html.replace(/[ \t]*<link[^>]*href="([^"]+\.css)"[^>]*>\s*/gi, (m, href) => {
  cssCount++;
  return '<style>\n' + read(href).trim() + '\n</style>\n';
});

// <script src="..."></script> → <script>
html = html.replace(/[ \t]*<script[^>]*src="([^"]+\.js)"[^>]*>\s*<\/script>\s*/gi, (m, src) => {
  jsCount++;
  return '<script>\n' + safeJs(read(src).trim()) + '\n</script>\n';
});

if (!cssCount) throw new Error('CSS 를 찾지 못했습니다');
if (jsCount < 9) throw new Error('JS 파일이 ' + jsCount + '개만 인라인되었습니다 (9개 예상)');

// 남은 외부 참조가 없는지 확인 — 오프라인 실행의 전제
const leftover = html.match(/(?:src|href)="(?!#|data:)[^"]+"/gi) || [];
if (leftover.length) throw new Error('외부 참조가 남아 있습니다: ' + leftover.join(', '));

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outFile, html);

const kb = (Buffer.byteLength(html) / 1024).toFixed(0);
console.log('생성: dist/abyss-angler.html (' + kb + ' KB, CSS ' + cssCount + '개 + JS ' + jsCount + '개 인라인)');
console.log('외부 요청 없음 — 파일 하나만 열면 오프라인에서 실행됩니다.');
