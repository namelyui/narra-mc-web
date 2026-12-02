(function (global) {
  'use strict';

  const CHUNK_W = 16;
  const CHUNK_H = 128;
  const SEA_LEVEL = 28;

  const BLOCKS = [
    { id: 0,  name: 'Air',         solid: false, transparent: true,  liquid: false, cross: false, translucent: false, top: null,         side: null,         bottom: null,         color: '#000000' },
    { id: 1,  name: 'Grass',       solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'grass_top',  side: 'grass_side', bottom: 'dirt',       color: '#5ca342' },
    { id: 2,  name: 'Dirt',        solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'dirt',       side: 'dirt',       bottom: 'dirt',       color: '#7e593c' },
    { id: 3,  name: 'Stone',       solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'stone',      side: 'stone',      bottom: 'stone',      color: '#888a8f' },
    { id: 4,  name: 'Cobblestone', solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'cobble',     side: 'cobble',     bottom: 'cobble',     color: '#6e7075' },
    { id: 5,  name: 'Oak Planks',  solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'planks',     side: 'planks',     bottom: 'planks',     color: '#ad8452' },
    { id: 6,  name: 'Oak Log',     solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'log_top',    side: 'log_side',   bottom: 'log_top',    color: '#6e5032' },
    { id: 7,  name: 'Oak Leaves',  solid: true,  transparent: true,  liquid: false, cross: false, translucent: false, top: 'leaves',     side: 'leaves',     bottom: 'leaves',     color: '#468934' },
    { id: 8,  name: 'Bricks',      solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'bricks',     side: 'bricks',     bottom: 'bricks',     color: '#a9483b' },
    { id: 9,  name: 'Glass',       solid: true,  transparent: true,  liquid: false, cross: false, translucent: true,  top: 'glass',      side: 'glass',      bottom: 'glass',      color: '#bce4f2' },
    { id: 10, name: 'Sand',        solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'sand',       side: 'sand',       bottom: 'sand',       color: '#ded09d' },
    { id: 11, name: 'Water',       solid: false, transparent: true,  liquid: true,  cross: false, translucent: true,  top: 'water',      side: 'water',      bottom: 'water',      color: '#3474e0' },
    { id: 12, name: 'Bedrock',     solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'bedrock',    side: 'bedrock',    bottom: 'bedrock',    color: '#38393e' },
    { id: 13, name: 'Snow',        solid: true,  transparent: false, liquid: false, cross: false, translucent: false, top: 'snow',       side: 'snow',       bottom: 'snow',       color: '#eff4f8' },
    { id: 14, name: 'Flower',      solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, top: 'flower',     side: 'flower',     bottom: 'flower',     color: '#e64242' },
    { id: 15, name: 'Tall Grass',  solid: false, transparent: true,  liquid: false, cross: true,  translucent: false, top: 'tall_grass', side: 'tall_grass', bottom: 'tall_grass', color: '#589c3d' },
    { id: 16, name: 'Stone Bricks',  solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'stone_bricks',   side: 'stone_bricks',   bottom: 'stone_bricks',   color: '#7c7e83' },
    { id: 17, name: 'Birch Planks',  solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'birch_planks',   side: 'birch_planks',   bottom: 'birch_planks',   color: '#d8cb9a' },
    { id: 18, name: 'Dark Planks',   solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'dark_planks',    side: 'dark_planks',    bottom: 'dark_planks',    color: '#4e3722' },
    { id: 19, name: 'Birch Log',     solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'birch_log_top',  side: 'birch_log_side', bottom: 'birch_log_top',  color: '#dedcd5' },
    { id: 20, name: 'Gravel',        solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'gravel',         side: 'gravel',         bottom: 'gravel',         color: '#888481' },
    { id: 21, name: 'Clay',          solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'clay',           side: 'clay',           bottom: 'clay',           color: '#9ca4b3' },
    { id: 22, name: 'Sandstone',     solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'sandstone_top',  side: 'sandstone_side', bottom: 'sandstone_top',  color: '#dfd3a4' },
    { id: 23, name: 'Obsidian',      solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'obsidian',       side: 'obsidian',       bottom: 'obsidian',       color: '#1b1429' },
    { id: 24, name: 'Glowstone',     solid: true, transparent: false, liquid: false, cross: false, translucent: false, emissive: true, top: 'glowstone', side: 'glowstone', bottom: 'glowstone', color: '#f7ca62' },
    { id: 25, name: 'Gold Block',    solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'gold_block',     side: 'gold_block',     bottom: 'gold_block',     color: '#f2c83b' },
    { id: 26, name: 'Diamond Block', solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'diamond_block',  side: 'diamond_block',  bottom: 'diamond_block',  color: '#52dfdb' },
    { id: 27, name: 'Red Wool',      solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'wool_red',       side: 'wool_red',       bottom: 'wool_red',       color: '#b63535' },
    { id: 28, name: 'Blue Wool',     solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'wool_blue',      side: 'wool_blue',      bottom: 'wool_blue',      color: '#3856b8' },
    { id: 29, name: 'Green Wool',    solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'wool_green',     side: 'wool_green',     bottom: 'wool_green',     color: '#468a38' },
    { id: 30, name: 'White Wool',    solid: true, transparent: false, liquid: false, cross: false, translucent: false, top: 'wool_white',     side: 'wool_white',     bottom: 'wool_white',     color: '#eceef2' },
    { id: 31, name: 'Ice',           solid: true, transparent: true,  liquid: false, cross: false, translucent: true,  top: 'ice',            side: 'ice',            bottom: 'ice',            color: '#96c8ff' }
  ];

  const HOTBAR_BLOCKS = [1, 2, 3, 4, 5, 6, 8, 9, 10];
  const INVENTORY_BLOCKS = [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    11, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    22, 23, 24, 25, 26, 27, 28, 29, 30, 31
  ];

  function hash2(x, z, seed) {
    let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function hash3(x, y, z, seed) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 1442695041) ^ Math.imul(z, 668265263) ^ (seed | 0);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function smooth(t) {
    return t * t * (3 - 2 * t);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function valueNoise2d(x, z, seed) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = smooth(x - ix);
    const fz = smooth(z - iz);
    const n00 = (hash2(ix, iz, seed) / 4294967295) * 2 - 1;
    const n10 = (hash2(ix + 1, iz, seed) / 4294967295) * 2 - 1;
    const n01 = (hash2(ix, iz + 1, seed) / 4294967295) * 2 - 1;
    const n11 = (hash2(ix + 1, iz + 1, seed) / 4294967295) * 2 - 1;
    return lerp(lerp(n00, n10, fx), lerp(n01, n11, fx), fz);
  }

  function fbm2d(x, z, seed, octaves) {
    let sum = 0;
    let amp = 0.55;
    let freq = 1.0;
    for (let i = 0; i < octaves; i++) {
      sum += valueNoise2d(x * freq, z * freq, (seed + i * 97) | 0) * amp;
      freq *= 2.05;
      amp *= 0.48;
    }
    return sum;
  }

  function caveNoise(x, y, z, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const fz = smooth(z - iz);
    const inv = 1 / 4294967295;
    const x00 = lerp(hash3(ix, iy, iz, seed) * inv, hash3(ix + 1, iy, iz, seed) * inv, fx);
    const x10 = lerp(hash3(ix, iy + 1, iz, seed) * inv, hash3(ix + 1, iy + 1, iz, seed) * inv, fx);
    const x01 = lerp(hash3(ix, iy, iz + 1, seed) * inv, hash3(ix + 1, iy, iz + 1, seed) * inv, fx);
    const x11 = lerp(hash3(ix, iy + 1, iz + 1, seed) * inv, hash3(ix + 1, iy + 1, iz + 1, seed) * inv, fx);
    return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
  }

  class VoxelWorld {
    constructor(seed, initialEdits = {}) {
      this.seed = seed | 0;
      this.chunks = new Map();
      this.chunkEdits = new Map(); // chunkKey -> Map<"lx,y,lz", blockId>
      this.allEdits = {};
      this.pendingDirty = new Set();
      this.dayTime = 6000;
      this.remoteOnly = false;
      this._lastStreamCx = null;
      this._lastStreamCz = null;
      this._lastStreamRd = -1;
      this._missingComplete = false;

      for (const [k, v] of Object.entries(initialEdits)) {
        const parts = k.split(',');
        if (parts.length === 3) {
          this.recordEdit(parts[0] | 0, parts[1] | 0, parts[2] | 0, v | 0);
        }
      }
    }

    static chunkKey(cx, cz) {
      return `${cx},${cz}`;
    }

    getSurfaceHeight(wx, wz) {
      const c = fbm2d(wx * 0.011, wz * 0.011, this.seed, 3);
      const h = fbm2d(wx * 0.036, wz * 0.036, this.seed + 131, 3);
      const d = valueNoise2d(wx * 0.09, wz * 0.09, this.seed + 313);
      return Math.max(6, Math.min(82, Math.round(32 + c * 20 + h * 10 + d * 2.5)));
    }

    findSafeSpawn() {
      for (let r = 0; r <= 48; r += 4) {
        for (let dx = -r; dx <= r; dx += 4) {
          for (let dz = -r; dz <= r; dz += 4) {
            const wx = 8 + dx;
            const wz = 8 + dz;
            const h = this.getSurfaceHeight(wx, wz);
            if (h > SEA_LEVEL + 1) {
              return { x: wx + 0.5, y: h + 1.2, z: wz + 0.5 };
            }
          }
        }
      }
      const h = Math.max(SEA_LEVEL + 2, this.getSurfaceHeight(8, 8));
      return { x: 8.5, y: h + 1.2, z: 8.5 };
    }

    recordEdit(wx, wy, wz, blockId) {
      const cx = Math.floor(wx / CHUNK_W);
      const cz = Math.floor(wz / CHUNK_W);
      const ck = VoxelWorld.chunkKey(cx, cz);
      let map = this.chunkEdits.get(ck);
      if (!map) {
        map = new Map();
        this.chunkEdits.set(ck, map);
      }
      const lx = ((wx % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const lz = ((wz % CHUNK_W) + CHUNK_W) % CHUNK_W;
      map.set((wy << 8) | (lz << 4) | lx, blockId);
      this.allEdits[`${wx},${wy},${wz}`] = blockId;
    }

    generateChunk(cx, cz) {
      const data = new Uint8Array(CHUNK_W * CHUNK_H * CHUNK_W);
      const baseX = cx * CHUNK_W;
      const baseZ = cz * CHUNK_W;
      const surface = new Int16Array(16 * 16);
      let maxY = 1;

      const setLocal = (lx, y, lz, id) => {
        if (y < 0 || y >= CHUNK_H) return;
        data[(y << 8) | (lz << 4) | lx] = id;
        if (id !== 0 && y > maxY) maxY = y;
      };
      const getLocal = (lx, y, lz) => {
        if (y < 0 || y >= CHUNK_H) return 0;
        return data[(y << 8) | (lz << 4) | lx];
      };

      for (let lx = 0; lx < 16; lx++) {
        const wx = baseX + lx;
        for (let lz = 0; lz < 16; lz++) {
          const wz = baseZ + lz;
          const topY = this.getSurfaceHeight(wx, wz);
          surface[(lz << 4) | lx] = topY;

          setLocal(lx, 0, lz, 12); // Bedrock
          for (let y = 1; y <= topY; y++) {
            if (y > 2 && y < Math.min(24, topY - 4)) {
              if (caveNoise(wx * 0.09, y * 0.12, wz * 0.09, this.seed + 777) > 0.72) continue;
            }
            let b = 3; // Stone
            if (y === topY) {
              b = topY <= SEA_LEVEL + 1 ? 10 : (topY >= 56 ? 13 : 1);
            } else if (y >= topY - 3) {
              b = topY <= SEA_LEVEL + 1 ? 10 : 2;
            }
            setLocal(lx, y, lz, b);
          }

          for (let y = topY + 1; y <= SEA_LEVEL; y++) {
            setLocal(lx, y, lz, 11); // Water
          }

          if (topY > SEA_LEVEL + 1 && topY < 54) {
            const r = hash2(wx, wz, this.seed + 909) & 63;
            if (r < 6) setLocal(lx, topY + 1, lz, 15);
            else if (r === 7) setLocal(lx, topY + 1, lz, 14);
          }
        }
      }

      // Deterministic oak trees safely inside chunk interior
      for (let lx = 2; lx <= 13; lx += 4) {
        for (let lz = 2; lz <= 13; lz += 4) {
          const wx = baseX + lx;
          const wz = baseZ + lz;
          const topY = surface[(lz << 4) | lx];
          if (topY <= SEA_LEVEL + 2 || topY >= 54) continue;
          const h = hash2(wx, wz, this.seed + 515);
          if ((h & 15) === 0) {
            const trunkH = 4 + ((h >>> 4) & 1);
            for (let dy = 1; dy <= trunkH; dy++) setLocal(lx, topY + dy, lz, 6);
            const leafStart = topY + trunkH - 1;
            const leafTop = topY + trunkH + 2;
            for (let y = leafStart; y <= leafTop; y++) {
              const rad = y >= topY + trunkH + 1 ? 1 : 2;
              for (let dx = -rad; dx <= rad; dx++) {
                for (let dz = -rad; dz <= rad; dz++) {
                  if (dx === 0 && dz === 0 && y <= topY + trunkH) continue;
                  if (Math.abs(dx) === 2 && Math.abs(dz) === 2 && y === leafStart) continue;
                  const tx = lx + dx;
                  const tz = lz + dz;
                  if (tx >= 0 && tx < 16 && tz >= 0 && tz < 16 && getLocal(tx, y, tz) === 0) {
                    setLocal(tx, y, tz, 7);
                  }
                }
              }
            }
          }
        }
      }

      const ck = VoxelWorld.chunkKey(cx, cz);
      const edits = this.chunkEdits.get(ck);
      if (edits) {
        for (const [idx, blockId] of edits.entries()) {
          data[idx] = blockId;
          const ey = idx >>> 8;
          if (blockId !== 0 && ey > maxY) maxY = ey;
        }
      }

      const chunk = { cx, cz, data, maxY };
      this.chunks.set(ck, chunk);
      this.markDirtyWithNeighbors(cx, cz);
      return chunk;
    }

    getChunk(cx, cz) {
      return this.chunks.get(VoxelWorld.chunkKey(cx, cz)) || null;
    }

    getBlock(wx, wy, wz) {
      if (wy < 0 || wy >= CHUNK_H) return 0;
      const cx = Math.floor(wx / CHUNK_W);
      const cz = Math.floor(wz / CHUNK_W);
      const chunk = this.getChunk(cx, cz);
      if (!chunk) return 0;
      const lx = ((wx % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const lz = ((wz % CHUNK_W) + CHUNK_W) % CHUNK_W;
      return chunk.data[(wy << 8) | (lz << 4) | lx];
    }

    setBlock(wx, wy, wz, blockId, record = true) {
      if (wy < 0 || wy >= CHUNK_H) return;
      const cx = Math.floor(wx / CHUNK_W);
      const cz = Math.floor(wz / CHUNK_W);
      if (record) this.recordEdit(wx, wy, wz, blockId);
      const chunk = this.getChunk(cx, cz);
      if (!chunk) return;
      const lx = ((wx % CHUNK_W) + CHUNK_W) % CHUNK_W;
      const lz = ((wz % CHUNK_W) + CHUNK_W) % CHUNK_W;
      chunk.data[(wy << 8) | (lz << 4) | lx] = blockId;
      if (blockId !== 0 && wy > (chunk.maxY || 0)) chunk.maxY = wy;
      this.pendingDirty.add(VoxelWorld.chunkKey(cx, cz));
      if (lx === 0) this.markIfLoaded(cx - 1, cz);
      if (lx === 15) this.markIfLoaded(cx + 1, cz);
      if (lz === 0) this.markIfLoaded(cx, cz - 1);
      if (lz === 15) this.markIfLoaded(cx, cz + 1);
    }

    markIfLoaded(cx, cz) {
      const ck = VoxelWorld.chunkKey(cx, cz);
      if (this.chunks.has(ck)) this.pendingDirty.add(ck);
    }

    markDirtyWithNeighbors(cx, cz) {
      this.markIfLoaded(cx, cz);
      this.markIfLoaded(cx - 1, cz);
      this.markIfLoaded(cx + 1, cz);
      this.markIfLoaded(cx, cz - 1);
      this.markIfLoaded(cx, cz + 1);
    }

    pregenerateAround(px, pz, radius) {
      const pcx = Math.floor(px / CHUNK_W);
      const pcz = Math.floor(pz / CHUNK_W);
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dz = -radius; dz <= radius; dz++) {
          if (!this.getChunk(pcx + dx, pcz + dz)) {
            this.generateChunk(pcx + dx, pcz + dz);
          }
        }
      }
    }

    loadRleChunk(cx, cz, rle, maxYHint = 1) {
      const data = new Uint8Array(CHUNK_W * CHUNK_H * CHUNK_W);
      let pos = 0;
      let maxY = maxYHint | 0;
      if (Array.isArray(rle)) {
        for (let i = 0; i + 1 < rle.length; i += 2) {
          const id = rle[i] & 0xff;
          const cnt = Math.min(rle[i + 1] | 0, data.length - pos);
          if (cnt <= 0) break;
          if (id !== 0) {
            data.fill(id, pos, pos + cnt);
            const endY = (pos + cnt - 1) >>> 8;
            if (endY > maxY) maxY = endY;
          }
          pos += cnt;
        }
      }
      const ck = VoxelWorld.chunkKey(cx, cz);
      const chunk = { cx, cz, data, maxY: Math.max(1, maxY) };
      this.chunks.set(ck, chunk);
      this.markDirtyWithNeighbors(cx, cz);
      return chunk;
    }

    unloadChunk(cx, cz) {
      const ck = VoxelWorld.chunkKey(cx, cz);
      this.pendingDirty.delete(ck);
      return this.chunks.delete(ck) ? ck : null;
    }

    streamChunks(px, pz, renderDist, maxGenPerFrame = 2, budgetMs = 3.5) {
      const pcx = Math.floor(px / CHUNK_W);
      const pcz = Math.floor(pz / CHUNK_W);
      if (
        this._missingComplete &&
        pcx === this._lastStreamCx &&
        pcz === this._lastStreamCz &&
        renderDist === this._lastStreamRd
      ) {
        return [];
      }

      const rdChanged = renderDist < this._lastStreamRd;
      const movedChunk = pcx !== this._lastStreamCx || pcz !== this._lastStreamCz;
      this._lastStreamCx = pcx;
      this._lastStreamCz = pcz;
      this._lastStreamRd = renderDist;

      const unloadDist = renderDist + 3;
      const removed = [];

      if (movedChunk || rdChanged) {
        for (const [ck, chunk] of this.chunks.entries()) {
          if (Math.abs(chunk.cx - pcx) > unloadDist || Math.abs(chunk.cz - pcz) > unloadDist) {
            this.chunks.delete(ck);
            this.pendingDirty.delete(ck);
            removed.push(ck);
          }
        }
      }
      if (this.remoteOnly) {
        return removed;
      }

      const missing = [];
      for (let dx = -renderDist; dx <= renderDist; dx++) {
        for (let dz = -renderDist; dz <= renderDist; dz++) {
          const cx = pcx + dx;
          const cz = pcz + dz;
          if (!this.getChunk(cx, cz)) {
            missing.push({ cx, cz, d2: dx * dx + dz * dz });
          }
        }
      }
      if (missing.length === 0) {
        this._missingComplete = true;
        return removed;
      }

      missing.sort((a, b) => a.d2 - b.d2);
      const nowFn = (typeof global.performance !== 'undefined' && global.performance.now)
        ? () => global.performance.now()
        : () => Date.now();
      const t0 = nowFn();
      const limit = Math.min(maxGenPerFrame, missing.length);
      let generated = 0;
      for (let i = 0; i < limit; i++) {
        if (i > 0 && nowFn() - t0 >= budgetMs) break;
        this.generateChunk(missing[i].cx, missing[i].cz);
        generated++;
      }
      this._missingComplete = generated >= missing.length;
      return removed;
    }

    raycast(ox, oy, oz, dx, dy, dz, maxDist = 5.0) {
      let bx = Math.floor(ox);
      let by = Math.floor(oy);
      let bz = Math.floor(oz);

      const stepX = dx > 0 ? 1 : (dx < 0 ? -1 : 0);
      const stepY = dy > 0 ? 1 : (dy < 0 ? -1 : 0);
      const stepZ = dz > 0 ? 1 : (dz < 0 ? -1 : 0);

      const tDeltaX = stepX !== 0 ? Math.abs(1 / dx) : 1e30;
      const tDeltaY = stepY !== 0 ? Math.abs(1 / dy) : 1e30;
      const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dz) : 1e30;

      let tMaxX = stepX > 0 ? (bx + 1 - ox) * tDeltaX : (stepX < 0 ? (ox - bx) * tDeltaX : 1e30);
      let tMaxY = stepY > 0 ? (by + 1 - oy) * tDeltaY : (stepY < 0 ? (oy - by) * tDeltaY : 1e30);
      let tMaxZ = stepZ > 0 ? (bz + 1 - oz) * tDeltaZ : (stepZ < 0 ? (oz - bz) * tDeltaZ : 1e30);

      let nx = 0, ny = 1, nz = 0;
      let dist = 0;
      while (dist <= maxDist) {
        const id = this.getBlock(bx, by, bz);
        const b = BLOCKS[id];
        if (b && (b.solid || b.cross)) {
          return { hit: true, x: bx, y: by, z: bz, nx, ny, nz, blockId: id };
        }
        if (tMaxX < tMaxY && tMaxX < tMaxZ) {
          dist = tMaxX;
          tMaxX += tDeltaX;
          bx += stepX;
          nx = -stepX; ny = 0; nz = 0;
        } else if (tMaxY < tMaxZ) {
          dist = tMaxY;
          tMaxY += tDeltaY;
          by += stepY;
          nx = 0; ny = -stepY; nz = 0;
        } else {
          dist = tMaxZ;
          tMaxZ += tDeltaZ;
          bz += stepZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      }
      return { hit: false };
    }
  }

  class PlayerPhysics {
    constructor() {
      this.x = 8.5;
      this.y = 45;
      this.z = 8.5;
      this.vy = 0;
      this.yaw = 0;
      this.pitch = 0;
      this.onGround = false;
      this.flying = false;
      this.selectedSlot = 0;
      this.eyeHeight = 1.62;
      this.halfW = 0.30;
      this.height = 1.80;
    }

    addLook(dyaw, dpitch) {
      this.yaw = (this.yaw + dyaw) % 360;
      this.pitch = Math.max(-89.5, Math.min(89.5, this.pitch + dpitch));
    }

    getLookDir() {
      const yr = (this.yaw * Math.PI) / 180;
      const pr = (this.pitch * Math.PI) / 180;
      const cp = Math.cos(pr);
      return {
        x: -Math.sin(yr) * cp,
        y: -Math.sin(pr),
        z: Math.cos(yr) * cp
      };
    }

    collides(world, px, py, pz) {
      const minX = Math.floor(px - this.halfW);
      const maxX = Math.floor(px + this.halfW);
      const minY = Math.floor(py + 0.001);
      const maxY = Math.floor(py + this.height - 0.001);
      const minZ = Math.floor(pz - this.halfW);
      const maxZ = Math.floor(pz + this.halfW);
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          for (let bx = minX; bx <= maxX; bx++) {
            const b = BLOCKS[world.getBlock(bx, by, bz)];
            if (b && b.solid) return true;
          }
        }
      }
      return false;
    }

    wouldBlockOverlap(bx, by, bz) {
      return (
        this.x + this.halfW > bx && this.x - this.halfW < bx + 1 &&
        this.y + this.height > by && this.y < by + 1 &&
        this.z + this.halfW > bz && this.z - this.halfW < bz + 1
      );
    }

    update(dt, world, keys) {
      if (dt <= 0 || dt > 0.1) dt = Math.min(dt || 0.016, 0.05);
      const cx = Math.floor(this.x / CHUNK_W);
      const cz = Math.floor(this.z / CHUNK_W);
      if (!world.getChunk(cx, cz)) return;

      const rad = (this.yaw * Math.PI) / 180;
      const fwdX = -Math.sin(rad);
      const fwdZ = Math.cos(rad);
      const rightX = -Math.cos(rad);
      const rightZ = -Math.sin(rad);

      let mx = 0, mz = 0;
      if (keys.forward) { mx += fwdX; mz += fwdZ; }
      if (keys.back)    { mx -= fwdX; mz -= fwdZ; }
      if (keys.right)   { mx += rightX; mz += rightZ; }
      if (keys.left)    { mx -= rightX; mz -= rightZ; }
      const len = Math.hypot(mx, mz);
      if (len > 1e-6) { mx /= len; mz /= len; }

      const feetBlock = world.getBlock(Math.floor(this.x), Math.floor(this.y + 0.3), Math.floor(this.z));
      const inWater = BLOCKS[feetBlock] && BLOCKS[feetBlock].liquid;
      const speed = this.flying ? (keys.sprint ? 16 : 9.5) : (inWater ? 2.8 : (keys.sneak ? 2.0 : (keys.sprint ? 6.0 : 4.4)));

      if (this.flying) {
        this.vy = (keys.jump ? speed * 0.75 : 0) - (keys.sneak ? speed * 0.75 : 0);
      } else if (inWater) {
        this.vy -= 6 * dt;
        if (keys.jump) this.vy = 3.6;
        this.vy = Math.max(-4, Math.min(4.5, this.vy));
      } else {
        this.vy = Math.max(-48, this.vy - 28 * dt);
        if (keys.jump && this.onGround) {
          this.vy = 8.4;
          this.onGround = false;
        }
      }

      const ledgeGuard = !this.flying && !inWater && keys.sneak && this.onGround;
      const nx = this.x + mx * speed * dt;
      if (!this.collides(world, nx, this.y, this.z)) {
        if (!ledgeGuard || this.collides(world, nx, this.y - 0.6, this.z)) {
          this.x = nx;
        }
      }

      const nz = this.z + mz * speed * dt;
      if (!this.collides(world, this.x, this.y, nz)) {
        if (!ledgeGuard || this.collides(world, this.x, this.y - 0.6, nz)) {
          this.z = nz;
        }
      }

      const ny = this.y + this.vy * dt;
      if (!this.collides(world, this.x, ny, this.z)) {
        this.y = ny;
        this.onGround = false;
      } else {
        if (this.vy < 0) {
          this.y = Math.floor(this.y);
          this.onGround = true;
        }
        this.vy = 0;
      }

      if (this.y < -10) {
        const sp = world.findSafeSpawn();
        this.x = sp.x; this.y = sp.y; this.z = sp.z; this.vy = 0;
      }
    }
  }

  global.NarraWorld = {
    CHUNK_W,
    CHUNK_H,
    SEA_LEVEL,
    BLOCKS,
    HOTBAR_BLOCKS,
    INVENTORY_BLOCKS,
    VoxelWorld,
    PlayerPhysics
  };
})(typeof window !== 'undefined' ? window : globalThis);
