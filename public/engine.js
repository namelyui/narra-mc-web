(function (global) {
  'use strict';

  const { BLOCKS, ITEMS, CHUNK_W, CHUNK_H } = global.NarraWorld;

  const TILE_NAMES = [
    'grass_top', 'grass_side', 'dirt', 'stone', 'cobble', 'planks',
    'log_side', 'log_top', 'leaves', 'bricks', 'glass', 'sand',
    'water', 'bedrock', 'snow', 'flower', 'tall_grass',
    'stone_bricks', 'birch_planks', 'dark_planks', 'birch_log_side', 'birch_log_top',
    'gravel', 'clay', 'sandstone_top', 'sandstone_side', 'obsidian',
    'glowstone', 'gold_block', 'diamond_block',
    'wool_red', 'wool_blue', 'wool_green', 'wool_white', 'ice',
    'coal_ore', 'iron_ore', 'diamond_ore', 'crafting_top', 'crafting_side',
    'torch', 'furnace_front', 'furnace_side', 'furnace_top',
    'chest_front', 'chest_side', 'chest_top',
    'bed_top', 'bed_side', 'door',
    'cactus_side', 'cactus_top', 'spruce_log_side', 'spruce_log_top', 'spruce_leaves', 'lava',
    'farmland', 'wheat_0', 'wheat_1', 'wheat_2', 'sapling',
    'redstone_off', 'redstone_on', 'lever_off', 'lever_on', 'plate',
    'lamp_off', 'lamp_on', 'netherrack', 'portal', 'soul_sand', 'quartz_ore'
  ];

  function generateBlockIcons(canvas, tilePx, grid) {
    const icons = {};
    const iconCanvas = document.createElement('canvas');
    iconCanvas.width = 16;
    iconCanvas.height = 16;
    const ictx = iconCanvas.getContext('2d');
    for (const b of BLOCKS) {
      if (!b || b.id === 0) continue;
      const tName = b.side || b.top;
      const idx = TILE_NAMES.indexOf(tName);
      if (idx >= 0) {
        const tx = (idx % grid) * tilePx;
        const ty = Math.floor(idx / grid) * tilePx;
        ictx.clearRect(0, 0, 16, 16);
        ictx.drawImage(canvas, tx, ty, tilePx, tilePx, 0, 0, 16, 16);
        icons[b.id] = iconCanvas.toDataURL();
      }
    }
    return icons;
  }

  function createCrackCanvas() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 16;
    const ctx = c.getContext('2d');
    for (let s = 0; s < 8; s++) {
      const ox = s * 16;
      ctx.fillStyle = 'rgba(0,0,0,0.92)';
      const arms = s + 2;
      for (let k = 0; k < arms; k++) {
        let cx = 8 + ((k * 5) % 9) - 4;
        let cy = 8 + ((k * 7) % 9) - 4;
        for (let step = 0; step < s + 2; step++) {
          ctx.fillRect(ox + (cx & 15), cy & 15, 1, 1);
          cx += (k % 2 === 0 ? 1 : -1) * ((step + k) % 2);
          cy += (k % 3 === 0 ? 1 : -1);
        }
      }
    }
    return c;
  }

  function createProceduralAtlas() {
    const tilePx = 16;
    const grid = 16; // 16x16 = 256 tiles (256x256 px, power-of-two WebGL 1.0)
    const canvas = document.createElement('canvas');
    canvas.width = tilePx * grid;
    canvas.height = tilePx * grid;
    const ctx = canvas.getContext('2d');
    const uvs = {};
    const tileOrigins = {};
    let icons = {};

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
            const clump = (hash(x >> 1, y >> 1, 13) % 14) - 7;
            r = 86 + clump + (n >> 1); g = 172 + clump + (n >> 1); b = 62 + (n >> 1);
          } else if (name === 'dirt') {
            r = 128 + n; g = 88 + n; b = 58 + n;
          } else if (name === 'grass_side') {
            if (y < 4 || (y === 4 && hash(x, 0, 5) > 110)) {
              r = 86 + (n >> 1); g = 172 + (n >> 1); b = 62 + (n >> 1);
            } else {
              r = 128 + n; g = 88 + n; b = 58 + n;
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
          } else if (name === 'birch_planks') {
            const seam = y % 4 === 0 || (x === 0 && y < 8) || (x === 8 && y >= 8);
            const delta = seam ? -24 : (n >> 1);
            r = 216 + delta; g = 202 + delta; b = 152 + delta;
          } else if (name === 'dark_planks') {
            const seam = y % 4 === 0 || (x === 0 && y < 8) || (x === 8 && y >= 8);
            const delta = seam ? -18 : (n >> 1);
            r = 78 + delta; g = 55 + delta; b = 34 + delta;
          } else if (name === 'log_side') {
            const groove = x % 4 === 0 ? -18 : (x % 2 === 0 ? 6 : -4);
            r = 108 + groove + (n >> 1); g = 76 + groove + (n >> 1); b = 46 + groove + (n >> 1);
          } else if (name === 'log_top') {
            const dist = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
            if (dist > 6.2) { r = 98 + n; g = 70 + n; b = 44 + n; }
            else if (Math.floor(dist) % 2 === 0) { r = 172 + n; g = 136 + n; b = 88 + n; }
            else { r = 148 + n; g = 112 + n; b = 70 + n; }
          } else if (name === 'birch_log_side') {
            const streak = (y % 4 === 1 && hash(x >> 1, y, 31) < 92) || (y % 7 === 5 && hash(x >> 1, y, 47) < 70);
            const v = (streak ? 52 : 238) + (n >> 2);
            r = v; g = v - 2; b = v - 6;
          } else if (name === 'birch_log_top') {
            const dist = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
            if (dist > 6.3) { r = 228 + (n >> 2); g = 226 + (n >> 2); b = 218 + (n >> 2); }
            else if (Math.floor(dist) % 2 === 0) { r = 204 + (n >> 1); g = 186 + (n >> 1); b = 138 + (n >> 1); }
            else { r = 186 + (n >> 1); g = 166 + (n >> 1); b = 120 + (n >> 1); }
          } else if (name === 'leaves') {
            const h = hash(x, y, 77);
            const vein = ((x + y) & 3) === 0 || ((x * 3 + y * 5) % 11 === 0);
            if (h < 28) {
              r = 46; g = 104; b = 36; a = 0;
            } else {
              const tone = vein ? 18 : (h > 195 ? -14 : 4);
              r = 68 + tone + (n >> 1); g = 146 + tone + (n >> 1); b = 48 + (n >> 1);
            }
          } else if (name === 'bricks') {
            const row = Math.floor(y / 4);
            const mortar = y % 4 === 0 || ((x + (row % 2) * 4) % 8 === 0);
            if (mortar) { r = 195 + n; g = 190 + n; b = 180 + n; }
            else { r = 166 + n; g = 70 + n; b = 58 + n; }
          } else if (name === 'stone_bricks') {
            const row = Math.floor(y / 8);
            const mortar = y % 8 === 0 || ((x + (row % 2) * 8) % 16 === 0);
            const v = (mortar ? 86 : 128) + (n >> 1);
            r = v; g = v + 2; b = v + 4;
          } else if (name === 'glass') {
            const edge = x === 0 || y === 0 || x === 15 || y === 15 || (x === y && x >= 3 && x <= 5);
            r = 215; g = 242; b = 252;
            a = edge ? 235 : 42;
          } else if (name === 'sand') {
            r = 222 + n; g = 208 + n; b = 156 + n;
          } else if (name === 'gravel') {
            const pebble = hash(x, y, 131);
            const v = (pebble < 70 ? 105 : pebble > 190 ? 156 : 132) + (n >> 1);
            r = v; g = v - 3; b = v - 5;
          } else if (name === 'clay') {
            const v = 156 + (n >> 1);
            r = v; g = v + 6; b = v + 18;
          } else if (name === 'sandstone_top') {
            r = 224 + (n >> 1); g = 212 + (n >> 1); b = 162 + (n >> 1);
          } else if (name === 'sandstone_side') {
            const band = (y === 2 || y === 6 || y === 12) ? -18 : (y === 0 ? 12 : 0);
            r = 220 + band + (n >> 1); g = 206 + band + (n >> 1); b = 154 + band + (n >> 1);
          } else if (name === 'obsidian') {
            const fleck = hash(x, y, 211) < 38;
            r = (fleck ? 66 : 26) + (n >> 2);
            g = (fleck ? 34 : 18) + (n >> 2);
            b = (fleck ? 102 : 42) + (n >> 2);
          } else if (name === 'glowstone') {
            const crystal = (x + y) % 4 === 0 || (x - y + 16) % 5 === 0;
            r = crystal ? 255 : 232 + (n >> 1);
            g = crystal ? 228 : 178 + (n >> 1);
            b = crystal ? 120 : 66 + (n >> 1);
          } else if (name === 'gold_block') {
            const rim = x === 0 || y === 0 || x === 15 || y === 15;
            const shine = (x === 3 && y >= 3 && y <= 6) || (y === 3 && x >= 3 && x <= 6);
            r = shine ? 255 : (rim ? 210 : 244) + (n >> 2);
            g = shine ? 245 : (rim ? 158 : 200) + (n >> 2);
            b = shine ? 140 : (rim ? 38 : 58) + (n >> 2);
          } else if (name === 'diamond_block') {
            const rim = x === 0 || y === 0 || x === 15 || y === 15;
            const shine = (x === 3 && y >= 3 && y <= 6) || (y === 3 && x >= 3 && x <= 6);
            r = shine ? 215 : (rim ? 56 : 90) + (n >> 2);
            g = shine ? 255 : (rim ? 194 : 228) + (n >> 2);
            b = shine ? 252 : (rim ? 198 : 222) + (n >> 2);
          } else if (name === 'wool_red') {
            r = 182 + n; g = 52 + (n >> 1); b = 52 + (n >> 1);
          } else if (name === 'wool_blue') {
            r = 56 + (n >> 1); g = 86 + (n >> 1); b = 186 + n;
          } else if (name === 'wool_green') {
            r = 68 + (n >> 1); g = 140 + n; b = 54 + (n >> 1);
          } else if (name === 'wool_white') {
            const v = 236 + (n >> 1);
            r = v; g = v; b = v + 2;
          } else if (name === 'ice') {
            const streak = ((x - y + 16) % 7 === 0) ? 24 : 0;
            r = 146 + streak; g = 198 + streak; b = 250; a = 205;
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
          } else if (name === 'coal_ore' || name === 'iron_ore' || name === 'diamond_ore') {
            const v = 132 + n;
            r = v; g = v + 2; b = v + 5;
            const speck = ((x >= 3 && x <= 5 && y >= 3 && y <= 5) ||
                           (x >= 10 && x <= 12 && y >= 4 && y <= 6) ||
                           (x >= 4 && x <= 6 && y >= 10 && y <= 12) ||
                           (x >= 9 && x <= 11 && y >= 10 && y <= 12)) && hash(x, y, 31) > 70;
            if (speck) {
              if (name === 'coal_ore') { r = 34; g = 36; b = 40; }
              else if (name === 'iron_ore') { r = 216; g = 180; b = 148; }
              else { r = 68; g = 232; b = 226; }
            }
          } else if (name === 'crafting_top') {
            const rim = x === 0 || y === 0 || x === 15 || y === 15;
            const gridLine = (x === 5 || x === 10 || y === 5 || y === 10) && x > 1 && x < 14 && y > 1 && y < 14;
            const delta = rim ? -34 : (gridLine ? -45 : (n >> 1));
            r = 166 + delta; g = 122 + delta; b = 74 + delta;
          } else if (name === 'crafting_side') {
            const rim = x === 0 || y === 0 || x === 15 || y === 15;
            const toolSaw = x >= 4 && x <= 6 && y >= 4 && y <= 11;
            const toolHammer = x >= 10 && x <= 12 && y >= 5 && y <= 11;
            if (toolSaw || toolHammer) {
              r = 156; g = 166; b = 178;
            } else {
              const delta = rim ? -30 : (y === 4 ? -22 : (n >> 1));
              r = 168 + delta; g = 126 + delta; b = 78 + delta;
            }
          } else if (name === 'torch') {
            a = 0;
            if (x >= 7 && x <= 8 && y >= 6 && y <= 15) {
              r = 148; g = 102; b = 54; a = 255;
            } else if (x >= 6 && x <= 9 && y >= 2 && y <= 5) {
              r = 255; g = (y <= 3 ? 235 : 175); b = (y <= 3 ? 120 : 50); a = 255;
            }
          } else if (name === 'furnace_front' || name === 'furnace_side' || name === 'furnace_top') {
            const rim = x === 0 || y === 0 || x === 15 || y === 15;
            const v = (rim ? 96 : 122) + (n >> 1);
            r = v; g = v; b = v + 4;
            if (name === 'furnace_front') {
              if (x >= 4 && x <= 11 && y >= 3 && y <= 5) { r = 45; g = 45; b = 50; }
              else if (x >= 4 && x <= 11 && y >= 9 && y <= 13) {
                const ember = (x + y) % 3 === 0;
                r = ember ? 245 : 65; g = ember ? 135 : 35; b = ember ? 40 : 25;
              }
            }
          } else if (name === 'chest_front' || name === 'chest_side' || name === 'chest_top') {
            const rim = x <= 1 || y <= 1 || x >= 14 || y >= 14;
            const seam = y === 6 && name !== 'chest_top';
            const delta = rim ? -28 : (seam ? -38 : (n >> 1));
            r = 166 + delta; g = 114 + delta; b = 56 + delta;
            if (name === 'chest_front' && x >= 7 && x <= 8 && y >= 5 && y <= 8) {
              r = 225; g = 228; b = 236; // latch
            }
          } else if (name === 'bed_top') {
            if (x <= 4) { r = 240 + (n >> 2); g = 242 + (n >> 2); b = 246; }
            else { r = 192 + (n >> 1); g = 46; b = 46; }
          } else if (name === 'bed_side') {
            if (y < 9) { r = 186 + (n >> 1); g = 46; b = 46; }
            else { r = 148 + (n >> 1); g = 104; b = 58; }
          } else if (name === 'door') {
            const rim = x === 0 || x === 15 || y === 0 || y === 15;
            const win = y >= 2 && y <= 6 && ((x >= 3 && x <= 6) || (x >= 9 && x <= 12));
            if (win) { r = 195; g = 226; b = 245; a = 90; }
            else {
              const delta = rim ? -26 : (n >> 1);
              r = 158 + delta; g = 114 + delta; b = 64 + delta;
            }
          } else if (name === 'cactus_side') {
            const stripe = x % 4 === 0 ? -24 : 0;
            const spine = (x % 4 === 2 && y % 4 === 1) ? 45 : 0;
            r = 56 + stripe + spine + (n >> 1);
            g = 126 + stripe + spine + (n >> 1);
            b = 46 + stripe + spine + (n >> 1);
          } else if (name === 'cactus_top') {
            const ring = (x === 0 || y === 0 || x === 15 || y === 15) ? -18 : 8;
            r = 66 + ring + (n >> 1); g = 142 + ring + (n >> 1); b = 54 + ring + (n >> 1);
          } else if (name === 'spruce_log_side') {
            const ridge = x % 3 === 0 ? -12 : 4;
            r = 66 + ridge + (n >> 1); g = 46 + ridge + (n >> 1); b = 28 + ridge + (n >> 1);
          } else if (name === 'spruce_log_top') {
            const dist = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
            r = dist > 6 ? 64 : 138 + (n >> 1);
            g = dist > 6 ? 44 : 104 + (n >> 1);
            b = dist > 6 ? 26 : 64 + (n >> 1);
          } else if (name === 'spruce_leaves') {
            const h = hash(x, y, 89);
            if (h < 24) { r = 34; g = 74; b = 34; a = 0; }
            else { r = 48 + (n >> 1); g = 98 + (n >> 1); b = 46 + (n >> 1); }
          } else if (name === 'lava') {
            const crust = hash(x, y, 311) < 55;
            r = crust ? 210 : 252;
            g = crust ? 65 : (130 + ((x + y) % 5) * 18);
            b = crust ? 18 : 28;
            a = 235;
          } else if (name === 'farmland') {
            const ridge = y % 3 === 0 ? -18 : 6;
            r = 98 + ridge + (n >> 1); g = 64 + ridge + (n >> 1); b = 38 + ridge + (n >> 1);
          } else if (name === 'wheat_0' || name === 'wheat_1' || name === 'wheat_2') {
            a = 0;
            const hMin = name === 'wheat_0' ? 10 : (name === 'wheat_1' ? 6 : 2);
            if ((x === 3 || x === 6 || x === 10 || x === 13) && y >= hMin) {
              const ripe = name === 'wheat_2' && y < 7;
              r = ripe ? 234 : 112 + (n >> 1);
              g = ripe ? 186 : 178 + (n >> 1);
              b = ripe ? 54 : 52;
              a = 255;
            }
          } else if (name === 'sapling') {
            a = 0;
            if (x >= 7 && x <= 8 && y >= 8) { r = 108; g = 72; b = 42; a = 255; }
            else if (Math.abs(x - 7.5) + Math.abs(y - 5.5) < 5.2 && hash(x, y, 401) > 45) {
              r = 72 + n; g = 148 + n; b = 52 + (n >> 1); a = 255;
            }
          } else if (name === 'redstone_off' || name === 'redstone_on') {
            a = 0;
            if ((x >= 6 && x <= 9) || (y >= 6 && y <= 9)) {
              const on = name === 'redstone_on';
              r = on ? 245 : 115; g = on ? 42 : 18; b = on ? 42 : 18; a = 255;
            }
          } else if (name === 'lever_off' || name === 'lever_on') {
            a = 0;
            if (x >= 5 && x <= 10 && y >= 11) { r = 115; g = 115; b = 120; a = 255; }
            else if (x >= 7 && x <= 8 && y >= 5 && y <= 11) {
              const on = name === 'lever_on';
              r = on ? 238 : 138; g = on ? 64 : 96; b = on ? 50 : 54; a = 255;
            }
          } else if (name === 'plate') {
            const rim = x <= 1 || y <= 1 || x >= 14 || y >= 14;
            r = rim ? 140 : 175 + (n >> 1); g = rim ? 104 : 132 + (n >> 1); b = rim ? 62 : 82 + (n >> 1);
          } else if (name === 'lamp_off' || name === 'lamp_on') {
            const on = name === 'lamp_on';
            const frame = x <= 1 || y <= 1 || x >= 14 || y >= 14 || (x === 7 || y === 7);
            if (frame && !on) { r = 74; g = 50; b = 32; }
            else if (on) { r = frame ? 225 : 255; g = frame ? 186 : 232; b = frame ? 88 : 145; }
            else { r = 112 + (n >> 1); g = 78 + (n >> 1); b = 46 + (n >> 1); }
          } else if (name === 'netherrack') {
            const speck = hash(x, y, 505) < 48 ? -20 : 12;
            r = 122 + speck + n; g = 46 + (n >> 1); b = 46 + (n >> 1);
          } else if (name === 'portal') {
            const swirl = ((x + y) % 5 === 0 || (x - y + 16) % 6 === 0) ? 35 : 0;
            r = 128 + swirl; g = 34 + (swirl >> 1); b = 228 + (n >> 1); a = 195;
          } else if (name === 'soul_sand') {
            const face = ((x === 5 || x === 10) && y === 5) || (x >= 6 && x <= 9 && y >= 9 && y <= 11);
            r = (face ? 52 : 82) + (n >> 1); g = (face ? 40 : 62) + (n >> 1); b = (face ? 32 : 50) + (n >> 1);
          } else if (name === 'quartz_ore') {
            const q = ((x >= 3 && x <= 5 && y >= 4 && y <= 6) || (x >= 10 && x <= 12 && y >= 9 && y <= 12));
            r = q ? 236 : 122 + n; g = q ? 228 : 46 + (n >> 1); b = q ? 220 : 46 + (n >> 1);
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
      tileOrigins[name] = [(idx % grid) * step, Math.floor(idx / grid) * step];
    });

    icons = generateBlockIcons(canvas, tilePx, grid);
    const iconCanvas = document.createElement('canvas');
    iconCanvas.width = 16;
    iconCanvas.height = 16;
    const ictx = iconCanvas.getContext('2d');

    // Draw crisp 16x16 icons for Survival items & tools (IDs 101..120)
    const drawItemIcon = (item) => {
      ictx.clearRect(0, 0, 16, 16);
      const id = item.id;
      const tierColors = { 1: '#b88b52', 2: '#9aa0a8', 3: '#e2e6ec', 4: '#4ee6e0' };
      const handleCol = '#8a5d34';

      const px = (x, y, col, w = 1, h = 1) => {
        ictx.fillStyle = col;
        ictx.fillRect(x, y, w, h);
      };

      if (id === 101) { // Stick
        for (let k = 0; k < 10; k++) px(3 + k, 12 - k, '#9e6b3b', 2, 2);
      } else if (id === 102) { // Coal
        px(4, 3, '#2b2d33', 8, 10);
        px(3, 5, '#2b2d33', 10, 6);
        px(5, 5, '#464a54', 3, 2);
      } else if (id === 103) { // Iron Ingot
        px(3, 6, '#b8bec7', 10, 6);
        px(5, 4, '#eef2f7', 6, 4);
        px(4, 9, '#7d8590', 8, 2);
      } else if (id === 104) { // Diamond
        px(5, 2, '#5cf2ec', 6, 12);
        px(3, 4, '#5cf2ec', 10, 8);
        px(2, 6, '#36cfc9', 12, 4);
        px(5, 4, '#b8fffc', 3, 3);
      } else if (id === 121) { // Apple
        px(7, 2, '#6e4726', 2, 3);
        px(4, 4, '#dc2626', 8, 9);
        px(3, 6, '#ef4444', 10, 6);
        px(5, 5, '#fca5a5', 2, 2);
      } else if (id === 122 || id === 123) { // Raw / Cooked Porkchop
        const cooked = id === 123;
        px(3, 5, cooked ? '#b45309' : '#f472b6', 10, 7);
        px(4, 4, cooked ? '#d97706' : '#f9a8d4', 8, 6);
        px(9, 6, cooked ? '#fef3c7' : '#ffe4e6', 3, 2);
      } else if (id === 124 || id === 125) { // Raw Beef / Steak
        const cooked = id === 125;
        px(3, 4, cooked ? '#78350f' : '#b91c1c', 10, 8);
        px(4, 5, cooked ? '#92400e' : '#ef4444', 8, 6);
        px(6, 7, '#fca5a5', 3, 1);
      } else if (id === 126) { // Bread
        px(2, 6, '#b45309', 12, 6);
        px(3, 5, '#d97706', 10, 4);
        px(5, 6, '#fbbf24', 6, 2);
      } else if (id === 130) { // Wheat Seeds
        px(4, 10, '#84cc16', 2, 2); px(9, 11, '#a3e635', 2, 2); px(6, 7, '#65a30d', 2, 2); px(10, 6, '#84cc16', 2, 2);
      } else if (id === 131) { // Wheat
        for (let k = 0; k < 10; k++) px(3 + k, 12 - k, '#eab308', 3, 2);
        px(9, 2, '#facc15', 4, 4);
      } else if (id === 134) { // Bow
        px(4, 2, '#8a5d34', 2, 12); px(6, 3, '#8a5d34', 3, 2); px(9, 5, '#8a5d34', 2, 6); px(6, 11, '#8a5d34', 3, 2);
        px(4, 3, '#e2e8f0', 1, 10);
      } else if (id === 135) { // Arrow
        for (let k = 0; k < 9; k++) px(3 + k, 12 - k, '#9e6b3b', 2, 1);
        px(11, 2, '#cbd5e1', 3, 3); px(2, 11, '#f8fafc', 3, 3);
      } else if (id === 136) { // Flint & Steel
        px(4, 4, '#cbd5e1', 4, 7); px(8, 7, '#64748b', 4, 5); px(5, 3, '#fb923c', 2, 2);
      } else if (id === 137) { // Redstone Dust
        px(5, 5, '#ef4444', 6, 6); px(4, 7, '#dc2626', 8, 3); px(7, 4, '#fca5a5', 2, 2);
      } else if (id === 138) { // Gunpowder
        px(4, 6, '#52525b', 8, 7); px(5, 4, '#71717a', 6, 4);
      } else if (id === 139) { // Bone
        for (let k = 0; k < 8; k++) px(4 + k, 11 - k, '#f1f5f9', 2, 2);
        px(3, 10, '#f8fafc', 3, 3); px(10, 3, '#f8fafc', 3, 3);
      } else if (item.armorSlot === 'head') {
        const col = tierColors[item.tier] || '#a87143';
        px(3, 4, col, 10, 7); px(5, 8, '#111827', 6, 3);
      } else if (item.armorSlot === 'chest') {
        const col = tierColors[item.tier] || '#a87143';
        px(2, 3, col, 12, 4); px(4, 7, col, 8, 7);
      } else {
        const headCol = tierColors[item.tier] || '#d0d6e0';
        for (let k = 0; k < 9; k++) px(3 + k, 12 - k, handleCol, 2, 2);
        if (item.tool === 'pickaxe') {
          px(4, 2, headCol, 8, 2);
          px(10, 3, headCol, 3, 2);
          px(11, 5, headCol, 2, 4);
        } else if (item.tool === 'axe') {
          px(7, 2, headCol, 5, 5);
          px(10, 4, headCol, 3, 5);
        } else if (item.tool === 'hoe') {
          px(6, 2, headCol, 7, 2);
          px(11, 4, headCol, 2, 3);
        } else if (item.tool === 'shovel') {
          px(10, 2, headCol, 4, 4);
          px(9, 3, headCol, 3, 4);
        } else if (item.tool === 'sword') {
          for (let k = 0; k < 7; k++) px(7 + k, 8 - k, headCol, 2, 2);
          px(5, 8, '#664324', 5, 2);
        }
      }
      icons[id] = iconCanvas.toDataURL();
    };
    if (ITEMS) {
      for (const item of Object.values(ITEMS)) drawItemIcon(item);
    }

    return { canvas, uvs, tileOrigins, icons, tilePx, grid };
  }

  function fillPerspectiveMat4(out, fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    out[0] = f / aspect; out[1] = 0; out[2] = 0; out[3] = 0;
    out[4] = 0; out[5] = f; out[6] = 0; out[7] = 0;
    out[8] = 0; out[9] = 0; out[10] = (far + near) * nf; out[11] = -1;
    out[12] = 0; out[13] = 0; out[14] = 2 * far * near * nf; out[15] = 0;
    return out;
  }

  function fillLookAtMat4(out, ex, ey, ez, cx, cy, cz) {
    let fx = cx - ex, fy = cy - ey, fz = cz - ez;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;

    let sx = -fz, sy = 0, sz = fx;
    const sl = Math.hypot(sx, sy, sz) || 1;
    sx /= sl; sy /= sl; sz /= sl;

    const ux = sy * fz - sz * fy;
    const uy = sz * fx - sx * fz;
    const uz = sx * fy - sy * fx;

    out[0] = sx;  out[1] = ux;  out[2] = -fx; out[3] = 0;
    out[4] = sy;  out[5] = uy;  out[6] = -fy; out[7] = 0;
    out[8] = sz;  out[9] = uz;  out[10] = -fz; out[11] = 0;
    out[12] = -(sx * ex + sy * ey + sz * ez);
    out[13] = -(ux * ex + uy * ey + uz * ez);
    out[14] = fx * ex + fy * ey + fz * ez;
    out[15] = 1;
    return out;
  }

  function mulMat4(a, b, out) {
    for (let col = 0; col < 4; col++) {
      const b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
      for (let row = 0; row < 4; row++) {
        out[col * 4 + row] = a[row] * b0 + a[4 + row] * b1 + a[8 + row] * b2 + a[12 + row] * b3;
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

  function getChunkLocs(gl, prog) {
    return {
      prog,
      uViewProj: gl.getUniformLocation(prog, 'uViewProj'),
      uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
      uFogColor: gl.getUniformLocation(prog, 'uFogColor'),
      uFogStart: gl.getUniformLocation(prog, 'uFogStart'),
      uFogEnd: gl.getUniformLocation(prog, 'uFogEnd'),
      uSkyMult: gl.getUniformLocation(prog, 'uSkyMult'),
      uAtlas: gl.getUniformLocation(prog, 'uAtlas'),
      aPos: gl.getAttribLocation(prog, 'aPos'),
      aUv: gl.getAttribLocation(prog, 'aUv'),
      aTileOrigin: gl.getAttribLocation(prog, 'aTileOrigin'),
      aCol: gl.getAttribLocation(prog, 'aColor')
    };
  }

  // Shared 16x16 slice mask for zero-allocation greedy meshing
  const GREEDY_MASK = new Int32Array(256);

  function computeGreedySolidFaces(world, cx, cz, fastLeaves, onQuad, statsOut) {
    const chunk = world.getChunk(cx, cz);
    if (!chunk) return;
    const data = chunk.data;
    const lightData = chunk.light || null;
    const nLCh = world.getChunk(cx - 1, cz);
    const nRCh = world.getChunk(cx + 1, cz);
    const nBCh = world.getChunk(cx, cz - 1);
    const nFCh = world.getChunk(cx, cz + 1);
    const nL = nLCh?.data || null;
    const nR = nRCh?.data || null;
    const nB = nBCh?.data || null;
    const nF = nFCh?.data || null;
    const nLL = nLCh?.light || null;
    const nRL = nRCh?.light || null;
    const nBL = nBCh?.light || null;
    const nFL = nFCh?.light || null;

    const maxYLoop = Math.min(CHUNK_H - 1, (chunk.maxY || 96) + 1);

    const isGreedySolid = (id) => {
      if (id === 0) return false;
      const b = BLOCKS[id];
      if (!b || !b.solid || b.shape || b.translucent || b.cross) return false;
      if (!fastLeaves && (id === 7 || id === 47)) return false;
      return !b.transparent || (fastLeaves && (id === 7 || id === 47));
    };

    const getIdAt = (lx, y, lz) => {
      if (y < 0 || y >= CHUNK_H) return 0;
      if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) return data[(y << 8) | (lz << 4) | lx];
      if (lx < 0 && nL) return nL[(y << 8) | (lz << 4) | 15];
      if (lx >= 16 && nR) return nR[(y << 8) | (lz << 4)];
      if (lz < 0 && nB) return nB[(y << 8) | (15 << 4) | lx];
      if (lz >= 16 && nF) return nF[(y << 8) | lx];
      return 0;
    };

    const sampleLight = (lx, y, lz) => {
      if (y < 0) return 0x00;
      if (y >= CHUNK_H) return 0xf0;
      if (!lightData) return 0xf0;
      if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) return lightData[(y << 8) | (lz << 4) | lx];
      if (lx < 0 && nLL) return nLL[(y << 8) | (lz << 4) | 15];
      if (lx >= 16 && nRL) return nRL[(y << 8) | (lz << 4)];
      if (lz < 0 && nBL) return nBL[(y << 8) | (15 << 4) | lx];
      if (lz >= 16 && nFL) return nFL[(y << 8) | lx];
      return 0xf0;
    };

    const isOccludingAt = (lx, y, lz) => {
      const nid = getIdAt(lx, y, lz);
      if (nid === 0) return false;
      const nb = BLOCKS[nid];
      if (!nb || nb.cross || nb.shape) return false;
      if (fastLeaves && (nid === 7 || nid === 47)) return true;
      return !nb.transparent && !nb.liquid;
    };

    const mask = GREEDY_MASK;
    let naiveQuads = 0;
    let mergedQuads = 0;

    // 1. Horizontal slices (+Y dir=0, -Y dir=1)
    for (let dir = 0; dir < 2; dir++) {
      const dy = dir === 0 ? 1 : -1;
      for (let y = 0; y <= maxYLoop; y++) {
        let any = false;
        const yOff = y << 8;
        for (let lz = 0; lz < 16; lz++) {
          const zOff = yOff | (lz << 4);
          for (let lx = 0; lx < 16; lx++) {
            const id = data[zOff | lx];
            if (!isGreedySolid(id) || isOccludingAt(lx, y + dy, lz)) {
              mask[(lz << 4) | lx] = 0;
              continue;
            }
            naiveQuads++;
            const lByte = sampleLight(lx, y + dy, lz);
            const sky4 = lByte >>> 4;
            const blk4 = BLOCKS[id].emissive ? 15 : (lByte & 0xf);
            let ao = 0;
            if (dir === 0 && !BLOCKS[id].emissive) {
              if (isOccludingAt(lx + 1, y + 1, lz)) ao++;
              if (isOccludingAt(lx - 1, y + 1, lz)) ao++;
              if (isOccludingAt(lx, y + 1, lz + 1)) ao++;
              if (isOccludingAt(lx, y + 1, lz - 1)) ao++;
            }
            mask[(lz << 4) | lx] = (id << 12) | (sky4 << 8) | (blk4 << 4) | ao;
            any = true;
          }
        }
        if (!any) continue;
        for (let lz = 0; lz < 16; lz++) {
          for (let lx = 0; lx < 16; lx++) {
            const key = mask[(lz << 4) | lx];
            if (key === 0) continue;
            let w = 1;
            while (lx + w < 16 && mask[(lz << 4) | (lx + w)] === key) w++;
            let h = 1;
            outerY: while (lz + h < 16) {
              for (let k = 0; k < w; k++) {
                if (mask[((lz + h) << 4) | (lx + k)] !== key) break outerY;
              }
              h++;
            }
            for (let dz = 0; dz < h; dz++) {
              for (let dx = 0; dx < w; dx++) mask[((lz + dz) << 4) | (lx + dx)] = 0;
            }
            mergedQuads++;
            onQuad(dir, lx, y, lz, w, h, key);
          }
        }
      }
    }

    // 2. Z slices (+Z fw dir=2, -Z bk dir=3), width=lx, height=y
    for (let dir = 2; dir < 4; dir++) {
      const dz = dir === 2 ? 1 : -1;
      for (let lz = 0; lz < 16; lz++) {
        let baseY = 0;
        while (baseY <= maxYLoop) {
          const stripH = Math.min(16, maxYLoop - baseY + 1);
          let any = false;
          for (let py = 0; py < stripH; py++) {
            const y = baseY + py;
            const rowOff = (y << 8) | (lz << 4);
            for (let lx = 0; lx < 16; lx++) {
              const id = data[rowOff | lx];
              if (!isGreedySolid(id) || isOccludingAt(lx, y, lz + dz)) {
                mask[(py << 4) | lx] = 0;
                continue;
              }
              naiveQuads++;
              const selfL = sampleLight(lx, y, lz);
              const lByte = sampleLight(lx, y, lz + dz);
              const sky4 = lByte >>> 4;
              const blk4 = BLOCKS[id].emissive ? 15 : Math.max(selfL & 0xf, lByte & 0xf);
              mask[(py << 4) | lx] = (id << 12) | (sky4 << 8) | (blk4 << 4);
              any = true;
            }
          }
          if (any) {
            for (let py = 0; py < stripH; py++) {
              for (let lx = 0; lx < 16; lx++) {
                const key = mask[(py << 4) | lx];
                if (key === 0) continue;
                let w = 1;
                while (lx + w < 16 && mask[(py << 4) | (lx + w)] === key) w++;
                let h = 1;
                outerZ: while (py + h < stripH) {
                  for (let k = 0; k < w; k++) {
                    if (mask[((py + h) << 4) | (lx + k)] !== key) break outerZ;
                  }
                  h++;
                }
                for (let dy = 0; dy < h; dy++) {
                  for (let dx = 0; dx < w; dx++) mask[((py + dy) << 4) | (lx + dx)] = 0;
                }
                mergedQuads++;
                onQuad(dir, lx, baseY + py, lz, w, h, key);
              }
            }
          }
          baseY += 16;
        }
      }
    }

    // 3. X slices (+X rt dir=4, -X lf dir=5), width=lz, height=y
    for (let dir = 4; dir < 6; dir++) {
      const dx = dir === 4 ? 1 : -1;
      for (let lx = 0; lx < 16; lx++) {
        let baseY = 0;
        while (baseY <= maxYLoop) {
          const stripH = Math.min(16, maxYLoop - baseY + 1);
          let any = false;
          for (let py = 0; py < stripH; py++) {
            const y = baseY + py;
            const yOff = y << 8;
            for (let lz = 0; lz < 16; lz++) {
              const id = data[yOff | (lz << 4) | lx];
              if (!isGreedySolid(id) || isOccludingAt(lx + dx, y, lz)) {
                mask[(py << 4) | lz] = 0;
                continue;
              }
              naiveQuads++;
              const selfL = sampleLight(lx, y, lz);
              const lByte = sampleLight(lx + dx, y, lz);
              const sky4 = lByte >>> 4;
              const blk4 = BLOCKS[id].emissive ? 15 : Math.max(selfL & 0xf, lByte & 0xf);
              mask[(py << 4) | lz] = (id << 12) | (sky4 << 8) | (blk4 << 4);
              any = true;
            }
          }
          if (any) {
            for (let py = 0; py < stripH; py++) {
              for (let lz = 0; lz < 16; lz++) {
                const key = mask[(py << 4) | lz];
                if (key === 0) continue;
                let w = 1;
                while (lz + w < 16 && mask[(py << 4) | (lz + w)] === key) w++;
                let h = 1;
                outerX: while (py + h < stripH) {
                  for (let k = 0; k < w; k++) {
                    if (mask[((py + h) << 4) | (lz + k)] !== key) break outerX;
                  }
                  h++;
                }
                for (let dy = 0; dy < h; dy++) {
                  for (let dz = 0; dz < w; dz++) mask[((py + dy) << 4) | (lz + dz)] = 0;
                }
                mergedQuads++;
                onQuad(dir, lx, baseY + py, lz, w, h, key);
              }
            }
          }
          baseY += 16;
        }
      }
    }

    if (statsOut) {
      statsOut.naiveQuads = naiveQuads;
      statsOut.mergedQuads = mergedQuads;
    }
  }

  class VoxelRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('WebGL is not supported by this browser.');
      this.gl = gl;

      this.fov = 75;
      this.fastLeaves = false;
      this.lastDrawnChunks = 0;
      this.lastTotalChunks = 0;

      this.atlas = createProceduralAtlas();
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.canvas);

      this.crackCanvas = createCrackCanvas();
      this.crackTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.crackTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.crackCanvas);

      const solidVs =
        `attribute vec3 aPos;
         attribute vec2 aUv;
         attribute vec2 aTileOrigin;
         attribute vec4 aColor;
         uniform mat4 uViewProj;
         uniform vec3 uCamPos;
         varying vec2 vUv;
         varying vec2 vTileOrigin;
         varying vec4 vColor;
         varying float vDist;
         void main() {
           vUv = aUv;
           vTileOrigin = aTileOrigin;
           vColor = aColor;
           vDist = length(aPos - uCamPos);
           gl_Position = uViewProj * vec4(aPos, 1.0);
         }`;

      const solidFs =
        `#ifdef GL_FRAGMENT_PRECISION_HIGH
         precision highp float;
         #else
         precision mediump float;
         #endif
         varying vec2 vUv;
         varying vec2 vTileOrigin;
         varying vec4 vColor;
         varying float vDist;
         uniform sampler2D uAtlas;
         uniform vec3 uFogColor;
         uniform float uFogStart;
         uniform float uFogEnd;
         uniform float uSkyMult;
         void main() {
           vec2 atlasUv = vTileOrigin + (fract(vUv) * 0.05859375 + 0.001953125);
           vec4 tex = texture2D(uAtlas, atlasUv);
           float skyLit = vColor.g * uSkyMult;
           float blkLit = vColor.b;
           float lum = clamp(max(skyLit, blkLit), 0.12, 1.05) * vColor.r;
           float warm = clamp(blkLit - skyLit * 0.65, 0.0, 1.0);
           vec3 lightCol = mix(vec3(lum), vec3(lum * 1.04, lum * 0.92, lum * 0.72), warm * 0.6);
           vec3 lit = tex.rgb * lightCol;
           float fog = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
           gl_FragColor = vec4(mix(lit, uFogColor, fog), vColor.a);
         }`;

      const chunkVs =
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
         }`;

      const cutoutFs =
        `#ifdef GL_FRAGMENT_PRECISION_HIGH
         precision highp float;
         #else
         precision mediump float;
         #endif
         varying vec2 vUv;
         varying vec4 vColor;
         varying float vDist;
         uniform sampler2D uAtlas;
         uniform vec3 uFogColor;
         uniform float uFogStart;
         uniform float uFogEnd;
         uniform float uSkyMult;
         void main() {
           vec4 tex = texture2D(uAtlas, vUv);
           if (tex.a < 0.1) discard;
           float skyLit = vColor.g * uSkyMult;
           float blkLit = vColor.b;
           float lum = clamp(max(skyLit, blkLit), 0.12, 1.05) * vColor.r;
           float warm = clamp(blkLit - skyLit * 0.65, 0.0, 1.0);
           vec3 lightCol = mix(vec3(lum), vec3(lum * 1.04, lum * 0.92, lum * 0.72), warm * 0.6);
           vec4 col = vec4(tex.rgb * lightCol, tex.a * vColor.a);
           float fog = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
           gl_FragColor = vec4(mix(col.rgb, uFogColor, fog), col.a);
         }`;

      this.solidLoc = getChunkLocs(gl, createProgram(gl, solidVs, solidFs));
      this.cutoutLoc = getChunkLocs(gl, createProgram(gl, chunkVs, cutoutFs));

      const itemProg = createProgram(
        gl,
        `attribute vec3 aPos;
         attribute vec2 aUv;
         uniform mat4 uMvp;
         uniform vec4 uUvRect;
         varying vec2 vUv;
         void main() {
           vUv = mix(uUvRect.xy, uUvRect.zw, aUv);
           gl_Position = uMvp * vec4(aPos, 1.0);
         }`,
        `precision mediump float;
         varying vec2 vUv;
         uniform sampler2D uAtlas;
         uniform float uShade;
         void main() {
           vec4 tex = texture2D(uAtlas, vUv);
           if (tex.a < 0.1) discard;
           gl_FragColor = vec4(tex.rgb * uShade, tex.a);
         }`
      );
      this.itemLoc = {
        prog: itemProg,
        aPos: gl.getAttribLocation(itemProg, 'aPos'),
        aUv: gl.getAttribLocation(itemProg, 'aUv'),
        uMvp: gl.getUniformLocation(itemProg, 'uMvp'),
        uUvRect: gl.getUniformLocation(itemProg, 'uUvRect'),
        uAtlas: gl.getUniformLocation(itemProg, 'uAtlas'),
        uShade: gl.getUniformLocation(itemProg, 'uShade')
      };

      const boxProg = createProgram(
        gl,
        `attribute vec3 aPos;
         attribute float aShade;
         uniform mat4 uMvp;
         varying float vShade;
         void main() { vShade = aShade; gl_Position = uMvp * vec4(aPos, 1.0); }`,
        `precision mediump float;
         varying float vShade;
         uniform vec4 uColor;
         void main() { gl_FragColor = vec4(uColor.rgb * vShade, uColor.a); }`
      );
      this.boxLoc = {
        prog: boxProg,
        aPos: gl.getAttribLocation(boxProg, 'aPos'),
        aShade: gl.getAttribLocation(boxProg, 'aShade'),
        uMvp: gl.getUniformLocation(boxProg, 'uMvp'),
        uColor: gl.getUniformLocation(boxProg, 'uColor')
      };

      this.gpuChunks = new Map();
      this.selVbo = gl.createBuffer();
      this.playerVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.playerVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this._unitBoxVerts()), gl.STATIC_DRAW);

      this.itemCubeVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.itemCubeVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this._unitTexturedCubeVerts()), gl.STATIC_DRAW);

      // Reusable growable scratch buffers & fixed math buffers
      this._solidData = new Float32Array(65536);
      this._cutoutData = new Float32Array(32768);
      this._transData = new Float32Array(16384);
      this._projMat = new Float32Array(16);
      this._viewMat = new Float32Array(16);
      this._vpMat = new Float32Array(16);
      this._modelMat = new Float32Array(16);
      this._mvpMat = new Float32Array(16);
      this._frustumPlanes = new Float32Array(24);
      this._selVerts = new Float32Array(72);
    }

    setOptions(opts, world) {
      if (typeof opts.fov === 'number') this.fov = opts.fov;
      if (typeof opts.fastLeaves === 'boolean' && opts.fastLeaves !== this.fastLeaves) {
        this.fastLeaves = opts.fastLeaves;
        if (world) this.markAllChunksDirty(world);
      }
    }

    markAllChunksDirty(world) {
      for (const ck of world.chunks.keys()) {
        world.pendingDirty.add(ck);
      }
    }

    getHotbarIcons() {
      return this.atlas.icons;
    }

    applyCustomAtlasImage(img) {
      const gl = this.gl;
      const ctx = this.atlas.canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 256, 256);
      ctx.drawImage(img, 0, 0, 256, 256);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.canvas);
      const blockIcons = generateBlockIcons(this.atlas.canvas, 16, 16);
      Object.assign(this.atlas.icons, blockIcons);
    }

    resetDefaultAtlas() {
      const gl = this.gl;
      this.atlas = createProceduralAtlas();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.canvas);
    }

    static greedyBenchmarkChunk(world, cx, cz, fastLeaves = false) {
      const stats = { naiveQuads: 0, mergedQuads: 0 };
      computeGreedySolidFaces(world, cx, cz, fastLeaves, () => {}, stats);
      return stats;
    }

    _unitBoxVerts() {
      // Outward CCW faces with directional shade (x, y, z, shade)
      return [
        // -Z back (0.86)
         0.5,0,-0.5,0.86, -0.5,0,-0.5,0.86, -0.5,1,-0.5,0.86,   0.5,0,-0.5,0.86, -0.5,1,-0.5,0.86,  0.5,1,-0.5,0.86,
        // +Z front (0.92)
        -0.5,0, 0.5,0.92,  0.5,0, 0.5,0.92,  0.5,1, 0.5,0.92,  -0.5,0, 0.5,0.92,  0.5,1, 0.5,0.92, -0.5,1, 0.5,0.92,
        // -X left (0.78)
        -0.5,0,-0.5,0.78, -0.5,0, 0.5,0.78, -0.5,1, 0.5,0.78,  -0.5,0,-0.5,0.78, -0.5,1, 0.5,0.78, -0.5,1,-0.5,0.78,
        // +X right (0.78)
         0.5,0, 0.5,0.78,  0.5,0,-0.5,0.78,  0.5,1,-0.5,0.78,   0.5,0, 0.5,0.78,  0.5,1,-0.5,0.78,  0.5,1, 0.5,0.78,
        // +Y top (1.05)
        -0.5,1, 0.5,1.05,  0.5,1, 0.5,1.05,  0.5,1,-0.5,1.05,  -0.5,1, 0.5,1.05,  0.5,1,-0.5,1.05, -0.5,1,-0.5,1.05,
        // -Y bottom (0.62)
        -0.5,0,-0.5,0.62,  0.5,0,-0.5,0.62,  0.5,0, 0.5,0.62,  -0.5,0,-0.5,0.62,  0.5,0, 0.5,0.62, -0.5,0, 0.5,0.62
      ];
    }

    _unitTexturedCubeVerts() {
      return [
        -0.5,-0.5,-0.5, 0,1,  0.5,-0.5,-0.5, 1,1,  0.5,0.5,-0.5, 1,0, -0.5,-0.5,-0.5, 0,1,  0.5,0.5,-0.5, 1,0, -0.5,0.5,-0.5, 0,0,
        -0.5,-0.5, 0.5, 0,1,  0.5,0.5, 0.5, 1,0,  0.5,-0.5, 0.5, 1,1, -0.5,-0.5, 0.5, 0,1, -0.5,0.5, 0.5, 0,0,  0.5,0.5, 0.5, 1,0,
        -0.5,-0.5,-0.5, 0,1, -0.5,0.5, 0.5, 1,0, -0.5,-0.5, 0.5, 1,1, -0.5,-0.5,-0.5, 0,1, -0.5,0.5,-0.5, 0,0, -0.5,0.5, 0.5, 1,0,
         0.5,-0.5,-0.5, 0,1,  0.5,-0.5, 0.5, 1,1,  0.5,0.5, 0.5, 1,0,  0.5,-0.5,-0.5, 0,1,  0.5,0.5, 0.5, 1,0,  0.5,0.5,-0.5, 0,0,
        -0.5, 0.5,-0.5, 0,1,  0.5,0.5, 0.5, 1,0,  0.5,0.5,-0.5, 1,1, -0.5, 0.5,-0.5, 0,1, -0.5,0.5, 0.5, 0,0,  0.5,0.5, 0.5, 1,0,
        -0.5,-0.5,-0.5, 0,1,  0.5,-0.5,-0.5, 1,1,  0.5,-0.5, 0.5, 1,0, -0.5,-0.5,-0.5, 0,1,  0.5,-0.5, 0.5, 1,0, -0.5,-0.5, 0.5, 0,0
      ];
    }

    _ensureCap(key, needed) {
      let arr = this[key];
      if (arr.length >= needed) return arr;
      let nextLen = arr.length;
      while (nextLen < needed) nextLen *= 2;
      const grown = new Float32Array(nextLen);
      grown.set(arr);
      this[key] = grown;
      return grown;
    }

    _extractFrustum(m) {
      const p = this._frustumPlanes;
      // Left
      p[0] = m[3] + m[0];  p[1] = m[7] + m[4];  p[2] = m[11] + m[8];  p[3] = m[15] + m[12];
      // Right
      p[4] = m[3] - m[0];  p[5] = m[7] - m[4];  p[6] = m[11] - m[8];  p[7] = m[15] - m[12];
      // Bottom
      p[8] = m[3] + m[1];  p[9] = m[7] + m[5];  p[10] = m[11] + m[9]; p[11] = m[15] + m[13];
      // Top
      p[12] = m[3] - m[1]; p[13] = m[7] - m[5]; p[14] = m[11] - m[9]; p[15] = m[15] - m[13];
      // Near
      p[16] = m[3] + m[2]; p[17] = m[7] + m[6]; p[18] = m[11] + m[10]; p[19] = m[15] + m[14];
      // Far
      p[20] = m[3] - m[2]; p[21] = m[7] - m[6]; p[22] = m[11] - m[10]; p[23] = m[15] - m[14];

      for (let i = 0; i < 24; i += 4) {
        const len = Math.hypot(p[i], p[i + 1], p[i + 2]) || 1;
        p[i] /= len; p[i + 1] /= len; p[i + 2] /= len; p[i + 3] /= len;
      }
    }

    _aabbInFrustum(x0, y0, z0, x1, y1, z1) {
      const p = this._frustumPlanes;
      for (let i = 0; i < 24; i += 4) {
        const a = p[i], b = p[i + 1], c = p[i + 2], d = p[i + 3];
        const px = a >= 0 ? x1 : x0;
        const py = b >= 0 ? y1 : y0;
        const pz = c >= 0 ? z1 : z0;
        if (a * px + b * py + c * pz + d < 0) return false;
      }
      return true;
    }

    syncChunks(world, removedKeys, camCx = 0, camCz = 0, budgetMs = 3.5) {
      const gl = this.gl;
      for (const rk of removedKeys) {
        const gc = this.gpuChunks.get(rk);
        if (gc) {
          if (gc.opaqueBuf) gl.deleteBuffer(gc.opaqueBuf);
          if (gc.cutoutBuf) gl.deleteBuffer(gc.cutoutBuf);
          if (gc.transBuf) gl.deleteBuffer(gc.transBuf);
          this.gpuChunks.delete(rk);
        }
      }

      if (world.pendingDirty.size === 0) return;

      const t0 = performance.now();
      let built = 0;
      const dirtyList = world.pendingDirty.size > 1
        ? Array.from(world.pendingDirty).map((ck) => {
            const comma = ck.indexOf(',');
            const cx = ck.slice(0, comma) | 0;
            const cz = ck.slice(comma + 1) | 0;
            const dx = cx - camCx;
            const dz = cz - camCz;
            return { ck, cx, cz, d2: dx * dx + dz * dz };
          }).sort((a, b) => a.d2 - b.d2)
        : null;

      if (dirtyList) {
        for (let i = 0; i < dirtyList.length; i++) {
          if (built > 0 && performance.now() - t0 >= budgetMs) break;
          const item = dirtyList[i];
          world.pendingDirty.delete(item.ck);
          if (!world.getChunk(item.cx, item.cz)) continue;
          this._rebuildChunk(world, item.cx, item.cz, item.ck);
          built++;
        }
      } else {
        for (const ck of world.pendingDirty) {
          world.pendingDirty.delete(ck);
          const comma = ck.indexOf(',');
          const cx = ck.slice(0, comma) | 0;
          const cz = ck.slice(comma + 1) | 0;
          if (!world.getChunk(cx, cz)) continue;
          this._rebuildChunk(world, cx, cz, ck);
          break;
        }
      }
    }

    _rebuildChunk(world, cx, cz, ck) {
      const gl = this.gl;
      const chunk = world.getChunk(cx, cz);
      const data = chunk.data;
      const lightData = chunk.light || null;
      const nLCh = world.getChunk(cx - 1, cz);
      const nRCh = world.getChunk(cx + 1, cz);
      const nBCh = world.getChunk(cx, cz - 1);
      const nFCh = world.getChunk(cx, cz + 1);
      const nL = nLCh?.data || null;
      const nR = nRCh?.data || null;
      const nB = nBCh?.data || null;
      const nF = nFCh?.data || null;
      const nLL = nLCh?.light || null;
      const nRL = nRCh?.light || null;
      const nBL = nBCh?.light || null;
      const nFL = nFCh?.light || null;
      const uvs = this.atlas.uvs;
      const origins = this.atlas.tileOrigins;
      const fastLeaves = this.fastLeaves;

      let sLen = 0, cLen = 0, tLen = 0;

      const sampleLight = (lx, y, lz) => {
        if (y < 0) return 0x00;
        if (y >= CHUNK_H) return 0xf0;
        if (!lightData) return 0xf0;
        if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) return lightData[(y << 8) | (lz << 4) | lx];
        if (lx < 0 && nLL) return nLL[(y << 8) | (lz << 4) | 15];
        if (lx >= 16 && nRL) return nRL[(y << 8) | (lz << 4)];
        if (lz < 0 && nBL) return nBL[(y << 8) | (15 << 4) | lx];
        if (lz >= 16 && nFL) return nFL[(y << 8) | lx];
        return 0xf0;
      };

      const isOpaqueAt = (lx, y, lz) => {
        if (y < 0 || y >= CHUNK_H) return false;
        let id = 0;
        if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) id = data[(y << 8) | (lz << 4) | lx];
        else if (lx < 0 && nL) id = nL[(y << 8) | (lz << 4) | 15];
        else if (lx >= 16 && nR) id = nR[(y << 8) | (lz << 4)];
        else if (lz < 0 && nB) id = nB[(y << 8) | (15 << 4) | lx];
        else if (lz >= 16 && nF) id = nF[(y << 8) | lx];
        if (id === 0) return false;
        const nb = BLOCKS[id];
        return Boolean(nb && nb.solid && !nb.transparent);
      };

      // 11-float vertex for solidProg (pos3 + uv2 + tileOrig2 + col4)
      const pushSolidQuad = (x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3, uw, vh, orig, s, skyN, blkN) => {
        const arr = this._ensureCap('_solidData', sLen + 66);
        const tu = orig[0], tv = orig[1];
        let o = sLen;
        arr[o++]=x0; arr[o++]=y0; arr[o++]=z0; arr[o++]=0;  arr[o++]=vh; arr[o++]=tu; arr[o++]=tv; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=1;
        arr[o++]=x1; arr[o++]=y1; arr[o++]=z1; arr[o++]=uw; arr[o++]=vh; arr[o++]=tu; arr[o++]=tv; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=1;
        arr[o++]=x2; arr[o++]=y2; arr[o++]=z2; arr[o++]=uw; arr[o++]=0;  arr[o++]=tu; arr[o++]=tv; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=1;
        arr[o++]=x0; arr[o++]=y0; arr[o++]=z0; arr[o++]=0;  arr[o++]=vh; arr[o++]=tu; arr[o++]=tv; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=1;
        arr[o++]=x2; arr[o++]=y2; arr[o++]=z2; arr[o++]=uw; arr[o++]=0;  arr[o++]=tu; arr[o++]=tv; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=1;
        arr[o++]=x3; arr[o++]=y3; arr[o++]=z3; arr[o++]=0;  arr[o++]=0;  arr[o++]=tu; arr[o++]=tv; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=1;
        sLen = o;
      };

      const pushSolidBox = (x0,y0,z0, x1,y1,z1, origTop, origSide, skyN, blkN) => {
        pushSolidQuad(x0,y1,z1, x1,y1,z1, x1,y1,z0, x0,y1,z0, 0.99, 0.99, origTop,  1.0,  skyN, blkN);
        pushSolidQuad(x0,y0,z0, x1,y0,z0, x1,y0,z1, x0,y0,z1, 0.99, 0.99, origTop,  0.6,  skyN, blkN);
        pushSolidQuad(x1,y0,z0, x0,y0,z0, x0,y1,z0, x1,y1,z0, 0.99, 0.99, origSide, 0.84, skyN, blkN);
        pushSolidQuad(x0,y0,z1, x1,y0,z1, x1,y1,z1, x0,y1,z1, 0.99, 0.99, origSide, 0.84, skyN, blkN);
        pushSolidQuad(x0,y0,z0, x0,y0,z1, x0,y1,z1, x0,y1,z0, 0.99, 0.99, origSide, 0.74, skyN, blkN);
        pushSolidQuad(x1,y0,z1, x1,y0,z0, x1,y1,z0, x1,y1,z1, 0.99, 0.99, origSide, 0.74, skyN, blkN);
      };

      // 9-float vertex for cutoutProg (cutout & translucent)
      const pushQuad = (bufKey, lenRef, x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3, uv, s, skyN, blkN, a) => {
        const arr = this._ensureCap(bufKey, lenRef + 54);
        const u0 = uv[0], v0 = uv[1], u1 = uv[2], v1 = uv[3];
        let o = lenRef;
        arr[o++]=x0; arr[o++]=y0; arr[o++]=z0; arr[o++]=u0; arr[o++]=v1; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=a;
        arr[o++]=x1; arr[o++]=y1; arr[o++]=z1; arr[o++]=u1; arr[o++]=v1; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=a;
        arr[o++]=x2; arr[o++]=y2; arr[o++]=z2; arr[o++]=u1; arr[o++]=v0; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=a;
        arr[o++]=x0; arr[o++]=y0; arr[o++]=z0; arr[o++]=u0; arr[o++]=v1; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=a;
        arr[o++]=x2; arr[o++]=y2; arr[o++]=z2; arr[o++]=u1; arr[o++]=v0; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=a;
        arr[o++]=x3; arr[o++]=y3; arr[o++]=z3; arr[o++]=u0; arr[o++]=v0; arr[o++]=s; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=a;
        return o;
      };

      const pushBox = (bufKey, x0,y0,z0, x1,y1,z1, uvTop, uvSide, skyN, blkN, alpha, emissive) => {
        const sTop = emissive ? 1.05 : 1.0;
        const sBot = emissive ? 1.05 : 0.6;
        const sNS  = emissive ? 1.05 : 0.84;
        const sEW  = emissive ? 1.05 : 0.74;
        let len = bufKey === '_cutoutData' ? cLen : tLen;
        len = pushQuad(bufKey, len, x0,y1,z1, x1,y1,z1, x1,y1,z0, x0,y1,z0, uvTop,  sTop, skyN, blkN, alpha);
        len = pushQuad(bufKey, len, x0,y0,z0, x1,y0,z0, x1,y0,z1, x0,y0,z1, uvTop,  sBot, skyN, blkN, alpha);
        len = pushQuad(bufKey, len, x1,y0,z0, x0,y0,z0, x0,y1,z0, x1,y1,z0, uvSide, sNS,  skyN, blkN, alpha);
        len = pushQuad(bufKey, len, x0,y0,z1, x1,y0,z1, x1,y1,z1, x0,y1,z1, uvSide, sNS,  skyN, blkN, alpha);
        len = pushQuad(bufKey, len, x0,y0,z0, x0,y0,z1, x0,y1,z1, x0,y1,z0, uvSide, sEW,  skyN, blkN, alpha);
        len = pushQuad(bufKey, len, x1,y0,z1, x1,y0,z0, x1,y1,z0, x1,y1,z1, uvSide, sEW,  skyN, blkN, alpha);
        if (bufKey === '_cutoutData') cLen = len;
        else tLen = len;
      };

      const shouldDraw = (self, nid) => {
        if (nid === 0) return true;
        const nb = BLOCKS[nid];
        if (!nb || nb.cross || nb.shape) return true;
        if (self.liquid && nb.liquid) return false;
        if (fastLeaves && (nb.id === 7 || nb.id === 47)) return false;
        if (self.transparent && nb.id === self.id) return false;
        return nb.transparent || nb.liquid;
      };

      const baseX = cx * CHUNK_W;
      const baseZ = cz * CHUNK_W;
      const maxYLoop = Math.min(CHUNK_H - 1, (chunk.maxY || 96) + 1);
      const inv15 = 1 / 15;

      // Pass A: Greedy-merged solid opaque blocks
      computeGreedySolidFaces(world, cx, cz, fastLeaves, (dir, lx, y, lz, w, h, key) => {
        const id = key >>> 12;
        const b = BLOCKS[id];
        if (!b) return;
        const skyN = ((key >>> 8) & 0xf) * inv15;
        const blkN = ((key >>> 4) & 0xf) * inv15;
        const ao = key & 0xf;
        const wx = baseX + lx;
        const wz = baseZ + lz;
        const tOrig = origins[dir === 0 ? b.top : (dir === 1 ? b.bottom : b.side)] || origins.stone;
        const uw = w - 0.001;
        const vh = h - 0.001;

        if (dir === 0) {
          const s = (b.emissive ? 1.12 : 1.0) * (1.0 - ao * 0.028);
          pushSolidQuad(wx, y+1, wz+h, wx+w, y+1, wz+h, wx+w, y+1, wz, wx, y+1, wz, uw, vh, tOrig, s, skyN, blkN);
        } else if (dir === 1) {
          const s = b.emissive ? 1.12 : 0.55;
          pushSolidQuad(wx, y, wz, wx+w, y, wz, wx+w, y, wz+h, wx, y, wz+h, uw, vh, tOrig, s, skyN, blkN);
        } else if (dir === 2) {
          const s = b.emissive ? 1.12 : 0.82;
          pushSolidQuad(wx, y, wz+1, wx+w, y, wz+1, wx+w, y+h, wz+1, wx, y+h, wz+1, uw, vh, tOrig, s, skyN, blkN);
        } else if (dir === 3) {
          const s = b.emissive ? 1.12 : 0.82;
          pushSolidQuad(wx+w, y, wz, wx, y, wz, wx, y+h, wz, wx+w, y+h, wz, uw, vh, tOrig, s, skyN, blkN);
        } else if (dir === 4) {
          const s = b.emissive ? 1.12 : 0.72;
          pushSolidQuad(wx+1, y, wz+w, wx+1, y, wz, wx+1, y+h, wz, wx+1, y+h, wz+w, uw, vh, tOrig, s, skyN, blkN);
        } else {
          const s = b.emissive ? 1.12 : 0.72;
          pushSolidQuad(wx, y, wz, wx, y, wz+w, wx, y+h, wz+w, wx, y+h, wz, uw, vh, tOrig, s, skyN, blkN);
        }
      });

      // Pass B: Non-greedy special shapes, plants, leaves, glass, water, lava, portal
      for (let y = 0; y <= maxYLoop; y++) {
        const yOff = y << 8;
        for (let lz = 0; lz < 16; lz++) {
          const zOff = yOff | (lz << 4);
          const wz = baseZ + lz;
          for (let lx = 0; lx < 16; lx++) {
            const id = data[zOff | lx];
            if (id === 0) continue;
            const b = BLOCKS[id];
            if (!b) continue;
            // Skip blocks handled in Pass A
            if (b.solid && !b.shape && !b.translucent && !b.cross) {
              if (fastLeaves || (id !== 7 && id !== 47)) continue;
            }
            const wx = baseX + lx;
            const selfL = sampleLight(lx, y, lz);
            const selfSky = (selfL >>> 4) * inv15;
            const selfBlk = (selfL & 0xf) * inv15;

            if (b.cross) {
              const uv = uvs[b.side] || uvs.stone;
              cLen = pushQuad('_cutoutData', cLen, wx+0.15,y,wz+0.15, wx+0.85,y,wz+0.85, wx+0.85,y+0.9,wz+0.85, wx+0.15,y+0.9,wz+0.15, uv, 0.92, selfSky, selfBlk, 1);
              cLen = pushQuad('_cutoutData', cLen, wx+0.85,y,wz+0.15, wx+0.15,y,wz+0.85, wx+0.15,y+0.9,wz+0.85, wx+0.85,y+0.9,wz+0.15, uv, 0.92, selfSky, selfBlk, 1);
              continue;
            }

            if (b.shape === 'torch') {
              const uv = uvs[b.side] || uvs.torch;
              pushBox('_cutoutData', wx+0.42, y, wz+0.42, wx+0.58, y+0.62, wz+0.58, uv, uv, selfSky, Math.max(selfBlk, b.emissive ? 1.0 : 0.75), 1.0, Boolean(b.emissive));
              continue;
            }
            if (b.shape === 'carpet') {
              const uv = uvs[b.top] || uvs.stone;
              pushBox('_cutoutData', wx+0.08, y, wz+0.08, wx+0.92, y+0.10, wz+0.92, uv, uv, selfSky, Math.max(selfBlk, b.emissive ? 0.9 : 0), 1.0, Boolean(b.emissive));
              continue;
            }
            if (b.shape === 'slab') {
              pushSolidBox(wx, y, wz, wx+1, y+0.5, wz+1, origins[b.top] || origins.stone, origins[b.side] || origins.stone, selfSky, selfBlk);
              continue;
            }
            if (b.shape === 'stairs') {
              const orig = origins[b.top] || origins.cobble;
              pushSolidBox(wx, y, wz, wx+1, y+0.5, wz+1, orig, orig, selfSky, selfBlk);
              pushSolidBox(wx, y+0.5, wz, wx+1, y+1.0, wz+0.5, orig, orig, selfSky, selfBlk);
              continue;
            }
            if (b.shape === 'door') {
              const uv = uvs.door || uvs.planks;
              pushBox('_cutoutData', wx, y, wz+0.42, wx+1, y+1, wz+0.58, uv, uv, selfSky, selfBlk, 1.0, false);
              continue;
            }
            if (b.shape === 'door_open') {
              const uv = uvs.door || uvs.planks;
              pushBox('_cutoutData', wx+0.02, y, wz, wx+0.18, y+1, wz+1, uv, uv, selfSky, selfBlk, 1.0, false);
              continue;
            }
            if (b.shape === 'fence') {
              const orig = origins[b.side] || origins.planks;
              pushSolidBox(wx+0.38, y, wz+0.38, wx+0.62, y+1, wz+0.62, orig, orig, selfSky, selfBlk);
              if (isOpaqueAt(lx+1, y, lz) || BLOCKS[lx<15?data[zOff|lx+1]:0]?.shape==='fence') {
                pushSolidBox(wx+0.62, y+0.35, wz+0.44, wx+1, y+0.82, wz+0.56, orig, orig, selfSky, selfBlk);
              }
              if (isOpaqueAt(lx-1, y, lz) || BLOCKS[lx>0?data[zOff|lx-1]:0]?.shape==='fence') {
                pushSolidBox(wx, y+0.35, wz+0.44, wx+0.38, y+0.82, wz+0.56, orig, orig, selfSky, selfBlk);
              }
              if (isOpaqueAt(lx, y, lz+1) || BLOCKS[lz<15?data[yOff|((lz+1)<<4)|lx]:0]?.shape==='fence') {
                pushSolidBox(wx+0.44, y+0.35, wz+0.62, wx+0.56, y+0.82, wz+1, orig, orig, selfSky, selfBlk);
              }
              if (isOpaqueAt(lx, y, lz-1) || BLOCKS[lz>0?data[yOff|((lz-1)<<4)|lx]:0]?.shape==='fence') {
                pushSolidBox(wx+0.44, y+0.35, wz, wx+0.56, y+0.82, wz+0.38, orig, orig, selfSky, selfBlk);
              }
              continue;
            }

            const isTrans = Boolean(b.translucent);
            const bufKey = isTrans ? '_transData' : '_cutoutData';
            const alpha = b.liquid ? (b.id === 49 ? 0.92 : 0.68) : (b.id === 63 ? 0.78 : (b.translucent ? 0.85 : 1.0));
            const shadeTop = b.emissive ? 1.12 : 1.0;
            const shadeBot = b.emissive ? 1.12 : 0.55;
            const shadeNS  = b.emissive ? 1.12 : 0.82;
            const shadeEW  = b.emissive ? 1.12 : 0.72;

            const upId = y < CHUNK_H - 1 ? data[((y + 1) << 8) | (lz << 4) | lx] : 0;
            const dnId = y > 0 ? data[((y - 1) << 8) | (lz << 4) | lx] : 0;
            const bkId = lz > 0 ? data[yOff | ((lz - 1) << 4) | lx] : (nB ? nB[yOff | (15 << 4) | lx] : 0);
            const fwId = lz < 15 ? data[yOff | ((lz + 1) << 4) | lx] : (nF ? nF[yOff | lx] : 0);
            const lfId = lx > 0 ? data[zOff | (lx - 1)] : (nL ? nL[zOff | 15] : 0);
            const rtId = lx < 15 ? data[zOff | (lx + 1)] : (nR ? nR[zOff] : 0);

            const emitSpecial = (nlx, ny, nlz, x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3, uv, baseShade) => {
              const lByte = sampleLight(nlx, ny, nlz);
              const isLeaf = b.id === 7 || b.id === 47;
              const skyN = isLeaf ? Math.max(0.62, (lByte >>> 4) * inv15) : (lByte >>> 4) * inv15;
              const blkN = b.emissive ? 1.0 : Math.max(selfBlk, (lByte & 0xf) * inv15);
              if (bufKey === '_cutoutData') cLen = pushQuad(bufKey, cLen, x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3, uv, baseShade, skyN, blkN, alpha);
              else tLen = pushQuad(bufKey, tLen, x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3, uv, baseShade, skyN, blkN, alpha);
            };

            const topYPos = b.liquid ? y + 0.92 : y + 1;
            if (shouldDraw(b, upId)) emitSpecial(lx, y + 1, lz, wx,topYPos,wz+1, wx+1,topYPos,wz+1, wx+1,topYPos,wz, wx,topYPos,wz, uvs[b.top], shadeTop);
            if (shouldDraw(b, dnId)) emitSpecial(lx, y - 1, lz, wx,y,wz, wx+1,y,wz, wx+1,y,wz+1, wx,y,wz+1, uvs[b.bottom], shadeBot);
            if (shouldDraw(b, bkId)) emitSpecial(lx, y, lz - 1, wx+1,y,wz, wx,y,wz, wx,topYPos,wz, wx+1,topYPos,wz, uvs[b.side], shadeNS);
            if (shouldDraw(b, fwId)) emitSpecial(lx, y, lz + 1, wx,y,wz+1, wx+1,y,wz+1, wx+1,topYPos,wz+1, wx,topYPos,wz+1, uvs[b.side], shadeNS);
            if (shouldDraw(b, lfId)) emitSpecial(lx - 1, y, lz, wx,y,wz, wx,y,wz+1, wx,topYPos,wz+1, wx,topYPos,wz, uvs[b.side], shadeEW);
            if (shouldDraw(b, rtId)) emitSpecial(lx + 1, y, lz, wx+1,y,wz+1, wx+1,y,wz, wx+1,topYPos,wz, wx+1,topYPos,wz+1, uvs[b.side], shadeEW);
          }
        }
      }

      let gc = this.gpuChunks.get(ck);
      if (!gc) {
        gc = {
          cx, cz, maxY: maxYLoop + 1,
          opaqueBuf: null, opaqueCount: 0,
          cutoutBuf: null, cutoutCount: 0,
          transBuf: null, transCount: 0
        };
        this.gpuChunks.set(ck, gc);
      } else {
        gc.maxY = maxYLoop + 1;
      }

      if (sLen > 0) {
        if (!gc.opaqueBuf) gc.opaqueBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, gc.opaqueBuf);
        gl.bufferData(gl.ARRAY_BUFFER, this._solidData.subarray(0, sLen), gl.STATIC_DRAW);
        gc.opaqueCount = sLen / 11;
      } else {
        gc.opaqueCount = 0;
      }

      if (cLen > 0) {
        if (!gc.cutoutBuf) gc.cutoutBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, gc.cutoutBuf);
        gl.bufferData(gl.ARRAY_BUFFER, this._cutoutData.subarray(0, cLen), gl.STATIC_DRAW);
        gc.cutoutCount = cLen / 9;
      } else {
        gc.cutoutCount = 0;
      }

      if (tLen > 0) {
        if (!gc.transBuf) gc.transBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, gc.transBuf);
        gl.bufferData(gl.ARRAY_BUFFER, this._transData.subarray(0, tLen), gl.STATIC_DRAW);
        gc.transCount = tLen / 9;
      } else {
        gc.transCount = 0;
      }
    }

    computeSkyColor(dayTime, dimension = 'overworld') {
      if (dimension === 'nether') {
        return { rgb: [0.24, 0.05, 0.05], skyMult: 0.45 };
      }
      const t = ((dayTime % 24000) + 24000) % 24000;
      let d;
      if (t < 12000) d = 1.0;
      else if (t < 13500) d = 1.0 - (t - 12000) / 1500;
      else if (t < 22500) d = 0.08;
      else d = 0.08 + ((t - 22500) / 1500) * 0.92;
      return {
        rgb: [0.05 + 0.45 * d, 0.07 + 0.65 * d, 0.12 + 0.86 * d],
        skyMult: 0.22 + 0.78 * d
      };
    }

    _bindChunkProgram(loc, vp, playerX, eyeY, playerZ, sky, fogStart, fogEnd) {
      const gl = this.gl;
      gl.useProgram(loc.prog);
      gl.uniformMatrix4fv(loc.uViewProj, false, vp);
      gl.uniform3f(loc.uCamPos, playerX, eyeY, playerZ);
      gl.uniform3f(loc.uFogColor, sky.rgb[0], sky.rgb[1], sky.rgb[2]);
      gl.uniform1f(loc.uFogStart, fogStart);
      gl.uniform1f(loc.uFogEnd, fogEnd);
      gl.uniform1f(loc.uSkyMult, sky.skyMult);
      gl.uniform1i(loc.uAtlas, 0);
      gl.enableVertexAttribArray(loc.aPos);
      gl.enableVertexAttribArray(loc.aUv);
      if (loc.aTileOrigin >= 0) gl.enableVertexAttribArray(loc.aTileOrigin);
      gl.enableVertexAttribArray(loc.aCol);
    }

    projectToScreen(wx, wy, wz, cssW, cssH, out) {
      const m = this._vpMat;
      const cx = m[0] * wx + m[4] * wy + m[8] * wz + m[12];
      const cy = m[1] * wx + m[5] * wy + m[9] * wz + m[13];
      const cw = m[3] * wx + m[7] * wy + m[11] * wz + m[15];
      if (cw <= 0.05) {
        out.visible = false;
        return out;
      }
      const ndcX = cx / cw;
      const ndcY = cy / cw;
      out.x = (ndcX * 0.5 + 0.5) * cssW;
      out.y = (0.5 - ndcY * 0.5) * cssH;
      out.visible = ndcX >= -1.1 && ndcX <= 1.1 && ndcY >= -1.1 && ndcY <= 1.1;
      return out;
    }

    _drawColorBox(vp, bp, cx, y, cz, sx, sy, sz, yawRad, r, g, b, a = 1.0) {
      const gl = this.gl;
      const model = this._modelMat;
      const c = Math.cos(yawRad);
      const s = Math.sin(yawRad);
      model[0] = c * sx;  model[1] = 0;   model[2] = -s * sx; model[3] = 0;
      model[4] = 0;       model[5] = sy;  model[6] = 0;       model[7] = 0;
      model[8] = s * sz;  model[9] = 0;   model[10] = c * sz; model[11] = 0;
      model[12] = cx;     model[13] = y;  model[14] = cz;     model[15] = 1;
      const mvp = mulMat4(vp, model, this._mvpMat);
      gl.uniformMatrix4fv(bp.uMvp, false, mvp);
      gl.uniform4f(bp.uColor, r, g, b, a);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
    }

    _drawArticulatedEntity(vp, bp, ent) {
      const c = ent.color || '#38bdf8';
      let r = parseInt(c.slice(1, 3), 16) / 255 || 0.3;
      let g = parseInt(c.slice(3, 5), 16) / 255 || 0.7;
      let b = parseInt(c.slice(5, 7), 16) / 255 || 0.9;
      if (ent.hurtTimer > 0) {
        r = 0.98; g = 0.28; b = 0.28;
      }
      const yaw = ent.yaw || 0;
      const legSwing = Math.sin(ent.walkPhase || 0) * 0.14;
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);

      if (ent.model === 'quad') {
        const isSpider = ent.type === 'spider';
        const isWolf = ent.type === 'wolf';
        const isPig = ent.type === 'pig';
        const isCow = ent.type === 'cow';
        const isSheep = ent.type === 'sheep';
        const sitDrop = (isWolf && ent.sitting) ? 0.14 : 0;
        const bodyH = isSpider ? 0.28 : (isWolf ? 0.38 : (isPig ? 0.44 : 0.52));
        const legH = Math.max(0.14, (isSpider ? 0.28 : (isWolf ? 0.34 : 0.42)) - sitDrop);
        const bodyW = isSpider ? 0.66 : (isWolf ? 0.40 : (isSheep ? 0.60 : 0.54));
        const bodyLen = isSpider ? 0.86 : (isWolf ? 0.78 : 0.92);

        // Torso (note yaw faces +cosY/+sinY; local Z is length along cosY/sinY if rotated around Y:
        //Wait: _drawColorBox uses x'=cx*c + sz*s, z'= -cx*s + sz*c, so local +X points toward (cos(yaw), -sin(yaw))!
        // Since head uses hx = ent.x + cosY*(len*0.55), hz = ent.z + sinY*(len*0.55), body length is along X when rotated by -yaw!)
        const drawY = -yaw;
        this._drawColorBox(vp, bp, ent.x, ent.y + legH, ent.z, bodyLen, bodyH, bodyW, drawY, r, g, b, 1.0);

        if (isCow && ent.hurtTimer <= 0) {
          this._drawColorBox(vp, bp, ent.x + cosY * 0.08, ent.y + legH + bodyH - 0.06, ent.z + sinY * 0.08, 0.38, 0.10, 0.44, drawY, 0.92, 0.92, 0.92, 1.0);
        }
        if (isWolf) {
          // Tail & collar
          const tx = ent.x - cosY * (bodyLen * 0.55);
          const tz = ent.z - sinY * (bodyLen * 0.55);
          this._drawColorBox(vp, bp, tx, ent.y + legH + 0.14, tz, 0.32, 0.12, 0.12, drawY, r * 0.9, g * 0.9, b * 0.9, 1.0);
          if (ent.tamed) {
            const cx = ent.x + cosY * (bodyLen * 0.36);
            const cz = ent.z + sinY * (bodyLen * 0.36);
            this._drawColorBox(vp, bp, cx, ent.y + legH + 0.04, cz, 0.14, bodyH + 0.04, bodyW + 0.05, drawY, 0.92, 0.18, 0.18, 1.0);
          }
        }

        // Head
        const hx = ent.x + cosY * (bodyLen * 0.54);
        const hz = ent.z + sinY * (bodyLen * 0.54);
        const headY = ent.y + legH + (isSpider ? 0.02 : 0.14);
        const hr = (isSheep && ent.hurtTimer <= 0) ? 0.88 : r * 0.92;
        const hg = (isSheep && ent.hurtTimer <= 0) ? 0.76 : g * 0.92;
        const hb = (isSheep && ent.hurtTimer <= 0) ? 0.62 : b * 0.92;
        const hSize = isWolf ? 0.36 : 0.42;
        this._drawColorBox(vp, bp, hx, headY, hz, hSize, hSize, hSize, drawY, hr, hg, hb, 1.0);

        // Eyes & Snout / Ears
        const sx = hx + cosY * (hSize * 0.48);
        const sz = hz + sinY * (hSize * 0.48);
        const eyeSideX = -sinY * 0.11;
        const eyeSideZ = cosY * 0.11;
        if (isPig || isWolf || isCow) {
          const sr = isPig ? 0.96 : (isCow ? 0.78 : 0.82);
          const sg = isPig ? 0.62 : (isCow ? 0.68 : 0.80);
          const sb = isPig ? 0.72 : (isCow ? 0.62 : 0.76);
          this._drawColorBox(vp, bp, sx, headY + 0.06, sz, 0.18, 0.16, 0.22, drawY, sr, sg, sb, 1.0);
        }
        const er = isSpider ? 0.92 : 0.12;
        const eg = 0.12;
        const eb = 0.14;
        this._drawColorBox(vp, bp, hx + cosY * (hSize * 0.44) + eyeSideX, headY + hSize * 0.55, hz + sinY * (hSize * 0.44) + eyeSideZ, 0.08, 0.07, 0.07, drawY, er, eg, eb, 1.0);
        this._drawColorBox(vp, bp, hx + cosY * (hSize * 0.44) - eyeSideX, headY + hSize * 0.55, hz + sinY * (hSize * 0.44) - eyeSideZ, 0.08, 0.07, 0.07, drawY, er, eg, eb, 1.0);
        if (isWolf) {
          this._drawColorBox(vp, bp, hx + eyeSideX * 1.1, headY + hSize, hz + eyeSideZ * 1.1, 0.10, 0.12, 0.10, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
          this._drawColorBox(vp, bp, hx - eyeSideX * 1.1, headY + hSize, hz - eyeSideZ * 1.1, 0.10, 0.12, 0.10, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
        }

        // 4 Legs
        const lxOff = -sinY * (bodyW * 0.34);
        const lzOff = cosY * (bodyW * 0.34);
        const fxOff = cosY * (bodyLen * 0.32);
        const fzOff = sinY * (bodyLen * 0.32);
        const legColR = isSheep ? 0.82 : r * 0.74;
        const legColG = isSheep ? 0.70 : g * 0.74;
        const legColB = isSheep ? 0.56 : b * 0.74;
        this._drawColorBox(vp, bp, ent.x + fxOff + lxOff, ent.y, ent.z + fzOff + lzOff, 0.14, legH + legSwing * 0.4, 0.14, drawY, legColR, legColG, legColB, 1.0);
        this._drawColorBox(vp, bp, ent.x + fxOff - lxOff, ent.y, ent.z + fzOff - lzOff, 0.14, legH - legSwing * 0.4, 0.14, drawY, legColR, legColG, legColB, 1.0);
        this._drawColorBox(vp, bp, ent.x - fxOff + lxOff, ent.y, ent.z - fzOff + lzOff, 0.14, legH - legSwing * 0.4, 0.14, drawY, legColR, legColG, legColB, 1.0);
        this._drawColorBox(vp, bp, ent.x - fxOff - lxOff, ent.y, ent.z - fzOff - lzOff, 0.14, legH + legSwing * 0.4, 0.14, drawY, legColR, legColG, legColB, 1.0);
      } else {
        // Humanoid (Remote Player, Zombie, Skeleton, Creeper)
        const isCreeper = ent.type === 'creeper';
        const isSkeleton = ent.type === 'skeleton';
        const isZombie = ent.type === 'zombie';
        const drawY = -yaw;
        const lxOff = -sinY * 0.14;
        const lzOff = cosY * 0.14;
        const limbW = isSkeleton ? 0.14 : 0.24;

        // Legs (Creeper has 4 compact feet)
        if (isCreeper) {
          this._drawColorBox(vp, bp, ent.x + cosY * 0.15 + lxOff, ent.y, ent.z + sinY * 0.15 + lzOff, 0.20, 0.44 + legSwing * 0.5, 0.20, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
          this._drawColorBox(vp, bp, ent.x + cosY * 0.15 - lxOff, ent.y, ent.z + sinY * 0.15 - lzOff, 0.20, 0.44 - legSwing * 0.5, 0.20, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
          this._drawColorBox(vp, bp, ent.x - cosY * 0.15 + lxOff, ent.y, ent.z - sinY * 0.15 + lzOff, 0.20, 0.44 - legSwing * 0.5, 0.20, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
          this._drawColorBox(vp, bp, ent.x - cosY * 0.15 - lxOff, ent.y, ent.z - sinY * 0.15 - lzOff, 0.20, 0.44 + legSwing * 0.5, 0.20, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
          // Torso
          this._drawColorBox(vp, bp, ent.x, ent.y + 0.44, ent.z, 0.28, 0.80, 0.46, drawY, r, g, b, 1.0);
          // Head
          this._drawColorBox(vp, bp, ent.x, ent.y + 1.24, ent.z, 0.44, 0.44, 0.44, drawY, r, g, b, 1.0);
          // Creeper face
          this._drawColorBox(vp, bp, ent.x + cosY * 0.21 + lxOff * 0.8, ent.y + 1.46, ent.z + sinY * 0.21 + lzOff * 0.8, 0.06, 0.10, 0.10, drawY, 0.08, 0.08, 0.08, 1.0);
          this._drawColorBox(vp, bp, ent.x + cosY * 0.21 - lxOff * 0.8, ent.y + 1.46, ent.z + sinY * 0.21 - lzOff * 0.8, 0.06, 0.10, 0.10, drawY, 0.08, 0.08, 0.08, 1.0);
          this._drawColorBox(vp, bp, ent.x + cosY * 0.21, ent.y + 1.29, ent.z + sinY * 0.21, 0.06, 0.12, 0.16, drawY, 0.08, 0.08, 0.08, 1.0);
        } else {
          // Legs
          this._drawColorBox(vp, bp, ent.x + lxOff, ent.y, ent.z + lzOff, limbW, 0.68 + legSwing, limbW, drawY, r * 0.65, g * 0.65, b * 0.78, 1.0);
          this._drawColorBox(vp, bp, ent.x - lxOff, ent.y, ent.z - lzOff, limbW, 0.68 - legSwing, limbW, drawY, r * 0.65, g * 0.65, b * 0.78, 1.0);
          // Torso
          this._drawColorBox(vp, bp, ent.x, ent.y + 0.68, ent.z, isSkeleton ? 0.22 : 0.28, 0.66, 0.50, drawY, r, g, b, 1.0);
          // Arms
          const armXOff = -sinY * 0.36;
          const armZOff = cosY * 0.36;
          const armFwd = (isZombie || isSkeleton) ? 0.22 : 0;
          const ar = isZombie && ent.hurtTimer <= 0 ? 0.32 : r * 0.9;
          const ag = isZombie && ent.hurtTimer <= 0 ? 0.66 : g * 0.9;
          const ab = isZombie && ent.hurtTimer <= 0 ? 0.34 : b * 0.9;
          this._drawColorBox(vp, bp, ent.x + armXOff + cosY * armFwd, ent.y + (armFwd ? 1.05 : 0.72), ent.z + armZOff + sinY * armFwd, armFwd ? 0.56 : limbW, armFwd ? limbW : 0.60, limbW, drawY, ar, ag, ab, 1.0);
          this._drawColorBox(vp, bp, ent.x - armXOff + cosY * armFwd, ent.y + (armFwd ? 1.05 : 0.72), ent.z - armZOff + sinY * armFwd, armFwd ? 0.56 : limbW, armFwd ? limbW : 0.60, limbW, drawY, ar, ag, ab, 1.0);
          // Head & eyes
          const hr = ent.hurtTimer > 0 ? 0.98 : (isZombie ? 0.32 : (isSkeleton ? 0.88 : 0.88));
          const hg = ent.hurtTimer > 0 ? 0.28 : (isZombie ? 0.68 : (isSkeleton ? 0.88 : 0.72));
          const hb = ent.hurtTimer > 0 ? 0.28 : (isZombie ? 0.34 : (isSkeleton ? 0.84 : 0.56));
          this._drawColorBox(vp, bp, ent.x, ent.y + 1.34, ent.z, 0.44, 0.44, 0.44, drawY, hr, hg, hb, 1.0);
          this._drawColorBox(vp, bp, ent.x + cosY * 0.21 + lxOff * 0.75, ent.y + 1.54, ent.z + sinY * 0.21 + lzOff * 0.75, 0.05, 0.08, 0.08, drawY, 0.1, 0.1, 0.12, 1.0);
          this._drawColorBox(vp, bp, ent.x + cosY * 0.21 - lxOff * 0.75, ent.y + 1.54, ent.z + sinY * 0.21 - lzOff * 0.75, 0.05, 0.08, 0.08, drawY, 0.1, 0.1, 0.12, 1.0);
        }
      }
    }

    render(world, player, renderDist, hit, remotePlayers, mineState, mobsList, dropsList, particlesList, projectilesList) {
      const gl = this.gl;
      const w = this.canvas.width;
      const h = this.canvas.height;
      gl.viewport(0, 0, w, h);

      const sky = this.computeSkyColor(world.dayTime, world.dimension);
      gl.clearColor(sky.rgb[0], sky.rgb[1], sky.rgb[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);

      const dir = player.getLookDir();
      const eyeY = player.y + player.eyeHeight + (Math.sin(player.walkBobPhase || 0) * (player.moveSpeedNow > 0.2 ? 0.035 : 0));
      const farPlane = Math.max(96, renderDist * 16 + 32);
      fillPerspectiveMat4(this._projMat, (this.fov * Math.PI) / 180, w / Math.max(1, h), 0.08, farPlane);
      fillLookAtMat4(this._viewMat, player.x, eyeY, player.z, player.x + dir.x, eyeY + dir.y, player.z + dir.z);
      const vp = mulMat4(this._projMat, this._viewMat, this._vpMat);
      this._extractFrustum(vp);

      // Sun & Moon sky quads (Overworld only)
      const bp = this.boxLoc;
      if (world.dimension !== 'nether') {
        gl.useProgram(bp.prog);
        gl.enableVertexAttribArray(bp.aPos);
        if (bp.aShade >= 0) gl.enableVertexAttribArray(bp.aShade);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.playerVbo);
        gl.vertexAttribPointer(bp.aPos, 3, gl.FLOAT, false, 16, 0);
        if (bp.aShade >= 0) gl.vertexAttribPointer(bp.aShade, 1, gl.FLOAT, false, 16, 12);
        gl.depthMask(false);
        const orbit = (((world.dayTime % 24000) + 24000) % 24000) / 24000 * 6.28318;
        const skyDist = Math.max(60, farPlane * 0.72);
        const sunX = player.x + Math.cos(orbit) * skyDist;
        const sunY = eyeY + Math.sin(orbit) * skyDist;
        this._drawColorBox(vp, bp, sunX, sunY, player.z, 7.5, 7.5, 7.5, 0, 1.0, 0.94, 0.65, 1.0);
        const moonX = player.x - Math.cos(orbit) * skyDist;
        const moonY = eyeY - Math.sin(orbit) * skyDist;
        this._drawColorBox(vp, bp, moonX, moonY, player.z, 5.5, 5.5, 5.5, 0, 0.85, 0.90, 1.0, 1.0);
        gl.depthMask(true);
        gl.disableVertexAttribArray(bp.aPos);
        if (bp.aShade >= 0) gl.disableVertexAttribArray(bp.aShade);
      }

      const maxDist = renderDist * 16;
      const fogStart = Math.max(20, maxDist * 0.6);
      const fogEnd = Math.max(36, maxDist * 0.96);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);

      const camCx = Math.floor(player.x / 16);
      const camCz = Math.floor(player.z / 16);

      // Build visible list once via renderDist + frustum culling
      const visible = [];
      let totalInRadius = 0;
      for (const gc of this.gpuChunks.values()) {
        if (Math.abs(gc.cx - camCx) > renderDist || Math.abs(gc.cz - camCz) > renderDist) continue;
        totalInRadius++;
        const x0 = gc.cx * 16;
        const z0 = gc.cz * 16;
        if (this._aabbInFrustum(x0, 0, z0, x0 + 16, gc.maxY || 96, z0 + 16)) {
          visible.push(gc);
        }
      }
      this.lastDrawnChunks = visible.length;
      this.lastTotalChunks = totalInRadius;

      // Pass 1: Solid opaque greedy-merged blocks (44-byte stride)
      const sLoc = this.solidLoc;
      const solidStride = 44;
      this._bindChunkProgram(sLoc, vp, player.x, eyeY, player.z, sky, fogStart, fogEnd);
      gl.disable(gl.BLEND);
      for (let i = 0; i < visible.length; i++) {
        const gc = visible[i];
        if (gc.opaqueCount === 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, gc.opaqueBuf);
        gl.vertexAttribPointer(sLoc.aPos, 3, gl.FLOAT, false, solidStride, 0);
        gl.vertexAttribPointer(sLoc.aUv, 2, gl.FLOAT, false, solidStride, 12);
        gl.vertexAttribPointer(sLoc.aTileOrigin, 2, gl.FLOAT, false, solidStride, 20);
        gl.vertexAttribPointer(sLoc.aCol, 4, gl.FLOAT, false, solidStride, 28);
        gl.drawArrays(gl.TRIANGLES, 0, gc.opaqueCount);
      }
      gl.disableVertexAttribArray(sLoc.aPos);
      gl.disableVertexAttribArray(sLoc.aUv);
      if (sLoc.aTileOrigin >= 0) gl.disableVertexAttribArray(sLoc.aTileOrigin);
      gl.disableVertexAttribArray(sLoc.aCol);

      // Pass 2 & 3: Cutout plants/leaves + Translucent water/glass/ice/lava/portal (36-byte stride)
      const cLoc = this.cutoutLoc;
      const stride = 36;
      this._bindChunkProgram(cLoc, vp, player.x, eyeY, player.z, sky, fogStart, fogEnd);

      gl.disable(gl.CULL_FACE);
      for (let i = 0; i < visible.length; i++) {
        const gc = visible[i];
        if (gc.cutoutCount === 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, gc.cutoutBuf);
        gl.vertexAttribPointer(cLoc.aPos, 3, gl.FLOAT, false, stride, 0);
        gl.vertexAttribPointer(cLoc.aUv, 2, gl.FLOAT, false, stride, 12);
        gl.vertexAttribPointer(cLoc.aCol, 4, gl.FLOAT, false, stride, 20);
        gl.drawArrays(gl.TRIANGLES, 0, gc.cutoutCount);
      }
      gl.enable(gl.CULL_FACE);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (let i = 0; i < visible.length; i++) {
        const gc = visible[i];
        if (gc.transCount === 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, gc.transBuf);
        gl.vertexAttribPointer(cLoc.aPos, 3, gl.FLOAT, false, stride, 0);
        gl.vertexAttribPointer(cLoc.aUv, 2, gl.FLOAT, false, stride, 12);
        gl.vertexAttribPointer(cLoc.aCol, 4, gl.FLOAT, false, stride, 20);
        gl.drawArrays(gl.TRIANGLES, 0, gc.transCount);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disableVertexAttribArray(cLoc.aPos);
      gl.disableVertexAttribArray(cLoc.aUv);
      gl.disableVertexAttribArray(cLoc.aCol);

      // 3D Spinning Textured Block Drops
      if (dropsList && dropsList.length > 0) {
        const il = this.itemLoc;
        gl.useProgram(il.prog);
        gl.enableVertexAttribArray(il.aPos);
        gl.enableVertexAttribArray(il.aUv);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.itemCubeVbo);
        gl.vertexAttribPointer(il.aPos, 3, gl.FLOAT, false, 20, 0);
        gl.vertexAttribPointer(il.aUv, 2, gl.FLOAT, false, 20, 12);
        gl.uniform1i(il.uAtlas, 0);
        gl.uniform1f(il.uShade, sky.skyMult);
        const uvs = this.atlas.uvs;
        const model = this._modelMat;
        for (let i = 0; i < dropsList.length; i++) {
          const d = dropsList[i];
          const b = d.itemId < 100 ? BLOCKS[d.itemId] : null;
          if (!b) continue;
          const uv = uvs[b.side || b.top] || uvs.stone;
          const ang = (d.age || 0) * 2.4;
          const bob = Math.sin((d.age || 0) * 3.5) * 0.07;
          const c = Math.cos(ang) * 0.28;
          const s = Math.sin(ang) * 0.28;
          model[0] = c;   model[1] = 0;    model[2] = -s;  model[3] = 0;
          model[4] = 0;   model[5] = 0.28; model[6] = 0;   model[7] = 0;
          model[8] = s;   model[9] = 0;    model[10] = c;  model[11] = 0;
          model[12] = d.x; model[13] = d.y + 0.22 + bob; model[14] = d.z; model[15] = 1;
          const mvp = mulMat4(vp, model, this._mvpMat);
          gl.uniformMatrix4fv(il.uMvp, false, mvp);
          gl.uniform4f(il.uUvRect, uv[0], uv[1], uv[2], uv[3]);
          gl.drawArrays(gl.TRIANGLES, 0, 36);
        }
        gl.disableVertexAttribArray(il.aPos);
        gl.disableVertexAttribArray(il.aUv);
      }

      // Articulated Remote Players, Local Mobs, Non-Block Drops, Particles & Selection Box
      gl.useProgram(bp.prog);
      gl.enableVertexAttribArray(bp.aPos);
      if (bp.aShade >= 0) gl.enableVertexAttribArray(bp.aShade);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.playerVbo);
      gl.vertexAttribPointer(bp.aPos, 3, gl.FLOAT, false, 16, 0);
      if (bp.aShade >= 0) gl.vertexAttribPointer(bp.aShade, 1, gl.FLOAT, false, 16, 12);
      gl.disable(gl.CULL_FACE);

      if (remotePlayers && remotePlayers.size > 0) {
        for (const rp of remotePlayers.values()) {
          if (rp.kind === 'item') {
            this._drawColorBox(vp, bp, rp.x, rp.y + 0.12, rp.z, 0.26, 0.26, 0.26, rp.age || 0, 0.96, 0.80, 0.24, 1.0);
          } else {
            this._drawArticulatedEntity(vp, bp, rp);
          }
        }
      }

      if (mobsList && mobsList.length > 0) {
        for (let i = 0; i < mobsList.length; i++) {
          this._drawArticulatedEntity(vp, bp, mobsList[i]);
        }
      }

      if (dropsList && dropsList.length > 0) {
        for (let i = 0; i < dropsList.length; i++) {
          const d = dropsList[i];
          if (d.itemId < 100) continue;
          const ang = (d.age || 0) * 2.4;
          const bob = Math.sin((d.age || 0) * 3.5) * 0.07;
          const col = d.itemId === 104 ? [0.35, 0.95, 0.92]
            : (d.itemId === 102 ? [0.22, 0.24, 0.28]
            : (d.itemId === 121 || d.itemId === 124 ? [0.88, 0.24, 0.24]
            : (d.itemId === 122 || d.itemId === 123 ? [0.95, 0.62, 0.70]
            : [0.85, 0.86, 0.90])));
          this._drawColorBox(vp, bp, d.x, d.y + 0.1 + bob, d.z, 0.24, 0.24, 0.10, ang, col[0], col[1], col[2], 1.0);
        }
      }

      if (particlesList && particlesList.length > 0) {
        for (let i = 0; i < particlesList.length; i++) {
          const pt = particlesList[i];
          this._drawColorBox(vp, bp, pt.x, pt.y, pt.z, 0.12, 0.12, 0.12, 0, pt.r, pt.g, pt.b, 1.0);
        }
      }

      if (projectilesList && projectilesList.length > 0) {
        for (let i = 0; i < projectilesList.length; i++) {
          const pr = projectilesList[i];
          const yaw = Math.atan2(pr.vz || 0, pr.vx || 1);
          this._drawColorBox(vp, bp, pr.x, pr.y, pr.z, 0.45, 0.08, 0.08, yaw, 0.92, 0.88, 0.78, 1.0);
        }
      }

      gl.enable(gl.CULL_FACE);

      if (hit && hit.hit) {
        if (bp.aShade >= 0) {
          gl.disableVertexAttribArray(bp.aShade);
          gl.vertexAttrib1f(bp.aShade, 1.0);
        }
        const x0 = hit.x - 0.004, y0 = hit.y - 0.004, z0 = hit.z - 0.004;
        const x1 = hit.x + 1.004, y1 = hit.y + 1.004, z1 = hit.z + 1.004;
        const l = this._selVerts;
        l[0]=x0;l[1]=y0;l[2]=z0;   l[3]=x1;l[4]=y0;l[5]=z0;
        l[6]=x1;l[7]=y0;l[8]=z0;   l[9]=x1;l[10]=y0;l[11]=z1;
        l[12]=x1;l[13]=y0;l[14]=z1; l[15]=x0;l[16]=y0;l[17]=z1;
        l[18]=x0;l[19]=y0;l[20]=z1; l[21]=x0;l[22]=y0;l[23]=z0;
        l[24]=x0;l[25]=y1;l[26]=z0; l[27]=x1;l[28]=y1;l[29]=z0;
        l[30]=x1;l[31]=y1;l[32]=z0; l[33]=x1;l[34]=y1;l[35]=z1;
        l[36]=x1;l[37]=y1;l[38]=z1; l[39]=x0;l[40]=y1;l[41]=z1;
        l[42]=x0;l[43]=y1;l[44]=z1; l[45]=x0;l[46]=y1;l[47]=z0;
        l[48]=x0;l[49]=y0;l[50]=z0; l[51]=x0;l[52]=y1;l[53]=z0;
        l[54]=x1;l[55]=y0;l[56]=z0; l[57]=x1;l[58]=y1;l[59]=z0;
        l[60]=x1;l[61]=y0;l[62]=z1; l[63]=x1;l[64]=y1;l[65]=z1;
        l[66]=x0;l[67]=y0;l[68]=z1; l[69]=x0;l[70]=y1;l[71]=z1;

        gl.bindBuffer(gl.ARRAY_BUFFER, this.selVbo);
        gl.bufferData(gl.ARRAY_BUFFER, l, gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(bp.aPos, 3, gl.FLOAT, false, 12, 0);
        gl.uniformMatrix4fv(bp.uMvp, false, vp);
        gl.uniform4f(bp.uColor, 0.1, 0.1, 0.1, 1.0);
        gl.drawArrays(gl.LINES, 0, 24);
      }

      if (mineState && mineState.progress > 0) {
        const stage = Math.max(0, Math.min(7, Math.floor(mineState.progress * 8)));
        const il = this.itemLoc;
        const model = this._modelMat;
        model.fill(0);
        model[0] = 1.008; model[5] = 1.008; model[10] = 1.008; model[15] = 1;
        model[12] = mineState.x + 0.5;
        model[13] = mineState.y + 0.5;
        model[14] = mineState.z + 0.5;
        const mvp = mulMat4(vp, model, this._mvpMat);
        gl.disableVertexAttribArray(bp.aPos);
        if (bp.aShade >= 0) gl.disableVertexAttribArray(bp.aShade);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.bindTexture(gl.TEXTURE_2D, this.crackTex);
        gl.useProgram(il.prog);
        gl.enableVertexAttribArray(il.aPos);
        gl.enableVertexAttribArray(il.aUv);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.itemCubeVbo);
        gl.vertexAttribPointer(il.aPos, 3, gl.FLOAT, false, 20, 0);
        gl.vertexAttribPointer(il.aUv, 2, gl.FLOAT, false, 20, 12);
        gl.uniform1i(il.uAtlas, 0);
        gl.uniform1f(il.uShade, 1.0);
        gl.uniformMatrix4fv(il.uMvp, false, mvp);
        gl.uniform4f(il.uUvRect, stage / 8, 0, (stage + 1) / 8, 1);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
        gl.disableVertexAttribArray(il.aPos);
        gl.disableVertexAttribArray(il.aUv);
        gl.bindTexture(gl.TEXTURE_2D, this.tex);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      } else {
        gl.disableVertexAttribArray(bp.aPos);
        if (bp.aShade >= 0) gl.disableVertexAttribArray(bp.aShade);
      }
    }
  }

  global.NarraEngine = { VoxelRenderer };
})(typeof window !== 'undefined' ? window : globalThis);
