(function (global) {
  'use strict';

  const { BLOCKS, HOTBAR_BLOCKS, CHUNK_W, CHUNK_H } = global.NarraWorld;

  const TILE_NAMES = [
    'grass_top', 'grass_side', 'dirt', 'stone', 'cobble', 'planks',
    'log_side', 'log_top', 'leaves', 'bricks', 'glass', 'sand',
    'water', 'bedrock', 'snow', 'flower', 'tall_grass'
  ];

  function createProceduralAtlas() {
    const tilePx = 16;
    const grid = 8; // 8x8 = 64 tiles (128x128 px)
    const canvas = document.createElement('canvas');
    canvas.width = tilePx * grid;
    canvas.height = tilePx * grid;
    const ctx = canvas.getContext('2d');
    const uvs = {};
    const icons = {};

    const hash = (a, b, s) => {
      let n = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(s, 1442695041);
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) % 256;
    };

    const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

    TILE_NAMES.forEach((name, idx) => {
      const tx = (idx % grid) * tilePx;
      const ty = Math.floor(idx / grid) * tilePx;
      const img = ctx.createImageData(tilePx, tilePx);
      const d = img.data;

      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const i = (y * 16 + x) * 4;
          const n = (hash(x, y, idx + 11) % 25) - 12;
          let r = 130, g = 130, b = 130, a = 255;

          if (name === 'grass_top') {
            r = 92 + n; g = 162 + n; b = 66 + n;
          } else if (name === 'dirt') {
            r = 126 + n; g = 89 + n; b = 60 + n;
          } else if (name === 'grass_side') {
            if (y < 4 || (y === 4 && hash(x, 0, 5) > 120)) {
              r = 92 + n; g = 162 + n; b = 66 + n;
            } else {
              r = 126 + n; g = 89 + n; b = 60 + n;
            }
          } else if (name === 'stone') {
            const v = 134 + n;
            r = v; g = v + 2; b = v + 5;
          } else if (name === 'cobble') {
            const mortar = (x % 4 === 0 && y % 4 < 2) || y % 4 === 0;
            const v = (mortar ? 92 : 124) + n;
            r = v; g = v; b = v + 4;
          } else if (name === 'planks') {
            const seam = y % 4 === 0 || (x === 0 && y < 8) || (x === 8 && y >= 8);
            const delta = seam ? -28 : n;
            r = 175 + delta; g = 132 + delta; b = 82 + delta;
          } else if (name === 'log_side') {
            const ridge = x % 3 === 0 ? -16 : 6;
            r = 104 + ridge + n; g = 75 + ridge + n; b = 46 + ridge + n;
          } else if (name === 'log_top') {
            const dist = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
            if (dist > 6.2) { r = 98 + n; g = 70 + n; b = 44 + n; }
            else if (Math.floor(dist) % 2 === 0) { r = 172 + n; g = 136 + n; b = 88 + n; }
            else { r = 148 + n; g = 112 + n; b = 70 + n; }
          } else if (name === 'leaves') {
            if (hash(x, y, 77) < 50) {
              a = 0;
            } else {
              r = 66 + n; g = 136 + n; b = 52 + n;
            }
          } else if (name === 'bricks') {
            const row = Math.floor(y / 4);
            const mortar = y % 4 === 0 || ((x + (row % 2) * 4) % 8 === 0);
            if (mortar) { r = 195 + n; g = 190 + n; b = 180 + n; }
            else { r = 166 + n; g = 70 + n; b = 58 + n; }
          } else if (name === 'glass') {
            const edge = x === 0 || y === 0 || x === 15 || y === 15 || (x === y && x >= 3 && x <= 5);
            r = 215; g = 242; b = 252;
            a = edge ? 235 : 42;
          } else if (name === 'sand') {
            r = 222 + n; g = 208 + n; b = 156 + n;
          } else if (name === 'water') {
            const wave = ((x + y) % 6 === 0) ? 18 : 0;
            r = 46 + wave; g = 118 + wave; b = 228 + wave; a = 185;
          } else if (name === 'bedrock') {
            const v = (hash(x, y, 99) < 90 ? 42 : 76) + n;
            r = v; g = v; b = v + 4;
          } else if (name === 'snow') {
            r = 236 + Math.floor(n / 2); g = 242 + Math.floor(n / 2); b = 248;
          } else if (name === 'flower') {
            a = 0;
            if (x >= 7 && x <= 8 && y >= 7) { r = 64; g = 148; b = 52; a = 255; }
            else if (x >= 5 && x <= 10 && y >= 3 && y <= 7 && !(x === 7 && y === 5)) { r = 232; g = 66; b = 66; a = 255; }
            else if (x >= 7 && x <= 8 && y >= 4 && y <= 5) { r = 248; g = 212; b = 62; a = 255; }
          } else if (name === 'tall_grass') {
            a = 0;
            if ((x === 3 || x === 6 || x === 9 || x === 12) && y >= 5 + (x % 3)) {
              r = 82 + n; g = 156 + n; b = 58 + n; a = 255;
            }
          }

          d[i] = clamp(r);
          d[i + 1] = clamp(g);
          d[i + 2] = clamp(b);
          d[i + 3] = a;
        }
      }

      ctx.putImageData(img, tx, ty);
      const step = 1 / grid;
      const pad = 0.001;
      uvs[name] = [
        (idx % grid) * step + pad,
        Math.floor(idx / grid) * step + pad,
        ((idx % grid) + 1) * step - pad,
        (Math.floor(idx / grid) + 1) * step - pad
      ];
    });

    // Render crisp 32x32 data URL icons for the 9 hotbar blocks
    const iconCanvas = document.createElement('canvas');
    iconCanvas.width = 16;
    iconCanvas.height = 16;
    const ictx = iconCanvas.getContext('2d');
    for (const blockId of HOTBAR_BLOCKS) {
      const b = BLOCKS[blockId];
      const tName = b.side || b.top;
      const idx = TILE_NAMES.indexOf(tName);
      if (idx >= 0) {
        const tx = (idx % grid) * tilePx;
        const ty = Math.floor(idx / grid) * tilePx;
        ictx.clearRect(0, 0, 16, 16);
        ictx.drawImage(canvas, tx, ty, 16, 16, 0, 0, 16, 16);
        icons[blockId] = iconCanvas.toDataURL();
      }
    }

    return { canvas, uvs, icons };
  }

  function perspectiveMat4(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function lookAtMat4(ex, ey, ez, cx, cy, cz) {
    let fx = cx - ex, fy = cy - ey, fz = cz - ez;
    let fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;

    // up = (0, 1, 0) -> s = f x up = (-fz, 0, fx)
    let sx = -fz, sy = 0, sz = fx;
    let sl = Math.hypot(sx, sy, sz) || 1;
    sx /= sl; sy /= sl; sz /= sl;

    // u = s x f
    const ux = sy * fz - sz * fy;
    const uy = sz * fx - sx * fz;
    const uz = sx * fy - sy * fx;

    return new Float32Array([
      sx, ux, -fx, 0,
      sy, uy, -fy, 0,
      sz, uz, -fz, 0,
      -(sx * ex + sy * ey + sz * ez),
      -(ux * ex + uy * ey + uz * ez),
      fx * ex + fy * ey + fz * ez,
      1
    ]);
  }

  function mulMat4(a, b) {
    const out = new Float32Array(16);
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 4; row++) {
        out[col * 4 + row] =
          a[row] * b[col * 4] +
          a[4 + row] * b[col * 4 + 1] +
          a[8 + row] * b[col * 4 + 2] +
          a[12 + row] * b[col * 4 + 3];
      }
    }
    return out;
  }

  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s));
    }
    return s;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p));
    }
    return p;
  }

  class VoxelRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
      if (!gl) throw new Error('WebGL is not supported by this browser.');
      this.gl = gl;

      this.atlas = createProceduralAtlas();
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.canvas);

      this.chunkProg = createProgram(
        gl,
        `attribute vec3 aPos;
         attribute vec2 aUv;
         attribute vec4 aColor;
         uniform mat4 uViewProj;
         uniform vec3 uCamPos;
         varying vec2 vUv;
         varying vec4 vColor;
         varying float vDist;
         void main() {
           vUv = aUv;
           vColor = aColor;
           vDist = length(aPos - uCamPos);
           gl_Position = uViewProj * vec4(aPos, 1.0);
         }`,
        `precision mediump float;
         varying vec2 vUv;
         varying vec4 vColor;
         varying float vDist;
         uniform sampler2D uAtlas;
         uniform vec3 uFogColor;
         uniform float uFogStart;
         uniform float uFogEnd;
         void main() {
           vec4 tex = texture2D(uAtlas, vUv);
           if (tex.a < 0.1) discard;
           vec4 col = vec4(tex.rgb * vColor.rgb, tex.a * vColor.a);
           float fog = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
           gl_FragColor = vec4(mix(col.rgb, uFogColor, fog), col.a);
         }`
      );

      this.boxProg = createProgram(
        gl,
        `attribute vec3 aPos;
         uniform mat4 uMvp;
         void main() { gl_Position = uMvp * vec4(aPos, 1.0); }`,
        `precision mediump float;
         uniform vec4 uColor;
         void main() { gl_FragColor = uColor; }`
      );

      this.gpuChunks = new Map();
      this.selVbo = gl.createBuffer();
      this.playerVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.playerVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this._unitBoxVerts()), gl.STATIC_DRAW);
    }

    getHotbarIcons() {
      return this.atlas.icons;
    }

    _unitBoxVerts() {
      return [
        -0.5,0,-0.5,  0.5,0,-0.5,  0.5,1,-0.5,  -0.5,0,-0.5,  0.5,1,-0.5, -0.5,1,-0.5,
        -0.5,0, 0.5,  0.5,1, 0.5,  0.5,0, 0.5,  -0.5,0, 0.5, -0.5,1, 0.5,  0.5,1, 0.5,
        -0.5,0,-0.5, -0.5,1, 0.5, -0.5,0, 0.5,  -0.5,0,-0.5, -0.5,1,-0.5, -0.5,1, 0.5,
         0.5,0,-0.5,  0.5,0, 0.5,  0.5,1, 0.5,   0.5,0,-0.5,  0.5,1, 0.5,  0.5,1,-0.5,
        -0.5,1,-0.5,  0.5,1, 0.5,  0.5,1,-0.5,  -0.5,1,-0.5, -0.5,1, 0.5,  0.5,1, 0.5,
        -0.5,0,-0.5,  0.5,0,-0.5,  0.5,0, 0.5,  -0.5,0,-0.5,  0.5,0, 0.5, -0.5,0, 0.5
      ];
    }

    syncChunks(world, removedKeys, maxRebuildPerFrame = 3) {
      const gl = this.gl;
      for (const rk of removedKeys) {
        const gc = this.gpuChunks.get(rk);
        if (gc) {
          if (gc.opaqueBuf) gl.deleteBuffer(gc.opaqueBuf);
          if (gc.transBuf) gl.deleteBuffer(gc.transBuf);
          this.gpuChunks.delete(rk);
        }
      }

      let built = 0;
      for (const ck of world.pendingDirty) {
        if (built >= maxRebuildPerFrame) break;
        world.pendingDirty.delete(ck);
        const [cxStr, czStr] = ck.split(',');
        const cx = cxStr | 0;
        const cz = czStr | 0;
        if (!world.getChunk(cx, cz)) continue;
        this._rebuildChunk(world, cx, cz, ck);
        built++;
      }
    }

    _rebuildChunk(world, cx, cz, ck) {
      const gl = this.gl;
      const chunk = world.getChunk(cx, cz);
      const opaque = [];
      const trans = [];
      const uvs = this.atlas.uvs;

      const quad = (arr, x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3, uv, s, a) => {
        const [u0, v0, u1, v1] = uv;
        arr.push(
          x0,y0,z0, u0,v1, s,s,s,a,  x1,y1,z1, u1,v1, s,s,s,a,  x2,y2,z2, u1,v0, s,s,s,a,
          x0,y0,z0, u0,v1, s,s,s,a,  x2,y2,z2, u1,v0, s,s,s,a,  x3,y3,z3, u0,v0, s,s,s,a
        );
      };

      const shouldDraw = (self, wx, wy, wz) => {
        const nid = world.getBlock(wx, wy, wz);
        if (nid === 0) return true;
        const nb = BLOCKS[nid];
        if (!nb || nb.cross) return true;
        if (self.liquid && nb.liquid) return false;
        if (self.transparent && nb.id === self.id) return false;
        return nb.transparent || nb.liquid;
      };

      const baseX = cx * CHUNK_W;
      const baseZ = cz * CHUNK_W;
      const data = chunk.data;

      for (let y = 0; y < CHUNK_H; y++) {
        for (let lz = 0; lz < 16; lz++) {
          for (let lx = 0; lx < 16; lx++) {
            const id = data[(y << 8) | (lz << 4) | lx];
            if (id === 0) continue;
            const b = BLOCKS[id];
            if (!b) continue;
            const wx = baseX + lx;
            const wz = baseZ + lz;

            if (b.cross) {
              const uv = uvs[b.side] || uvs.stone;
              quad(opaque, wx+0.15,y,wz+0.15, wx+0.85,y,wz+0.85, wx+0.85,y+0.9,wz+0.85, wx+0.15,y+0.9,wz+0.15, uv, 0.92, 1);
              quad(opaque, wx+0.85,y,wz+0.15, wx+0.15,y,wz+0.85, wx+0.15,y+0.9,wz+0.85, wx+0.85,y+0.9,wz+0.15, uv, 0.92, 1);
              continue;
            }

            const arr = b.translucent ? trans : opaque;
            const alpha = b.liquid ? 0.68 : (b.translucent ? 0.85 : 1.0);

            if (shouldDraw(b, wx, y + 1, wz)) {
              quad(arr, wx,y+1,wz+1, wx+1,y+1,wz+1, wx+1,y+1,wz, wx,y+1,wz, uvs[b.top], 1.0, alpha);
            }
            if (shouldDraw(b, wx, y - 1, wz)) {
              quad(arr, wx,y,wz, wx+1,y,wz, wx+1,y,wz+1, wx,y,wz+1, uvs[b.bottom], 0.55, alpha);
            }
            if (shouldDraw(b, wx, y, wz - 1)) {
              quad(arr, wx+1,y,wz, wx,y,wz, wx,y+1,wz, wx+1,y+1,wz, uvs[b.side], 0.82, alpha);
            }
            if (shouldDraw(b, wx, y, wz + 1)) {
              quad(arr, wx,y,wz+1, wx+1,y,wz+1, wx+1,y+1,wz+1, wx,y+1,wz+1, uvs[b.side], 0.82, alpha);
            }
            if (shouldDraw(b, wx - 1, y, wz)) {
              quad(arr, wx,y,wz, wx,y,wz+1, wx,y+1,wz+1, wx,y+1,wz, uvs[b.side], 0.72, alpha);
            }
            if (shouldDraw(b, wx + 1, y, wz)) {
              quad(arr, wx+1,y,wz+1, wx+1,y,wz, wx+1,y+1,wz, wx+1,y+1,wz+1, uvs[b.side], 0.72, alpha);
            }
          }
        }
      }

      let gc = this.gpuChunks.get(ck);
      if (!gc) {
        gc = { cx, cz, opaqueBuf: null, opaqueCount: 0, transBuf: null, transCount: 0 };
        this.gpuChunks.set(ck, gc);
      }
      if (opaque.length > 0) {
        if (!gc.opaqueBuf) gc.opaqueBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, gc.opaqueBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(opaque), gl.STATIC_DRAW);
        gc.opaqueCount = opaque.length / 9;
      } else {
        gc.opaqueCount = 0;
      }
      if (trans.length > 0) {
        if (!gc.transBuf) gc.transBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, gc.transBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(trans), gl.STATIC_DRAW);
        gc.transCount = trans.length / 9;
      } else {
        gc.transCount = 0;
      }
    }

    computeSkyColor(dayTime) {
      const t = ((dayTime % 24000) + 24000) % 24000;
      let d;
      if (t < 12000) d = 1.0;
      else if (t < 13500) d = 1.0 - (t - 12000) / 1500;
      else if (t < 22500) d = 0.08;
      else d = 0.08 + ((t - 22500) / 1500) * 0.92;
      return [0.05 + 0.45 * d, 0.07 + 0.65 * d, 0.12 + 0.86 * d];
    }

    render(world, player, renderDist, hit, remotePlayers) {
      const gl = this.gl;
      const w = this.canvas.width;
      const h = this.canvas.height;
      gl.viewport(0, 0, w, h);

      const sky = this.computeSkyColor(world.dayTime);
      gl.clearColor(sky[0], sky[1], sky[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);

      const dir = player.getLookDir();
      const eyeY = player.y + player.eyeHeight;
      const farPlane = Math.max(96, renderDist * 16 + 32);
      const proj = perspectiveMat4((75 * Math.PI) / 180, w / Math.max(1, h), 0.08, farPlane);
      const view = lookAtMat4(player.x, eyeY, player.z, player.x + dir.x, eyeY + dir.y, player.z + dir.z);
      const vp = mulMat4(proj, view);

      const maxDist = renderDist * 16;
      const prog = this.chunkProg;
      gl.useProgram(prog);
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uViewProj'), false, vp);
      gl.uniform3f(gl.getUniformLocation(prog, 'uCamPos'), player.x, eyeY, player.z);
      gl.uniform3f(gl.getUniformLocation(prog, 'uFogColor'), sky[0], sky[1], sky[2]);
      gl.uniform1f(gl.getUniformLocation(prog, 'uFogStart'), Math.max(20, maxDist * 0.6));
      gl.uniform1f(gl.getUniformLocation(prog, 'uFogEnd'), Math.max(36, maxDist * 0.96));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(gl.getUniformLocation(prog, 'uAtlas'), 0);

      const aPos = gl.getAttribLocation(prog, 'aPos');
      const aUv = gl.getAttribLocation(prog, 'aUv');
      const aCol = gl.getAttribLocation(prog, 'aColor');
      gl.enableVertexAttribArray(aPos);
      gl.enableVertexAttribArray(aUv);
      gl.enableVertexAttribArray(aCol);
      const stride = 9 * 4;

      const camCx = Math.floor(player.x / 16);
      const camCz = Math.floor(player.z / 16);

      const drawBuf = (buf, count) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
        gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, stride, 12);
        gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, stride, 20);
        gl.drawArrays(gl.TRIANGLES, 0, count);
      };

      gl.disable(gl.BLEND);
      for (const gc of this.gpuChunks.values()) {
        if (gc.opaqueCount === 0) continue;
        if (Math.abs(gc.cx - camCx) > renderDist || Math.abs(gc.cz - camCz) > renderDist) continue;
        drawBuf(gc.opaqueBuf, gc.opaqueCount);
      }

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (const gc of this.gpuChunks.values()) {
        if (gc.transCount === 0) continue;
        if (Math.abs(gc.cx - camCx) > renderDist || Math.abs(gc.cz - camCz) > renderDist) continue;
        drawBuf(gc.transBuf, gc.transCount);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disableVertexAttribArray(aUv);
      gl.disableVertexAttribArray(aCol);

      // Remote players + block selection box
      const bp = this.boxProg;
      gl.useProgram(bp);
      const bPos = gl.getAttribLocation(bp, 'aPos');
      gl.enableVertexAttribArray(bPos);
      const mvpLoc = gl.getUniformLocation(bp, 'uMvp');
      const colLoc = gl.getUniformLocation(bp, 'uColor');

      if (remotePlayers && remotePlayers.size > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.playerVbo);
        gl.vertexAttribPointer(bPos, 3, gl.FLOAT, false, 12, 0);
        for (const rp of remotePlayers.values()) {
          const model = new Float32Array([
            0.6,0,0,0,  0,1.8,0,0,  0,0,0.6,0,  rp.x,rp.y,rp.z,1
          ]);
          const mvp = mulMat4(vp, model);
          gl.uniformMatrix4fv(mvpLoc, false, mvp);
          const c = rp.color || '#38bdf8';
          const r = parseInt(c.slice(1, 3), 16) / 255 || 0.2;
          const g = parseInt(c.slice(3, 5), 16) / 255 || 0.7;
          const b = parseInt(c.slice(5, 7), 16) / 255 || 0.95;
          gl.uniform4f(colLoc, r, g, b, 1.0);
          gl.drawArrays(gl.TRIANGLES, 0, 36);
        }
      }

      if (hit && hit.hit) {
        const x0 = hit.x - 0.004, y0 = hit.y - 0.004, z0 = hit.z - 0.004;
        const x1 = hit.x + 1.004, y1 = hit.y + 1.004, z1 = hit.z + 1.004;
        const lines = new Float32Array([
          x0,y0,z0, x1,y0,z0,  x1,y0,z0, x1,y0,z1,  x1,y0,z1, x0,y0,z1,  x0,y0,z1, x0,y0,z0,
          x0,y1,z0, x1,y1,z0,  x1,y1,z0, x1,y1,z1,  x1,y1,z1, x0,y1,z1,  x0,y1,z1, x0,y1,z0,
          x0,y0,z0, x0,y1,z0,  x1,y0,z0, x1,y1,z0,  x1,y0,z1, x1,y1,z1,  x0,y0,z1, x0,y1,z1
        ]);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.selVbo);
        gl.bufferData(gl.ARRAY_BUFFER, lines, gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(bPos, 3, gl.FLOAT, false, 12, 0);
        gl.uniformMatrix4fv(mvpLoc, false, vp);
        gl.uniform4f(colLoc, 0.1, 0.1, 0.1, 1.0);
        gl.drawArrays(gl.LINES, 0, 24);
      }

      gl.disableVertexAttribArray(bPos);
    }
  }

  global.NarraEngine = { VoxelRenderer };
})(typeof window !== 'undefined' ? window : globalThis);
