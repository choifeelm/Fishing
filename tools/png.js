/* =========================================================
   png.js — 의존성 없는 최소 PNG 인코더 (RGBA8)
   외부 패키지 없이 도트 스프라이트 시트를 굽기 위한 도구.
   ========================================================= */
'use strict';
const zlib = require('zlib');

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

/**
 * RGBA8 픽셀 배열을 PNG 로 인코딩한다.
 * @param {number} w 너비
 * @param {number} h 높이
 * @param {Uint8Array} rgba 길이 w*h*4
 * @returns {Buffer}
 */
function encodePNG(w, h, rgba) {
  if (rgba.length !== w * h * 4) throw new Error('rgba 길이 불일치');

  // 각 스캔라인 앞에 필터 타입 0(None) 을 붙인다
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    const o = y * (1 + w * 4);
    raw[o] = 0;
    rgba.subarray ? Buffer.from(rgba.subarray(y * w * 4, (y + 1) * w * 4)).copy(raw, o + 1)
                  : null;
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // color type RGBA
  ihdr[10] = 0;  // compression
  ihdr[11] = 0;  // filter
  ihdr[12] = 0;  // interlace

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

module.exports = { encodePNG };
