/* =========================================================
   fish3d.js — 낚시터 3D 씬 (의존성 없는 순수 WebGL)

   게임 로직은 건드리지 않는다. fishing.js 가 알려주는 단계에 맞춰
   카메라·찌·물고기만 움직인다. WebGL 이 없으면 조용히 물러나고
   기존 CSS 씬이 그대로 보인다.
   ========================================================= */
(function (FG) {
  'use strict';

  /* ================= mat4 (필요한 것만) ================= */
  const M = {
    ident: () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]),
    persp(fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
      return new Float32Array([
        f / aspect,0,0,0, 0,f,0,0, 0,0,(far + near) * nf,-1, 0,0,2 * far * near * nf,0
      ]);
    },
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
      return o;
    },
    lookAt(eye, at, up) {
      const z = M.norm([eye[0]-at[0], eye[1]-at[1], eye[2]-at[2]]);
      const x = M.norm(M.cross(up, z));
      const y = M.cross(z, x);
      return new Float32Array([
        x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0,
        -(x[0]*eye[0]+x[1]*eye[1]+x[2]*eye[2]),
        -(y[0]*eye[0]+y[1]*eye[1]+y[2]*eye[2]),
        -(z[0]*eye[0]+z[1]*eye[1]+z[2]*eye[2]), 1
      ]);
    },
    trs(t, ry, s) {
      const c = Math.cos(ry), si = Math.sin(ry);
      return new Float32Array([
        c*s,0,-si*s,0, 0,s,0,0, si*s,0,c*s,0, t[0],t[1],t[2],1
      ]);
    },
    cross: (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
    norm(v) { const l = Math.hypot(v[0],v[1],v[2]) || 1; return [v[0]/l, v[1]/l, v[2]/l]; }
  };

  /* ================= 셰이더 ================= */
  const VS_LIT = `
    attribute vec3 aPos; attribute vec3 aNrm; attribute vec3 aCol;
    uniform mat4 uMVP, uModel;
    varying vec3 vCol, vNrm; varying float vDepth;
    void main(){
      vec4 wp = uModel * vec4(aPos,1.0);
      gl_Position = uMVP * vec4(aPos,1.0);
      vCol = aCol;
      vNrm = mat3(uModel) * aNrm;
      vDepth = wp.y;              /* 깊이(y)로 안개를 건다 */
    }`;
  const FS_LIT = `
    precision mediump float;
    varying vec3 vCol, vNrm; varying float vDepth;
    uniform vec3 uFog; uniform float uFogTop, uFogBot, uTime;
    void main(){
      vec3 n = normalize(vNrm);
      /* 위에서 내려오는 빛 + 아래에서 올라오는 약한 반사 */
      float d = max(dot(n, normalize(vec3(0.35,1.0,0.25))), 0.0);
      float a = 0.42 + 0.14 * max(-n.y, 0.0);
      vec3 col = vCol * (a + 0.78 * d);
      /* 물결 그림자(코스틱) */
      float ca = sin(vDepth*0.7 + uTime*0.9) * 0.5 + 0.5;
      col += vCol * ca * 0.07;
      /* 깊이 안개 */
      float f = clamp((uFogTop - vDepth) / (uFogTop - uFogBot), 0.0, 1.0);
      gl_FragColor = vec4(mix(col, uFog, f*f*0.92), 1.0);
    }`;

  const VS_PT = `
    attribute vec3 aPos; attribute float aSize;
    uniform mat4 uMVP; uniform float uTime, uPix;
    varying float vAlpha;
    void main(){
      vec3 p = aPos;
      p.y = mod(p.y + uTime*0.55, 34.0) - 12.0;         /* 위로 떠오른다 */
      p.x += sin(uTime*0.4 + aPos.z*3.0) * 0.5;
      vec4 mv = uMVP * vec4(p,1.0);
      gl_Position = mv;
      gl_PointSize = clamp(aSize * uPix / max(mv.w, 0.5), 1.0, 9.0);
      vAlpha = clamp(1.0 - abs(p.y-4.0)/20.0, 0.0, 1.0) * 0.45;
    }`;
  const FS_PT = `
    precision mediump float; varying float vAlpha;
    void main(){
      vec2 d = gl_PointCoord - 0.5;
      float r = 1.0 - smoothstep(0.24, 0.5, length(d));
      gl_FragColor = vec4(0.80,0.94,1.0, r*vAlpha);
    }`;

  const VS_FLAT = `
    attribute vec3 aPos; attribute vec3 aCol; attribute float aAlpha;
    uniform mat4 uMVP; varying vec3 vCol; varying float vA;
    void main(){ gl_Position = uMVP*vec4(aPos,1.0); vCol=aCol; vA=aAlpha; }`;
  const FS_FLAT = `
    precision mediump float; varying vec3 vCol; varying float vA;
    void main(){ gl_FragColor = vec4(vCol, vA); }`;

  /* ================= WebGL 도우미 ================= */
  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw new Error('셰이더: ' + gl.getShaderInfoLog(s));
    return s;
  }
  function program(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error('링크: ' + gl.getProgramInfoLog(p));
    return p;
  }
  function buffer(gl, data, target) {
    const b = gl.createBuffer();
    gl.bindBuffer(target || gl.ARRAY_BUFFER, b);
    gl.bufferData(target || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  }

  /* ================= 복셀 메시 만들기 ================= */
  // 16x16 문자 격자를 큐브 더미로 세운다. 이웃이 있는 면은 만들지 않는다.
  const CUBE_FACES = [
    { n:[0,0,1],  v:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]], d:[0,0,1] },
    { n:[0,0,-1], v:[[1,0,0],[0,0,0],[0,1,0],[1,1,0]], d:[0,0,-1] },
    { n:[1,0,0],  v:[[1,0,1],[1,0,0],[1,1,0],[1,1,1]], d:[1,0,0] },
    { n:[-1,0,0], v:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]], d:[-1,0,0] },
    { n:[0,1,0],  v:[[0,1,1],[1,1,1],[1,1,0],[0,1,0]], d:[0,1,0] },
    { n:[0,-1,0], v:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]], d:[0,-1,0] }
  ];

  function hex(h) {
    const n = parseInt(h.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function buildVoxel(spriteId) {
    const V = FG.voxels;
    const ent = V.sprites[spriteId];
    if (!ent) return null;
    const grid = V.shapes[ent[0]], pal = V.palettes[ent[1]];
    const colorOf = ch => {
      if (ch === '.') return null;
      if (V.fixed[ch]) return hex(V.fixed[ch]);
      const i = '123456'.indexOf(ch);
      return i < 0 ? null : hex(pal[i]);
    };
    const solid = (x, y) =>
      x >= 0 && x < 16 && y >= 0 && y < 16 && grid[y][x] !== '.';

    const pos = [], nrm = [], col = [], idx = [];
    let base = 0;
    const DEPTH = 2;                        // 살짝 두께를 준다
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const c = colorOf(grid[y][x]);
        if (!c) continue;
        // 격자 좌표 → 모델 좌표 (중앙 정렬, y 뒤집기)
        const ox = x - 8, oy = (15 - y) - 8;
        for (const f of CUBE_FACES) {
          // 옆면은 이웃이 비었을 때만
          if (f.d[0] !== 0 && solid(x + f.d[0], y)) continue;
          if (f.d[1] !== 0 && solid(x, y - f.d[1])) continue;
          for (const v of f.v) {
            pos.push(ox + v[0], oy + v[1], (v[2] ? DEPTH : 0) - DEPTH / 2);
            nrm.push(f.n[0], f.n[1], f.n[2]);
            col.push(c[0], c[1], c[2]);
          }
          idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
          base += 4;
        }
      }
    }
    return {
      pos: new Float32Array(pos), nrm: new Float32Array(nrm),
      col: new Float32Array(col), idx: new Uint16Array(idx), count: idx.length
    };
  }

  /* ================= 씬 ================= */
  function create(canvas) {
    let gl;
    try {
      gl = canvas.getContext('webgl', { antialias: true, alpha: false, depth: true }) ||
           canvas.getContext('experimental-webgl');
    } catch (e) { return null; }
    if (!gl) return null;

    const progLit = program(gl, VS_LIT, FS_LIT);
    const progPt = program(gl, VS_PT, FS_PT);
    const progFlat = program(gl, VS_FLAT, FS_FLAT);

    const loc = (p, names) => {
      const o = {};
      names.forEach(n => {
        o[n] = n[0] === 'u' ? gl.getUniformLocation(p, n) : gl.getAttribLocation(p, n);
      });
      return o;
    };
    const L = {
      lit: loc(progLit, ['aPos','aNrm','aCol','uMVP','uModel','uFog','uFogTop','uFogBot','uTime']),
      pt:  loc(progPt,  ['aPos','aSize','uMVP','uTime','uPix']),
      flat:loc(progFlat,['aPos','aCol','aAlpha','uMVP'])
    };

    /* --- 지형: 해저 + 수면 --- */
    function plane(y, size, seg, colTop, colBot, jitter) {
      const pos = [], nrm = [], col = [], idx = [];
      for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
        const u = i / seg, v = j / seg;
        const h = jitter ? (Math.sin(u * 9.1) * Math.cos(v * 7.3) + Math.sin(u * 3.1 + v * 5.7)) * jitter : 0;
        pos.push((u - .5) * size, y + h, (v - .5) * size);
        nrm.push(0, 1, 0);
        const t = v;
        col.push(colTop[0] * (1 - t) + colBot[0] * t,
                 colTop[1] * (1 - t) + colBot[1] * t,
                 colTop[2] * (1 - t) + colBot[2] * t);
      }
      for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
        const a = j * (seg + 1) + i;
        idx.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1);
      }
      return { pos:new Float32Array(pos), nrm:new Float32Array(nrm),
               col:new Float32Array(col), idx:new Uint16Array(idx), count:idx.length };
    }

    function upload(m) {
      return {
        pos: buffer(gl, m.pos), nrm: buffer(gl, m.nrm), col: buffer(gl, m.col),
        idx: buffer(gl, m.idx, gl.ELEMENT_ARRAY_BUFFER), count: m.count
      };
    }

    const seabed = upload(plane(-14, 90, 26, [0.16,0.23,0.22], [0.05,0.09,0.11], 2.2));
    // 수면(천장): 위를 올려다보면 밝은 막이 보인다
    const surface = upload(plane(7.5, 90, 18, [0.30,0.52,0.58], [0.16,0.34,0.42], 0.5));

    /* --- 찌: 위아래 반구(빨강/흰색) --- */
    function bobberMesh() {
      const pos = [], nrm = [], col = [], idx = [];
      const R = 0.62, SEG = 12, RING = 8;
      let n = 0;
      for (let j = 0; j <= RING; j++) {
        const v = j / RING, phi = v * Math.PI;
        for (let i = 0; i <= SEG; i++) {
          const u = i / SEG, th = u * Math.PI * 2;
          const x = Math.sin(phi) * Math.cos(th), y = Math.cos(phi), z = Math.sin(phi) * Math.sin(th);
          pos.push(x * R, y * R, z * R);
          nrm.push(x, y, z);
          const c = y > 0 ? [0.95, 0.30, 0.24] : [0.94, 0.96, 0.98];
          col.push(c[0], c[1], c[2]);
        }
      }
      for (let j = 0; j < RING; j++) for (let i = 0; i < SEG; i++) {
        const a = j * (SEG + 1) + i;
        idx.push(a, a + 1, a + SEG + 1, a + 1, a + SEG + 2, a + SEG + 1);
      }
      return { pos:new Float32Array(pos), nrm:new Float32Array(nrm),
               col:new Float32Array(col), idx:new Uint16Array(idx), count:idx.length };
    }
    const bobber = upload(bobberMesh());
    const BOB_Z = -26;   // 찌가 놓이는 깊이(멀리). 카메라 화각 안에 수면이 들어오는 거리다.

    /* --- 낚싯줄: 매 프레임 갱신되는 선분 --- */
    const LINE_SEG = 24;
    const lineArr = new Float32Array((LINE_SEG + 1) * 3);
    const lineCol = new Float32Array((LINE_SEG + 1) * 3);
    const lineAlp = new Float32Array(LINE_SEG + 1);
    for (let i = 0; i <= LINE_SEG; i++) {
      lineCol[i*3] = 0.86; lineCol[i*3+1] = 0.95; lineCol[i*3+2] = 1.0;
      lineAlp[i] = 0.30 + 0.45 * (i / LINE_SEG);
    }
    const lineBuf = { pos: gl.createBuffer(), col: buffer(gl, lineCol), alpha: buffer(gl, lineAlp) };

    /* --- 낚시터별 수중 지형 --- */
    // 해저에 세우는 기둥/바위. 낚시터마다 배치가 다르다.
    function terrainMesh(spotId) {
      const pos = [], nrm = [], col = [], idx = [];
      let base = 0;
      const box = (cx, cy, cz, w, h, d, c) => {
        const F = [
          { n:[0,0,1],  v:[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]] },
          { n:[0,0,-1], v:[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]] },
          { n:[1,0,0],  v:[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]] },
          { n:[-1,0,0], v:[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]] },
          { n:[0,1,0],  v:[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]] }
        ];
        for (const f of F) {
          for (const v of f.v) {
            pos.push(cx + v[0]*w, cy + v[1]*h, cz + v[2]*d);
            nrm.push(f.n[0], f.n[1], f.n[2]);
            col.push(c[0], c[1], c[2]);
          }
          idx.push(base, base+1, base+2, base, base+2, base+3);
          base += 4;
        }
      };
      const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(
        spotId.split('').reduce((a, ch) => a + ch.charCodeAt(0), 7));

      if (spotId === 's_wreck') {
        // 침몰선: 기울어진 선체와 돛대
        box(-4, -12.5, -14, 7, 1.6, 2.4, [0.20,0.15,0.10]);
        box(-1, -10.6, -14, 1.0, 4.6, 0.5, [0.24,0.18,0.12]);
        box(3.5, -12.0, -16, 3.2, 1.0, 1.8, [0.17,0.13,0.09]);
      } else if (spotId === 's_bog') {
        for (let i = 0; i < 16; i++)                       // 갈대 숲
          box(-22 + rnd()*44, -12 + rnd()*2.5, -6 - rnd()*18, 0.16, 2.4 + rnd()*2.4, 0.16, [0.20,0.30,0.14]);
      } else if (spotId === 's_rift' || spotId === 's_end') {
        for (let i = 0; i < 9; i++)                        // 뾰족한 암주
          box(-20 + rnd()*40, -12 + rnd()*3, -8 - rnd()*16, 0.5+rnd()*0.7, 2.5+rnd()*4.5, 0.5+rnd()*0.7,
              [0.12,0.08,0.18]);
      } else if (spotId === 's_pier') {
        for (let i = 0; i < 5; i++)                        // 부두 말뚝
          box(-14 + i*7, -9.5, -12, 0.45, 5.2, 0.45, [0.26,0.19,0.11]);
      } else {
        for (let i = 0; i < 10; i++)                       // 바위
          box(-20 + rnd()*40, -13 + rnd()*1.2, -7 - rnd()*16, 0.8+rnd()*1.6, 0.6+rnd()*1.4, 0.8+rnd()*1.6,
              [0.13,0.17,0.17]);
      }
      return { pos:new Float32Array(pos), nrm:new Float32Array(nrm),
               col:new Float32Array(col), idx:new Uint16Array(idx), count:idx.length };
    }
    const terrainCache = {};
    function terrain(spotId) {
      if (!terrainCache[spotId]) terrainCache[spotId] = upload(terrainMesh(spotId));
      return terrainCache[spotId];
    }
    const meshCache = {};
    function voxel(id) {
      if (meshCache[id] !== undefined) return meshCache[id];
      const m = buildVoxel(id);
      meshCache[id] = m ? upload(m) : null;
      return meshCache[id];
    }

    /* --- 부유물 --- */
    const N_PT = 260;
    const ppos = new Float32Array(N_PT * 3), psize = new Float32Array(N_PT);
    for (let i = 0; i < N_PT; i++) {
      ppos[i*3]   = (Math.random() - .5) * 46;
      ppos[i*3+1] = Math.random() * 34 - 12;
      ppos[i*3+2] = (Math.random() - .5) * 40 - 6;
      psize[i] = 0.5 + Math.random() * 1.5;
    }
    const ptBuf = { pos: buffer(gl, ppos), size: buffer(gl, psize) };

    /* --- 빛기둥 (반투명 판) --- */
    // 빛기둥: 가로 3열 × 세로 2행 격자로 만들어 가장자리와 아래가
    // 서서히 사라지게 한다. 한 장짜리 사각형은 각져 보인다.
    function shafts() {
      const pos = [], col = [], alpha = [];
      const push = (x, y, z, a) => { pos.push(x, y, z); col.push(0.62, 0.86, 0.98); alpha.push(a); };
      for (let i = 0; i < 7; i++) {
        const x = -21 + i * 6.6 + (Math.random() - .5) * 2.4;
        const w = 1.1 + Math.random() * 1.5;
        const spread = 2.3;                       // 아래로 갈수록 퍼진다
        const z = -9 - Math.random() * 13;
        const top = 7, bot = -17;
        const peak = 0.13 + Math.random() * 0.05;
        // 열: -1(투명) 0(불투명) 1(투명), 행: top(밝음) bot(투명)
        const colX = (c, y) => x + c * w * (y === top ? 1 : spread);
        const aAt  = (c, y) => (c === 0 ? peak : 0) * (y === top ? 1 : 0.15);
        for (const c of [-1, 0]) {
          const c2 = c + 1;
          // 사각형 두 개 (좌측칸, 우측칸)
          const quad = [[c, top], [c2, top], [c2, bot], [c, bot]];
          const tri = [0, 1, 2, 0, 2, 3];
          tri.forEach(k => {
            const [cc, yy] = quad[k];
            push(colX(cc, yy), yy, z, aAt(cc, yy));
          });
        }
      }
      return { pos:new Float32Array(pos), col:new Float32Array(col),
               alpha:new Float32Array(alpha), count: pos.length / 3 };
    }
    const sh = shafts();
    const shBuf = { pos: buffer(gl, sh.pos), col: buffer(gl, sh.col),
                    alpha: buffer(gl, sh.alpha), count: sh.count };

    /* --- 상태 --- */
    const S = {
      time: 0,
      camY: -2, camTargetY: -2,
      bobber: { x: 0, y: 0.2, z: 0, vy: 0 },
      fishId: null, fishX: 0, fishY: -5, fishRot: 0, fishShow: 0,
      spot: 's_pier', castT: 1, bobTarget: 0,
      phase: 'idle',
      dpr: 1, w: 1, h: 1
    };

    const FOG = [0.02, 0.09, 0.13];

    function resize() {
      const r = canvas.getBoundingClientRect();
      // 모바일 성능을 위해 해상도 배율을 제한한다
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(r.width * dpr));
      const h = Math.max(1, Math.round(r.height * dpr));
      if (w === S.w && h === S.h && dpr === S.dpr) return;
      S.w = w; S.h = h; S.dpr = dpr;
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
    }

    function drawMesh(m, model, mvp) {
      gl.useProgram(progLit);
      gl.uniformMatrix4fv(L.lit.uMVP, false, mvp);
      gl.uniformMatrix4fv(L.lit.uModel, false, model);
      gl.uniform3fv(L.lit.uFog, FOG);
      gl.uniform1f(L.lit.uFogTop, 8);
      gl.uniform1f(L.lit.uFogBot, -18);
      gl.uniform1f(L.lit.uTime, S.time);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.pos);
      gl.enableVertexAttribArray(L.lit.aPos);
      gl.vertexAttribPointer(L.lit.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.nrm);
      gl.enableVertexAttribArray(L.lit.aNrm);
      gl.vertexAttribPointer(L.lit.aNrm, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.col);
      gl.enableVertexAttribArray(L.lit.aCol);
      gl.vertexAttribPointer(L.lit.aCol, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    }

    let raf = null, last = 0, fpsAcc = 0, fpsN = 0;
    const stats = { fps: 0 };

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      if (dt > 0) { fpsAcc += 1 / dt; fpsN++; if (fpsN >= 30) { stats.fps = Math.round(fpsAcc / fpsN); fpsAcc = 0; fpsN = 0; } }
      S.time += dt;
      resize();

      // 카메라: 단계에 따라 수면 위/아래로 부드럽게 이동
      S.camY += (S.camTargetY - S.camY) * Math.min(1, dt * 2.4);
      const camX = Math.sin(S.time * 0.13) * 1.2;
      const eye = [camX, S.camY + 1.4, 15];
      const at  = [S.bobber.x * 0.25, S.camY - 1.2, -2];
      const proj = M.persp(1.02, S.w / S.h, 0.1, 140);
      const view = M.lookAt(eye, at, [0, 1, 0]);
      const vp = M.mul(proj, view);

      gl.clearColor(FOG[0], FOG[1], FOG[2], 1);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // 해저 · 수면 · 낚시터 지형
      drawMesh(seabed, M.ident(), vp);
      drawMesh(surface, M.ident(), vp);
      drawMesh(terrain(S.spot), M.ident(), vp);

      // 찌 (수면 근처에서 위아래로 흔들린다)
      // 멀리 던져야 수면이 화면 안에 들어온다 — 가까우면 프레임 위로 잘린다.
      S.bobber.x += (S.bobTarget - S.bobber.x) * Math.min(1, dt * 3.2);
      const biting = S.phase === 'bite';
      const bobY = 6.9 + Math.sin(S.time * (biting ? 9 : 1.6)) * (biting ? 0.7 : 0.2)
                   - (biting ? 0.6 : 0);
      S.bobber.y = bobY;
      {
        const model = M.trs([S.bobber.x, bobY, BOB_Z], S.time * 0.6, 2.6);
        drawMesh(bobber, model, M.mul(vp, model));
      }

      // 걸린 물고기 (릴링 중에만)
      if (S.fishId && S.fishShow > 0.01) {
        const m = voxel(S.fishId);
        if (m) {
          const s = 0.24 * S.fishShow;
          const wob = Math.sin(S.time * 6) * 0.25;
          const model = M.trs([S.fishX, S.fishY + wob, -2], Math.sin(S.time * 2.2) * 0.5 + 0.3, s);
          drawMesh(m, model, M.mul(vp, model));
        }
      }

      // 빛기둥 (가산 합성)
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(progFlat);
      gl.uniformMatrix4fv(L.flat.uMVP, false, vp);
      gl.bindBuffer(gl.ARRAY_BUFFER, shBuf.pos);
      gl.enableVertexAttribArray(L.flat.aPos);
      gl.vertexAttribPointer(L.flat.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, shBuf.col);
      gl.enableVertexAttribArray(L.flat.aCol);
      gl.vertexAttribPointer(L.flat.aCol, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, shBuf.alpha);
      gl.enableVertexAttribArray(L.flat.aAlpha);
      gl.vertexAttribPointer(L.flat.aAlpha, 1, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, shBuf.count);

      // 낚싯줄: 낚싯대 끝에서 찌까지 늘어진 곡선
      {
        const x0 = -11, y0 = 9.5, z0 = 11;               // 화면 밖 왼쪽 위 (낚싯대 끝)
        // 릴링 중에는 줄이 찌가 아니라 걸린 물고기까지 이어진다
        const hooked = S.phase === 'fight' && S.fishShow > 0.1;
        const x1 = hooked ? S.fishX : S.bobber.x;
        const y1 = hooked ? S.fishY : S.bobber.y;
        const z1 = hooked ? -2 : BOB_Z;
        const sagAmt = hooked ? 0.35 : 1.6;               // 팽팽하게 당겨진다
        for (let i = 0; i <= LINE_SEG; i++) {
          const t = i / LINE_SEG;
          const sag = Math.sin(t * Math.PI) * sagAmt;
          lineArr[i*3]   = x0 + (x1 - x0) * t;
          lineArr[i*3+1] = y0 + (y1 - y0) * t - sag;
          lineArr[i*3+2] = z0 + (z1 - z0) * t;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf.pos);
        gl.bufferData(gl.ARRAY_BUFFER, lineArr, gl.DYNAMIC_DRAW);
        gl.useProgram(progFlat);
        gl.uniformMatrix4fv(L.flat.uMVP, false, vp);
        gl.enableVertexAttribArray(L.flat.aPos);
        gl.vertexAttribPointer(L.flat.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf.col);
        gl.enableVertexAttribArray(L.flat.aCol);
        gl.vertexAttribPointer(L.flat.aCol, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf.alpha);
        gl.enableVertexAttribArray(L.flat.aAlpha);
        gl.vertexAttribPointer(L.flat.aAlpha, 1, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.LINE_STRIP, 0, LINE_SEG + 1);
      }

      // 부유물
      gl.useProgram(progPt);
      gl.uniformMatrix4fv(L.pt.uMVP, false, vp);
      gl.uniform1f(L.pt.uTime, S.time);
      gl.uniform1f(L.pt.uPix, S.h * 0.055);
      gl.bindBuffer(gl.ARRAY_BUFFER, ptBuf.pos);
      gl.enableVertexAttribArray(L.pt.aPos);
      gl.vertexAttribPointer(L.pt.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, ptBuf.size);
      gl.enableVertexAttribArray(L.pt.aSize);
      gl.vertexAttribPointer(L.pt.aSize, 1, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, N_PT);

      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    /* --- 외부 API --- */
    const api = {
      start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } },
      stop() { if (raf) cancelAnimationFrame(raf); raf = null; },
      stats,
      // 낚시 단계에 따라 카메라와 물고기를 조정한다
      setPhase(phase, info) {
        S.phase = phase;
        if (phase === 'idle' || phase === 'casting') {
          S.camTargetY = -1.5; S.fishShow = 0; S.fishId = null;
        } else if (phase === 'waiting' || phase === 'bite') {
          S.camTargetY = -3;
        } else if (phase === 'fight') {
          S.camTargetY = -6;
          S.fishId = (info && info.spriteId) || null;
          S.fishShow = S.fishId ? 1 : 0;
        }
      },
      // 릴링 진행도(0~1)에 따라 물고기를 끌어당긴다
      setReel(progress, fishPos) {
        S.fishX = (fishPos - 50) * 0.16;
        S.fishY = -9 + progress * 7.5;
      },
      setBobber(xPercent) { S.bobTarget = (xPercent - 50) * 0.34; },
      setSpot(id) { S.spot = id || 's_pier'; },
      dispose() { api.stop(); },
      // 자동 테스트용 읽기 전용 창구
      get __spot() { return S.spot; },
      get __bobTarget() { return S.bobTarget; },
      get __fishId() { return S.fishId; },
      get __fishShow() { return S.fishShow; }
    };
    return api;
  }

  FG.fish3d = { create, buildVoxel };
})(window.FG);
