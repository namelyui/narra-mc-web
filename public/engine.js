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
    'lamp_off', 'lamp_on', 'netherrack', 'portal', 'soul_sand', 'quartz_ore',
    'ladder', 'tnt_top', 'tnt_side', 'enchant_top', 'enchant_side', 'anvil',
    'bookshelf', 'wool_yellow', 'wool_black', 'mossy_cobble',
    'trapdoor', 'carrot_crop', 'potato_crop', 'sugar_cane', 'pumpkin_top', 'pumpkin_side', 'pumpkin_front',
    'sapling_birch', 'sapling_spruce', 'rail', 'redstone_torch', 'piston_front', 'piston_side',
    'jungle_log_side', 'jungle_log_top',
    'jungle_leaves', 'brewing', 'nether_wart', 'nether_brick', 'end_stone', 'end_frame',
    'end_portal', 'end_crystal', 'dragon_egg', 'deepslate', 'gold_ore',
    'ancient_debris_top', 'ancient_debris_side', 'smithing_top', 'smithing_side',
    'shulker_box', 'beacon', 'purpur', 'end_rod', 'lantern', 'campfire_top', 'campfire_side',
    'iron_bars', 'ender_chest_front', 'ender_chest_side', 'stonecutter_top', 'stonecutter_side',
    'jukebox_top', 'jukebox_side', 'repeater_off', 'repeater_on', 'hopper_top', 'hopper_side',
    'dispenser_front', 'powered_rail', 'fire', 'cherry_log_top', 'cherry_log_side',
    'cherry_leaves', 'terracotta', 'red_sand', 'wither_skull', 'cherry_sapling'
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

  const SKIN_PRESETS = {
    classic: { name: 'Classic Explorer', skin: [0.91, 0.74, 0.60], hair: [0.27, 0.18, 0.12], shirt: [0.16, 0.68, 0.74], pants: [0.24, 0.28, 0.64], accent: [0.14, 0.52, 0.58] },
    knight:  { name: 'Iron Knight',      skin: [0.89, 0.72, 0.58], hair: [0.22, 0.24, 0.28], shirt: [0.64, 0.68, 0.74], pants: [0.36, 0.39, 0.45], accent: [0.85, 0.22, 0.22] },
    ranger:  { name: 'Forest Ranger',    skin: [0.84, 0.64, 0.48], hair: [0.36, 0.21, 0.10], shirt: [0.22, 0.50, 0.26], pants: [0.34, 0.26, 0.18], accent: [0.76, 0.62, 0.28] },
    cyber:   { name: 'Neon Cyber',       skin: [0.86, 0.72, 0.64], hair: [0.10, 0.14, 0.22], shirt: [0.15, 0.22, 0.34], pants: [0.12, 0.15, 0.22], accent: [0.18, 0.88, 0.82] },
    mage:    { name: 'Arcane Mage',      skin: [0.92, 0.78, 0.68], hair: [0.78, 0.80, 0.86], shirt: [0.42, 0.20, 0.66], pants: [0.24, 0.14, 0.42], accent: [0.92, 0.76, 0.24] },
    nomad:   { name: 'Desert Nomad',     skin: [0.76, 0.55, 0.39], hair: [0.16, 0.12, 0.10], shirt: [0.82, 0.68, 0.44], pants: [0.56, 0.42, 0.26], accent: [0.78, 0.30, 0.20] }
  };

  function createCrackCanvas() {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 16;
    const ctx = c.getContext('2d');
    for (let s = 0; s < 10; s++) {
      const ox = s * 16;
      ctx.fillStyle = `rgba(0,0,0,${Math.min(0.96, 0.55 + s * 0.045)})`;
      const arms = Math.min(10, s + 2);
      for (let k = 0; k < arms; k++) {
        let cx = 8 + ((k * 5) % 9) - 4;
        let cy = 8 + ((k * 7) % 9) - 4;
        for (let step = 0; step < s + 2; step++) {
          ctx.fillRect(ox + (cx & 15), cy & 15, 1, 1);
          if (s >= 6 && step % 2 === 1) ctx.fillRect(ox + ((cx + 1) & 15), cy & 15, 1, 1);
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
          } else if (name === 'ladder') {
            a = 0;
            const rail = x === 3 || x === 4 || x === 11 || x === 12;
            const rung = (y === 3 || y === 4 || y === 8 || y === 9 || y === 13 || y === 14) && x >= 3 && x <= 12;
            if (rail || rung) { r = 158 + (n >> 1); g = 114 + (n >> 1); b = 62 + (n >> 1); a = 255; }
          } else if (name === 'tnt_top') {
            const rim = x <= 1 || y <= 1 || x >= 14 || y >= 14;
            r = (rim ? 186 : 210) + (n >> 1); g = 46 + (n >> 1); b = 46 + (n >> 1);
          } else if (name === 'tnt_side') {
            if (y >= 5 && y <= 10) {
              const txt = (y >= 7 && y <= 9 && (x % 4 !== 0));
              r = txt ? 24 : 238; g = txt ? 24 : 238; b = txt ? 24 : 242;
            } else {
              const stripe = x % 2 === 0 ? 12 : -10;
              r = 198 + stripe + (n >> 1); g = 46 + (n >> 1); b = 46 + (n >> 1);
            }
          } else if (name === 'enchant_top') {
            const cloth = x >= 2 && x <= 13 && y >= 2 && y <= 13;
            r = cloth ? (x >= 5 && x <= 10 && y >= 5 && y <= 10 ? 72 : 178) : 34;
            g = cloth ? (x >= 5 && x <= 10 && y >= 5 && y <= 10 ? 210 : 38) : 24;
            b = cloth ? (x >= 5 && x <= 10 && y >= 5 && y <= 10 ? 218 : 54) : 58;
          } else if (name === 'enchant_side') {
            r = y < 5 ? 172 : 34 + (n >> 1); g = y < 5 ? 38 : 24 + (n >> 1); b = y < 5 ? 54 : 58 + (n >> 1);
          } else if (name === 'anvil') {
            const v = 72 + (n >> 1);
            r = v; g = v + 4; b = v + 10;
          } else if (name === 'bookshelf') {
            if (y <= 1 || y >= 14 || y === 7 || y === 8) {
              r = 175 + (n >> 1); g = 132 + (n >> 1); b = 82 + (n >> 1);
            } else {
              const colIdx = Math.floor(x / 3) % 4;
              r = colIdx === 0 ? 185 : (colIdx === 1 ? 52 : (colIdx === 2 ? 56 : 196));
              g = colIdx === 0 ? 54  : (colIdx === 1 ? 105 : (colIdx === 2 ? 148 : 158));
              b = colIdx === 0 ? 54  : (colIdx === 1 ? 188 : (colIdx === 2 ? 68 : 66));
            }
          } else if (name === 'wool_yellow') {
            r = 228 + (n >> 1); g = 186 + (n >> 1); b = 48 + (n >> 1);
          } else if (name === 'wool_black') {
            r = 34 + (n >> 1); g = 36 + (n >> 1); b = 42 + (n >> 1);
          } else if (name === 'mossy_cobble') {
            const moss = hash(x, y, 607) < 92;
            r = (moss ? 78 : 122) + n; g = (moss ? 124 : 122) + n; b = (moss ? 72 : 126) + n;
          } else if (name === 'trapdoor') {
            const hole = (x >= 3 && x <= 6 && y >= 3 && y <= 6) || (x >= 9 && x <= 12 && y >= 3 && y <= 6) ||
                         (x >= 3 && x <= 6 && y >= 9 && y <= 12) || (x >= 9 && x <= 12 && y >= 9 && y <= 12);
            if (hole) a = 0;
            else { r = 158 + (n >> 1); g = 114 + (n >> 1); b = 62 + (n >> 1); }
          } else if (name === 'carrot_crop') {
            a = 0;
            if (y <= 10 && (x === 4 || x === 8 || x === 12 || (y > 6 && x % 3 === 1))) { r = 64; g = 158; b = 46; a = 255; }
            else if (y > 10 && (x === 4 || x === 8 || x === 12)) { r = 242; g = 115; b = 22; a = 255; }
          } else if (name === 'potato_crop') {
            a = 0;
            if (y <= 11 && (x === 4 || x === 8 || x === 11)) { r = 74; g = 164; b = 52; a = 255; }
            else if (y > 11 && (x % 4 === 0 || x % 4 === 1)) { r = 204; g = 168; b = 82; a = 255; }
          } else if (name === 'sugar_cane') {
            a = 0;
            if (x === 3 || x === 4 || x === 8 || x === 9 || x === 12 || x === 13) {
              const knot = y % 5 === 0;
              r = knot ? 115 : 138; g = knot ? 186 : 216; b = knot ? 54 : 68; a = 255;
            }
          } else if (name === 'pumpkin_top' || name === 'pumpkin_side' || name === 'pumpkin_front') {
            const rib = x % 4 === 0 ? -18 : 6;
            r = 224 + rib + (n >> 1); g = 118 + rib + (n >> 1); b = 28 + (n >> 1);
            if (name === 'pumpkin_top' && x >= 7 && x <= 8 && y >= 7 && y <= 8) { r = 82; g = 104; b = 42; }
            if (name === 'pumpkin_front') {
              const eye = (y >= 5 && y <= 7) && ((x >= 3 && x <= 5) || (x >= 10 && x <= 12));
              const mouth = (y >= 10 && y <= 12) && x >= 4 && x <= 11 && (x % 2 === 0 || y === 11);
              if (eye || mouth) { r = 34; g = 22; b = 12; }
            }
          } else if (name === 'sapling_birch' || name === 'sapling_spruce') {
            a = 0;
            if (x >= 7 && x <= 8 && y >= 9) { r = name === 'sapling_birch' ? 225 : 72; g = name === 'sapling_birch' ? 222 : 48; b = name === 'sapling_birch' ? 214 : 28; a = 255; }
            else if (Math.abs(x - 7.5) <= 4.5 && y >= 2 && y <= 10 && hash(x, y, 71) < 165) {
              r = name === 'sapling_birch' ? 115 : 44; g = name === 'sapling_birch' ? 178 : 96; b = name === 'sapling_birch' ? 62 : 44; a = 255;
            }
          } else if (name === 'rail') {
            a = 0;
            const steel = (x === 3 || x === 12);
            const tie = (y % 4 === 1) && x >= 2 && x <= 13;
            if (steel) { r = 186; g = 194; b = 204; a = 255; }
            else if (tie) { r = 136; g = 94; b = 52; a = 255; }
          } else if (name === 'redstone_torch') {
            a = 0;
            if (x >= 7 && x <= 8 && y >= 6 && y <= 15) { r = 110; g = 75; b = 44; a = 255; }
            else if (x >= 6 && x <= 9 && y >= 3 && y <= 6) { r = 248; g = 48; b = 42; a = 255; }
          } else if (name === 'piston_front') {
            const inner = x >= 2 && x <= 13 && y >= 2 && y <= 13;
            r = inner ? 182 : 138; g = inner ? 138 : 140; b = inner ? 84 : 144;
          } else if (name === 'piston_side') {
            if (y <= 4) { r = 182 + (n >> 1); g = 138 + (n >> 1); b = 84 + (n >> 1); }
            else { const v = (y === 5 ? 85 : 134) + n; r = v; g = v + 2; b = v + 5; }
          } else if (name === 'jungle_log_side') {
            const groove = y % 4 === 0 ? -14 : 6;
            r = 92 + groove + (n >> 1); g = 76 + groove + (n >> 1); b = 44 + (n >> 1);
          } else if (name === 'jungle_log_top') {
            const dist = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
            r = dist > 6 ? 88 : 162 + n; g = dist > 6 ? 72 : 124 + n; b = dist > 6 ? 42 : 76 + n;
          } else if (name === 'jungle_leaves') {
            if (hash(x, y, 811) < 55) a = 0;
            else { r = 46 + n; g = 148 + n; b = 34 + (n >> 1); }
          } else if (name === 'brewing') {
            a = 0;
            if (y >= 13 && x >= 3 && x <= 12) { r = 115; g = 118; b = 124; a = 255; }
            else if (x >= 7 && x <= 8 && y >= 2 && y <= 13) { r = 235; g = 178; b = 36; a = 255; }
            else if (y >= 8 && y <= 11 && (x === 4 || x === 5 || x === 10 || x === 11)) { r = 245; g = 120; b = 32; a = 255; }
          } else if (name === 'nether_wart') {
            a = 0;
            if (y >= 6 && (x === 4 || x === 5 || x === 8 || x === 11)) { r = 158; g = 24; b = 32; a = 255; }
          } else if (name === 'nether_brick') {
            const mortar = y % 4 === 0 || (x % 8 === 0 && (y >> 2) % 2 === 0) || (x % 8 === 4 && (y >> 2) % 2 === 1);
            r = (mortar ? 34 : 62) + (n >> 1); g = (mortar ? 16 : 28) + (n >> 2); b = (mortar ? 20 : 34) + (n >> 2);
          } else if (name === 'end_stone') {
            const pit = hash(x >> 1, y >> 1, 901) < 90 ? -16 : 8;
            r = 222 + pit + (n >> 1); g = 218 + pit + (n >> 1); b = 166 + (n >> 1);
          } else if (name === 'end_frame') {
            const mid = x >= 4 && x <= 11 && y >= 4 && y <= 11;
            r = mid ? 16 : 56 + (n >> 1); g = mid ? 185 : 112 + (n >> 1); b = mid ? 148 : 98 + (n >> 1);
          } else if (name === 'end_portal') {
            const star = hash(x, y, 950) < 30;
            r = star ? 130 : 12; g = star ? 225 : 14; b = star ? 255 : 28; a = 220;
          } else if (name === 'end_crystal') {
            a = 0;
            if (x >= 4 && x <= 11 && y >= 3 && y <= 12) {
              const core = x >= 6 && x <= 9 && y >= 5 && y <= 10;
              r = core ? 248 : 210; g = core ? 130 : 60; b = core ? 255 : 230; a = 230;
            }
          } else if (name === 'dragon_egg') {
            const dot = (x + y) % 5 === 0;
            r = dot ? 96 : 24; g = dot ? 38 : 20; b = dot ? 128 : 34;
          } else if (name === 'deepslate') {
            const band = y % 3 === 0 ? -12 : 6;
            const v = 72 + band + (n >> 1);
            r = v; g = v + 2; b = v + 8;
          } else if (name === 'gold_ore') {
            const gld = ((x >= 3 && x <= 5 && y >= 4 && y <= 6) || (x >= 9 && x <= 12 && y >= 8 && y <= 11));
            r = gld ? 245 : 134 + n; g = gld ? 204 : 136 + n; b = gld ? 54 : 139 + n;
          } else if (name === 'ancient_debris_top') {
            const ring = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) < 4.5;
            r = (ring ? 78 : 104) + n; g = (ring ? 54 : 74) + (n >> 1); b = (ring ? 50 : 68) + (n >> 1);
          } else if (name === 'ancient_debris_side') {
            const stripe = y >= 5 && y <= 10;
            r = (stripe ? 116 : 86) + n; g = (stripe ? 82 : 60) + (n >> 1); b = (stripe ? 74 : 56) + (n >> 1);
          } else if (name === 'smithing_top') {
            const edge = x < 2 || x > 13 || y < 2 || y > 13;
            r = (edge ? 62 : 44) + (n >> 1); g = (edge ? 66 : 48) + (n >> 1); b = (edge ? 76 : 56) + (n >> 1);
          } else if (name === 'smithing_side') {
            r = (y < 4 ? 54 : 122) + n; g = (y < 4 ? 58 : 78) + (n >> 1); b = (y < 4 ? 68 : 48) + (n >> 1);
          } else if (name === 'shulker_box') {
            const band = y >= 6 && y <= 9;
            r = (band ? 124 : 154) + (n >> 1); g = (band ? 66 : 92) + (n >> 1); b = (band ? 148 : 178) + (n >> 1);
          } else if (name === 'beacon') {
            const core = x >= 4 && x <= 11 && y >= 4 && y <= 11;
            r = core ? 115 : 196; g = core ? 245 : 238; b = core ? 240 : 250; a = core ? 255 : 190;
          } else if (name === 'purpur') {
            const seam = x % 8 === 0 || y % 8 === 0;
            r = (seam ? 132 : 176) + (n >> 1); g = (seam ? 94 : 128) + (n >> 1); b = (seam ? 146 : 182) + (n >> 1);
          } else if (name === 'end_rod') {
            a = 0;
            if (x >= 6 && x <= 9) { r = y > 12 ? 126 : 244; g = y > 12 ? 96 : 238; b = y > 12 ? 140 : 220; a = 255; }
          } else if (name === 'lantern') {
            a = 0;
            if (x >= 5 && x <= 10 && y >= 3 && y <= 14) {
              const flame = x >= 6 && x <= 9 && y >= 7 && y <= 12;
              r = flame ? 250 : 52; g = flame ? 196 : 58; b = flame ? 72 : 68; a = 255;
            }
          } else if (name === 'campfire_top' || name === 'campfire_side') {
            const flame = (y < 9 && x >= 4 && x <= 11 && ((x + y) % 2 === 0));
            const coal = y >= 11 && x >= 3 && x <= 12;
            r = flame ? 248 : (coal ? 190 : 102 + n); g = flame ? 138 : (coal ? 70 : 66 + (n >> 1)); b = flame ? 28 : (coal ? 22 : 36 + (n >> 1));
          } else if (name === 'iron_bars') {
            a = 0;
            if (x % 4 === 1 || y === 4 || y === 11) { r = 165 + (n >> 1); g = 174 + (n >> 1); b = 186 + (n >> 1); a = 255; }
          } else if (name === 'ender_chest_front' || name === 'ender_chest_side') {
            const clasp = name === 'ender_chest_front' && x >= 7 && x <= 8 && y >= 5 && y <= 8;
            r = clasp ? 190 : 18 + (n >> 2); g = clasp ? 235 : 44 + (n >> 2); b = clasp ? 220 : 52 + (n >> 2);
          } else if (name === 'stonecutter_top') {
            const saw = y === 7 && x >= 3 && x <= 12;
            r = saw ? 210 : 145 + n; g = saw ? 215 : 148 + n; b = saw ? 225 : 152 + n;
          } else if (name === 'stonecutter_side') {
            r = (y < 4 ? 124 : 142) + n; g = (y < 4 ? 88 : 144) + n; b = (y < 4 ? 54 : 148) + n;
          } else if (name === 'jukebox_top' || name === 'jukebox_side') {
            const slot = name === 'jukebox_top' && x >= 4 && x <= 11 && y >= 7 && y <= 8;
            r = slot ? 28 : 132 + n; g = slot ? 22 : 76 + (n >> 1); b = slot ? 22 : 52 + (n >> 1);
          } else if (name === 'repeater_off' || name === 'repeater_on') {
            const on = name === 'repeater_on';
            const line = x >= 6 && x <= 9 && y >= 2 && y <= 13;
            r = line ? (on ? 245 : 135) : 162 + n; g = line ? (on ? 52 : 24) : 164 + n; b = line ? (on ? 42 : 24) : 168 + n;
          } else if (name === 'hopper_top' || name === 'hopper_side') {
            const hole = name === 'hopper_top' && x >= 4 && x <= 11 && y >= 4 && y <= 11;
            r = (hole ? 36 : 84) + (n >> 1); g = (hole ? 38 : 88) + (n >> 1); b = (hole ? 42 : 94) + (n >> 1);
          } else if (name === 'dispenser_front') {
            const mouth = x >= 5 && x <= 10 && y >= 5 && y <= 10;
            r = mouth ? 24 : 128 + n; g = mouth ? 26 : 130 + n; b = mouth ? 30 : 134 + n;
          } else if (name === 'powered_rail') {
            a = 0;
            if (x === 3 || x === 12 || y % 4 === 1) {
              const gold = x === 3 || x === 12;
              r = gold ? 235 : (y === 9 ? 230 : 135); g = gold ? 185 : (y === 9 ? 40 : 88); b = gold ? 42 : (y === 9 ? 36 : 48); a = 255;
            }
          } else if (name === 'fire') {
            a = 0;
            const fl = hash(x, y, 777);
            if (y > 4 && x >= 2 && x <= 13 && (fl < 185 || y > 11)) {
              r = 252; g = y > 10 ? 220 : 128; b = y > 12 ? 90 : 24; a = 225;
            }
          } else if (name === 'cherry_log_top' || name === 'cherry_log_side') {
            const inner = name === 'cherry_log_top' && x >= 3 && x <= 12 && y >= 3 && y <= 12;
            r = inner ? 228 + (n >> 1) : 76 + (n >> 1); g = inner ? 156 + (n >> 1) : 44 + (n >> 1); b = inner ? 168 + (n >> 1) : 56 + (n >> 1);
          } else if (name === 'cherry_leaves') {
            a = hash(x, y, 219) < 42 ? 0 : 255;
            r = 244 + (n >> 1); g = 166 + (n >> 1); b = 204 + (n >> 1);
          } else if (name === 'terracotta') {
            const band = (y >> 2) % 3;
            r = band === 0 ? 186 + n : (band === 1 ? 158 + n : 208 + n);
            g = band === 0 ? 94 + (n >> 1) : (band === 1 ? 74 + (n >> 1) : 132 + (n >> 1));
            b = band === 0 ? 64 + (n >> 1) : (band === 1 ? 52 + (n >> 1) : 74 + (n >> 1));
          } else if (name === 'red_sand') {
            r = 204 + n; g = 114 + (n >> 1); b = 62 + (n >> 1);
          } else if (name === 'wither_skull') {
            const eye = (y >= 7 && y <= 9 && ((x >= 4 && x <= 6) || (x >= 9 && x <= 11)));
            r = eye ? 148 : 34 + (n >> 1); g = eye ? 164 : 34 + (n >> 1); b = eye ? 184 : 38 + (n >> 1);
          } else if (name === 'cherry_sapling') {
            a = 0;
            if (x >= 7 && x <= 8 && y >= 8) { r = 88; g = 52; b = 58; a = 255; }
            else if (x >= 4 && x <= 11 && y >= 2 && y <= 9 && hash(x, y, 323) > 55) { r = 248; g = 172; b = 212; a = 255; }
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
      const tierColors = { 1: '#b88b52', 2: '#9aa0a8', 3: '#e2e6ec', 4: '#4ee6e0', 5: '#52495a' };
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
      } else if (item.armorSlot === 'legs') {
        const col = tierColors[item.tier] || '#a87143';
        px(3, 3, col, 10, 4); px(3, 7, col, 4, 7); px(9, 7, col, 4, 7);
      } else if (item.armorSlot === 'feet') {
        const col = tierColors[item.tier] || '#a87143';
        px(2, 6, col, 5, 5); px(2, 10, col, 6, 3);
        px(9, 6, col, 5, 5); px(8, 10, col, 6, 3);
      } else if (id === 152) { // Shield
        px(3, 2, '#9e6b3b', 10, 11);
        px(2, 3, '#cbd5e1', 1, 9); px(13, 3, '#cbd5e1', 1, 9);
        px(3, 2, '#cbd5e1', 10, 1); px(4, 13, '#cbd5e1', 8, 1);
        px(6, 5, '#e2e8f0', 4, 5);
      } else if (id === 153 || id === 154 || id === 155) { // Bucket / Water / Lava
        px(3, 4, '#cbd5e1', 10, 9); px(4, 12, '#94a3b8', 8, 2);
        px(4, 3, '#64748b', 8, 2);
        if (id === 154) px(4, 4, '#3b82f6', 8, 3);
        else if (id === 155) px(4, 4, '#f97316', 8, 3);
        else px(4, 4, '#475569', 8, 3);
      } else if (id === 156) { // Oak Boat
        px(2, 7, '#9e6b3b', 12, 4); px(4, 11, '#7c4f28', 8, 2);
        px(3, 5, '#b8864f', 10, 2);
      } else if (id === 157 || id === 158) { // Raw / Cooked Chicken
        const ck = id === 158;
        px(4, 5, ck ? '#d97706' : '#f9a8d4', 8, 6);
        px(3, 7, ck ? '#b45309' : '#f472b6', 10, 4);
        px(10, 10, '#fef3c7', 3, 2);
      } else if (id === 159) { // Feather
        for (let k = 0; k < 9; k++) px(3 + k, 12 - k, '#f8fafc', 3, 2);
      } else if (id === 160) { // Raw Fish
        px(4, 5, '#60a5fa', 7, 6); px(11, 4, '#3b82f6', 3, 8);
        px(5, 7, '#1e293b', 2, 2);
      } else if (id === 161) { // Emerald
        px(5, 2, '#10b981', 6, 12); px(3, 4, '#34d399', 10, 8);
        px(5, 4, '#a7f3d0', 3, 3);
      } else if (id === 162) { // Fishing Rod
        for (let k = 0; k < 9; k++) px(3 + k, 12 - k, handleCol, 2, 2);
        px(11, 4, '#e2e8f0', 1, 7); px(10, 11, '#94a3b8', 2, 2);
      } else if (id === 163) { // Carrot
        px(6, 2, '#22c55e', 4, 3);
        for (let k = 0; k < 8; k++) px(7 - (k >> 2), 5 + k, '#f97316', Math.max(1, 4 - (k >> 1)), 2);
      } else if (id === 164 || id === 165) { // Potato / Baked Potato
        const bk = id === 165;
        px(4, 5, bk ? '#b45309' : '#d6b267', 8, 7); px(5, 4, bk ? '#d97706' : '#e7cb82', 6, 6);
        if (bk) px(6, 6, '#fde047', 4, 2);
      } else if (id === 166) { // Cooked Fish
        px(4, 5, '#d97706', 7, 6); px(11, 4, '#92400e', 3, 8); px(5, 7, '#fef3c7', 2, 2);
      } else if (id === 167) { // Sugar
        px(4, 6, '#f8fafc', 8, 6); px(5, 4, '#e2e8f0', 6, 3);
      } else if (id === 168) { // Pumpkin Pie
        px(3, 6, '#d97706', 10, 6); px(4, 5, '#ea580c', 8, 5); px(6, 6, '#f8fafc', 3, 2);
      } else if (id === 169) { // Saddle
        px(3, 5, '#92400e', 10, 5); px(4, 3, '#b45309', 8, 3); px(3, 10, '#64748b', 2, 3); px(11, 10, '#64748b', 2, 3);
      } else if (id === 170) { // Minecart
        px(2, 6, '#64748b', 12, 6); px(3, 5, '#94a3b8', 10, 2); px(4, 7, '#334155', 8, 3);
      } else if (id === 171) { // Leather
        px(4, 3, '#9a5b32', 8, 10); px(3, 5, '#b87143', 10, 6);
      } else if (id === 172) { // Gold Ingot
        px(3, 6, '#d97706', 10, 6); px(5, 4, '#facc15', 6, 4); px(4, 9, '#92400e', 8, 2);
      } else if (id === 173 || id === 174 || (id >= 180 && id <= 184)) { // Bottles & Potions
        const potCols = { 174: '#3b82f6', 180: '#38bdf8', 181: '#f472b6', 182: '#f97316', 183: '#312e81', 184: '#22c55e' };
        px(6, 2, '#92400e', 4, 2); px(5, 4, '#cbd5e1', 6, 2);
        px(4, 6, '#cbd5e1', 8, 8);
        if (potCols[id]) px(5, 7, potCols[id], 6, 6);
      } else if (id === 175) { // Nether Wart
        px(4, 6, '#991b1b', 8, 7); px(5, 4, '#dc2626', 6, 4);
      } else if (id === 176) { // Blaze Rod
        for (let k = 0; k < 10; k++) px(3 + k, 12 - k, '#f59e0b', 2, 2);
        px(10, 3, '#fde047', 3, 3);
      } else if (id === 177) { // Blaze Powder
        px(4, 6, '#f97316', 8, 6); px(6, 4, '#facc15', 4, 4);
      } else if (id === 178 || id === 179) { // Ender Pearl / Eye of Ender
        px(4, 4, '#0f766e', 8, 8); px(5, 5, '#14b8a6', 6, 6);
        if (id === 179) { px(6, 5, '#a3e635', 4, 6); px(7, 6, '#0f172a', 2, 4); }
        else px(6, 5, '#99f6e4', 2, 2);
      } else if (id === 185) { // Golden Apple
        px(7, 2, '#6e4726', 2, 3); px(4, 4, '#eab308', 8, 9); px(3, 6, '#facc15', 10, 6); px(5, 5, '#fef08a', 2, 2);
      } else if (id === 186) { // Ghast Tear
        px(6, 3, '#cbd5e1', 4, 9); px(5, 7, '#f8fafc', 6, 5);
      } else if (id === 187) { // Spider Eye
        px(4, 4, '#7f1d1d', 8, 8); px(5, 5, '#dc2626', 5, 5); px(8, 6, '#22c55e', 2, 2);
      } else if (id === 188) { // Magma Cream
        px(4, 4, '#ea580c', 8, 8); px(5, 5, '#facc15', 6, 5);
      } else if (id === 189) { // Golden Carrot
        px(6, 2, '#facc15', 4, 3);
        for (let k = 0; k < 8; k++) px(7 - (k >> 2), 5 + k, '#eab308', Math.max(1, 4 - (k >> 1)), 2);
      } else if (id === 300 || id === 301) { // Netherite Scrap / Ingot
        px(3, 5, '#3b333d', 10, 6); px(5, 4, '#5a4e5e', 6, 4); px(4, 9, '#241f26', 8, 2);
      } else if (id >= 306 && id <= 309) { // Netherite Armor
        px(4, 3, '#4c4252', 8, 10); px(5, 5, '#71637a', 6, 4);
      } else if (id === 310) { // Elytra
        px(3, 3, '#64748b', 4, 10); px(9, 3, '#64748b', 4, 10); px(6, 3, '#334155', 4, 4);
      } else if (id === 311) { // Firework Rocket
        px(6, 2, '#ef4444', 4, 4); px(6, 6, '#f8fafc', 4, 7); px(7, 13, '#f59e0b', 2, 2);
      } else if (id === 312) { // Shulker Shell
        px(3, 4, '#9d5ab5', 10, 8); px(5, 6, '#763e8c', 6, 4);
      } else if (id === 313) { // Nether Star
        px(7, 1, '#fef08a', 2, 14); px(1, 7, '#fef08a', 14, 2); px(4, 4, '#ffffff', 8, 8);
      } else if (id === 314) { // Milk Bucket
        px(4, 4, '#94a3b8', 8, 9); px(5, 3, '#f8fafc', 6, 4);
      } else if (id === 315 || id === 316) { // Splash Potions
        const pc = id === 315 ? '#f43f5e' : '#22c55e';
        px(6, 2, '#92400e', 4, 2); px(4, 5, '#cbd5e1', 8, 9); px(5, 6, pc, 6, 7);
      } else if (id === 317) { // Compass
        px(4, 3, '#94a3b8', 8, 10); px(3, 5, '#94a3b8', 10, 6); px(5, 5, '#1e293b', 6, 6); px(7, 5, '#ef4444', 2, 4);
      } else if (id === 318) { // Clock
        px(4, 3, '#facc15', 8, 10); px(3, 5, '#facc15', 10, 6); px(5, 5, '#1d4ed8', 6, 4); px(7, 5, '#fef08a', 2, 2);
      } else if (id === 319) { // Map
        px(3, 3, '#fef3c7', 10, 10); px(5, 5, '#4ade80', 4, 4); px(8, 7, '#60a5fa', 3, 4);
      } else if (id >= 320 && id <= 322) { // Music Discs
        const dc = id === 320 ? '#38bdf8' : (id === 321 ? '#4ade80' : '#f97316');
        px(3, 3, '#111827', 10, 10); px(2, 5, '#111827', 12, 6); px(6, 6, dc, 4, 4); px(7, 7, '#000', 2, 2);
      } else if (id === 323) { // Cherry Sapling
        px(7, 8, '#58343a', 2, 6); px(4, 3, '#f9a8d4', 8, 6);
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
    const itemAtlasCanvas = document.createElement('canvas');
    itemAtlasCanvas.width = 256;
    itemAtlasCanvas.height = 256;
    const iactx = itemAtlasCanvas.getContext('2d');
    const itemUvs = {};
    let itemSlotIdx = 0;
    if (ITEMS) {
      for (const item of Object.values(ITEMS)) {
        drawItemIcon(item);
        if (itemSlotIdx < 256) {
          const ix = (itemSlotIdx % 16) * 16;
          const iy = Math.floor(itemSlotIdx / 16) * 16;
          iactx.drawImage(iconCanvas, 0, 0, 16, 16, ix, iy, 16, 16);
          const s = 1 / 16;
          const pad = 0.001;
          itemUvs[item.id] = [
            (itemSlotIdx % 16) * s + pad,
            Math.floor(itemSlotIdx / 16) * s + pad,
            ((itemSlotIdx % 16) + 1) * s - pad,
            (Math.floor(itemSlotIdx / 16) + 1) * s - pad
          ];
          itemSlotIdx++;
        }
      }
    }

    return { canvas, uvs, tileOrigins, icons, itemAtlasCanvas, itemUvs, tilePx, grid };
  }

  function buildProceduralSkinCanvas(skinPal) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const rgb = (arr, delta = 0) => {
      const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
      return `rgb(${clamp(arr[0] * 255 + delta)},${clamp(arr[1] * 255 + delta)},${clamp(arr[2] * 255 + delta)})`;
    };
    const skin = skinPal?.skin || [0.91, 0.74, 0.60];
    const hair = skinPal?.hair || [0.27, 0.18, 0.12];
    const shirt = skinPal?.shirt || [0.16, 0.68, 0.74];
    const pants = skinPal?.pants || [0.24, 0.28, 0.64];
    const accent = skinPal?.accent || [0.14, 0.52, 0.58];

    // Head region (8,8,8,8) + cap (8,0,8,8)
    ctx.fillStyle = rgb(skin); ctx.fillRect(0, 0, 32, 16);
    ctx.fillStyle = rgb(hair); ctx.fillRect(8, 0, 8, 8); ctx.fillRect(8, 8, 8, 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(9, 11, 2, 1); ctx.fillRect(13, 11, 2, 1);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(10, 11, 1, 1); ctx.fillRect(13, 11, 1, 1);
    ctx.fillStyle = rgb(skin, -28); ctx.fillRect(11, 13, 2, 1);
    // Torso (20,20,8,12)
    ctx.fillStyle = rgb(shirt); ctx.fillRect(16, 16, 24, 16);
    ctx.fillStyle = rgb(accent); ctx.fillRect(22, 20, 4, 2); ctx.fillRect(20, 30, 8, 2);
    // Arms (44,20,4,12)
    ctx.fillStyle = rgb(shirt, -10); ctx.fillRect(40, 16, 16, 10);
    ctx.fillStyle = rgb(skin); ctx.fillRect(40, 26, 16, 6);
    // Legs (4,20,4,12)
    ctx.fillStyle = rgb(pants); ctx.fillRect(0, 16, 16, 12);
    ctx.fillStyle = rgb(pants, -35); ctx.fillRect(0, 28, 16, 4);
    return c;
  }

  function createMobAtlasCanvas() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const mobUvs = {};
    const slot = (col, row, drawFn) => {
      const ox = col * 16, oy = row * 16;
      const px = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(ox + x, oy + y, w, h); };
      drawFn(px);
      const pad = 0.002;
      return [col / 8 + pad, row / 8 + pad, (col + 1) / 8 - pad, (row + 1) / 8 - pad];
    };
    mobUvs.cow_body = slot(0, 0, (px) => { px(0, 0, 16, 16, '#ede9e2'); px(2, 2, 5, 5, '#4b3322'); px(9, 7, 6, 5, '#4b3322'); px(4, 11, 4, 4, '#5e422e'); });
    mobUvs.cow_head = slot(1, 0, (px) => { px(0, 0, 16, 16, '#4b3322'); px(1, 1, 2, 4, '#cbd5e1'); px(13, 1, 2, 4, '#cbd5e1'); px(2, 6, 3, 2, '#111827'); px(11, 6, 3, 2, '#111827'); px(3, 10, 10, 5, '#e2b8b2'); });
    mobUvs.creeper_body = slot(2, 0, (px) => { px(0, 0, 16, 16, '#45a83b'); for (let i = 0; i < 14; i++) px((i * 5) % 14, (i * 7) % 14, 2, 2, i % 2 ? '#2c7d26' : '#6ed062'); });
    mobUvs.creeper_head = slot(3, 0, (px) => { px(0, 0, 16, 16, '#4bbf42'); px(3, 4, 3, 3, '#0b120c'); px(10, 4, 3, 3, '#0b120c'); px(6, 7, 4, 3, '#0b120c'); px(4, 9, 8, 3, '#0b120c'); px(4, 11, 2, 3, '#0b120c'); px(10, 11, 2, 3, '#0b120c'); });
    mobUvs.zombie_body = slot(4, 0, (px) => { px(0, 0, 16, 16, '#2b9e96'); px(4, 0, 8, 3, '#1f7a74'); px(0, 13, 16, 3, '#2b3982'); });
    mobUvs.zombie_head = slot(5, 0, (px) => { px(0, 0, 16, 16, '#498c44'); px(0, 0, 16, 3, '#2f5e2c'); px(3, 7, 3, 2, '#111827'); px(10, 7, 3, 2, '#111827'); px(5, 11, 6, 2, '#2d4728'); });
    mobUvs.skeleton_body = slot(6, 0, (px) => { px(0, 0, 16, 16, '#cbd5e1'); px(3, 3, 10, 2, '#475569'); px(3, 7, 10, 2, '#475569'); px(3, 11, 10, 2, '#475569'); });
    mobUvs.skeleton_head = slot(7, 0, (px) => { px(0, 0, 16, 16, '#e2e8f0'); px(3, 6, 3, 3, '#1e293b'); px(10, 6, 3, 3, '#1e293b'); px(6, 10, 4, 1, '#334155'); px(4, 12, 8, 2, '#64748b'); });
    mobUvs.wither_skel_body = slot(0, 1, (px) => { px(0, 0, 16, 16, '#27272a'); px(3, 3, 10, 2, '#09090b'); px(3, 7, 10, 2, '#09090b'); px(3, 11, 10, 2, '#09090b'); });
    mobUvs.wither_skel_head = slot(1, 1, (px) => { px(0, 0, 16, 16, '#2e2e36'); px(3, 6, 3, 3, '#09090b'); px(10, 6, 3, 3, '#09090b'); px(4, 12, 8, 2, '#52525b'); });
    mobUvs.pig_body = slot(2, 1, (px) => { px(0, 0, 16, 16, '#f49ca9'); px(3, 4, 4, 3, '#e27d8e'); px(9, 9, 4, 4, '#e27d8e'); });
    mobUvs.pig_head = slot(3, 1, (px) => { px(0, 0, 16, 16, '#f6a7b4'); px(2, 6, 2, 2, '#111827'); px(12, 6, 2, 2, '#111827'); px(4, 8, 8, 5, '#f28598'); px(5, 10, 2, 2, '#881337'); px(9, 10, 2, 2, '#881337'); });
    mobUvs.sheep_body = slot(4, 1, (px) => { px(0, 0, 16, 16, '#f1f5f9'); px(2, 2, 5, 4, '#e2e8f0'); px(9, 8, 5, 5, '#e2e8f0'); });
    mobUvs.sheep_head = slot(5, 1, (px) => { px(0, 0, 16, 16, '#f1f5f9'); px(2, 4, 12, 11, '#e8c4a6'); px(3, 7, 2, 2, '#111827'); px(11, 7, 2, 2, '#111827'); px(6, 11, 4, 2, '#f472b6'); });
    mobUvs.wolf_body = slot(6, 1, (px) => { px(0, 0, 16, 16, '#d6d3d1'); px(2, 2, 6, 5, '#a8a29e'); });
    mobUvs.wolf_head = slot(7, 1, (px) => { px(0, 0, 16, 16, '#d6d3d1'); px(3, 6, 2, 2, '#111827'); px(11, 6, 2, 2, '#111827'); px(5, 10, 6, 4, '#a8a29e'); px(7, 11, 2, 2, '#111827'); });
    mobUvs.cat_body = slot(0, 2, (px) => { px(0, 0, 16, 16, '#fb923c'); px(0, 3, 16, 2, '#c2410c'); px(0, 9, 16, 2, '#c2410c'); });
    mobUvs.cat_head = slot(1, 2, (px) => { px(0, 0, 16, 16, '#fb923c'); px(3, 6, 3, 2, '#22c55e'); px(10, 6, 3, 2, '#22c55e'); px(6, 10, 4, 2, '#fda4af'); });
    mobUvs.chicken_body = slot(2, 2, (px) => { px(0, 0, 16, 16, '#f8fafc'); px(2, 4, 4, 8, '#e2e8f0'); px(10, 4, 4, 8, '#e2e8f0'); });
    mobUvs.chicken_head = slot(3, 2, (px) => { px(0, 0, 16, 16, '#f8fafc'); px(3, 5, 2, 2, '#111827'); px(11, 5, 2, 2, '#111827'); px(4, 8, 8, 3, '#f59e0b'); px(6, 11, 4, 3, '#dc2626'); });
    mobUvs.horse_body = slot(4, 2, (px) => { px(0, 0, 16, 16, '#9a633a'); px(3, 4, 4, 4, '#7c4c29'); px(10, 9, 4, 4, '#7c4c29'); });
    mobUvs.horse_head = slot(5, 2, (px) => { px(0, 0, 16, 16, '#8f5832'); px(6, 2, 4, 9, '#f1f5f9'); px(3, 6, 2, 2, '#111827'); px(11, 6, 2, 2, '#111827'); });
    mobUvs.villager_body = slot(6, 2, (px) => { px(0, 0, 16, 16, '#7c4e2f'); px(4, 0, 8, 16, '#5c361d'); px(6, 8, 4, 4, '#22c55e'); });
    mobUvs.villager_head = slot(7, 2, (px) => { px(0, 0, 16, 16, '#d9a480'); px(3, 5, 10, 2, '#4b2d1b'); px(3, 7, 3, 2, '#16a34a'); px(10, 7, 3, 2, '#16a34a'); px(6, 9, 4, 5, '#c28a66'); });
    mobUvs.ghast_body = slot(0, 3, (px) => { px(0, 0, 16, 16, '#f1f5f9'); px(3, 5, 3, 2, '#1e293b'); px(10, 5, 3, 2, '#1e293b'); px(3, 7, 2, 5, '#cbd5e1'); px(11, 7, 2, 5, '#cbd5e1'); px(6, 10, 4, 3, '#7f1d1d'); });
    mobUvs.blaze_body = slot(1, 3, (px) => { px(0, 0, 16, 16, '#f59e0b'); px(2, 4, 12, 8, '#fde047'); px(3, 6, 3, 2, '#7c2d12'); px(10, 6, 3, 2, '#7c2d12'); });
    mobUvs.piglin_body = slot(2, 3, (px) => { px(0, 0, 16, 16, '#7c2d12'); px(0, 9, 16, 3, '#facc15'); });
    mobUvs.piglin_head = slot(3, 3, (px) => { px(0, 0, 16, 16, '#e29e8d'); px(2, 6, 3, 2, '#fef08a'); px(11, 6, 3, 2, '#fef08a'); px(5, 9, 6, 4, '#c77c6a'); px(4, 11, 2, 2, '#f8fafc'); px(10, 11, 2, 2, '#f8fafc'); });
    mobUvs.enderman_body = slot(4, 3, (px) => { px(0, 0, 16, 16, '#14141c'); px(2, 3, 3, 4, '#1f1f2b'); px(9, 8, 4, 5, '#1f1f2b'); });
    mobUvs.enderman_head = slot(5, 3, (px) => { px(0, 0, 16, 16, '#14141c'); px(2, 7, 4, 2, '#e879f9'); px(10, 7, 4, 2, '#e879f9'); px(3, 7, 2, 2, '#f5d0fe'); px(11, 7, 2, 2, '#f5d0fe'); });
    mobUvs.dragon_body = slot(6, 3, (px) => { px(0, 0, 16, 16, '#1e1b29'); px(5, 0, 6, 16, '#38304c'); px(2, 6, 3, 2, '#e879f9'); px(11, 6, 3, 2, '#e879f9'); });
    mobUvs.wither_body = slot(7, 3, (px) => { px(0, 0, 16, 16, '#18181b'); px(3, 2, 10, 2, '#3f3f46'); px(3, 6, 10, 2, '#3f3f46'); px(6, 9, 4, 4, '#38bdf8'); });
    mobUvs.wither_head = slot(0, 4, (px) => { px(0, 0, 16, 16, '#27272a'); px(3, 6, 3, 2, '#38bdf8'); px(10, 6, 3, 2, '#38bdf8'); px(5, 11, 6, 2, '#52525b'); });
    mobUvs.shulker_shell = slot(1, 4, (px) => { px(0, 0, 16, 16, '#9352ab'); px(0, 6, 16, 4, '#6e3883'); px(2, 2, 12, 2, '#b674cf'); });
    mobUvs.shulker_head = slot(2, 4, (px) => { px(0, 0, 16, 16, '#fef3c7'); px(3, 6, 3, 3, '#1e293b'); px(10, 6, 3, 3, '#1e293b'); });
    return { canvas: c, mobUvs };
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

  function fillLookAtMat4(out, ex, ey, ez, cx, cy, cz, rollRad = 0) {
    let fx = cx - ex, fy = cy - ey, fz = cz - ez;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;

    let sx = -fz, sy = 0, sz = fx;
    const sl = Math.hypot(sx, sy, sz) || 1;
    sx /= sl; sy /= sl; sz /= sl;

    let ux = sy * fz - sz * fy;
    let uy = sz * fx - sx * fz;
    let uz = sx * fy - sy * fx;

    if (rollRad !== 0) {
      const cr = Math.cos(rollRad);
      const sr = Math.sin(rollRad);
      const nsx = sx * cr + ux * sr, nsy = sy * cr + uy * sr, nsz = sz * cr + uz * sr;
      const nux = ux * cr - sx * sr, nuy = uy * cr - sy * sr, nuz = uz * cr - sz * sr;
      sx = nsx; sy = nsy; sz = nsz;
      ux = nux; uy = nuy; uz = nuz;
    }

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
      uTime: gl.getUniformLocation(prog, 'uTime'),
      uShimmer: gl.getUniformLocation(prog, 'uShimmer'),
      uBiomeTint: gl.getUniformLocation(prog, 'uBiomeTint'),
      aPos: gl.getAttribLocation(prog, 'aPos'),
      aUv: gl.getAttribLocation(prog, 'aUv'),
      aTileOrigin: gl.getAttribLocation(prog, 'aTileOrigin'),
      aCol: gl.getAttribLocation(prog, 'aColor')
    };
  }

  // Shared 16x16 slice mask for zero-allocation greedy meshing
  const GREEDY_MASK = new Int32Array(256);

  function calcCornerAo(s1, s2, c) {
    return (s1 && s2) ? 3 : (s1 + s2 + c);
  }

  function computeGreedySolidFaces(world, cx, cz, fastLeaves, onQuad, statsOut, smoothAo = true) {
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
      if (!b || !b.solid || b.shape || b.translucent || b.cross || b.directional) return false;
      if (!fastLeaves && (id === 7 || id === 47 || id === 88)) return false;
      return !b.transparent || (fastLeaves && (id === 7 || id === 47 || id === 88));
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
      if (fastLeaves && (nid === 7 || nid === 47 || nid === 88)) return true;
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
            let ao8 = 0;
            if (smoothAo && !BLOCKS[id].emissive) {
              const ny = y + dy;
              const oXM = isOccludingAt(lx - 1, ny, lz) ? 1 : 0;
              const oXP = isOccludingAt(lx + 1, ny, lz) ? 1 : 0;
              const oZM = isOccludingAt(lx, ny, lz - 1) ? 1 : 0;
              const oZP = isOccludingAt(lx, ny, lz + 1) ? 1 : 0;
              const cMM = isOccludingAt(lx - 1, ny, lz - 1) ? 1 : 0;
              const cPM = isOccludingAt(lx + 1, ny, lz - 1) ? 1 : 0;
              const cMP = isOccludingAt(lx - 1, ny, lz + 1) ? 1 : 0;
              const cPP = isOccludingAt(lx + 1, ny, lz + 1) ? 1 : 0;
              if (dir === 0) {
                ao8 = (calcCornerAo(oXM, oZP, cMP) << 6) | (calcCornerAo(oXP, oZP, cPP) << 4) | (calcCornerAo(oXP, oZM, cPM) << 2) | calcCornerAo(oXM, oZM, cMM);
              } else {
                ao8 = (calcCornerAo(oXM, oZM, cMM) << 6) | (calcCornerAo(oXP, oZM, cPM) << 4) | (calcCornerAo(oXP, oZP, cPP) << 2) | calcCornerAo(oXM, oZP, cMP);
              }
            }
            mask[(lz << 4) | lx] = (id << 16) | (sky4 << 12) | (blk4 << 8) | ao8;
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
              let ao8 = 0;
              if (smoothAo && !BLOCKS[id].emissive) {
                const nz = lz + dz;
                const oXM = isOccludingAt(lx - 1, y, nz) ? 1 : 0;
                const oXP = isOccludingAt(lx + 1, y, nz) ? 1 : 0;
                const oYM = isOccludingAt(lx, y - 1, nz) ? 1 : 0;
                const oYP = isOccludingAt(lx, y + 1, nz) ? 1 : 0;
                const cMM = isOccludingAt(lx - 1, y - 1, nz) ? 1 : 0;
                const cPM = isOccludingAt(lx + 1, y - 1, nz) ? 1 : 0;
                const cMP = isOccludingAt(lx - 1, y + 1, nz) ? 1 : 0;
                const cPP = isOccludingAt(lx + 1, y + 1, nz) ? 1 : 0;
                if (dir === 2) {
                  ao8 = (calcCornerAo(oXM, oYM, cMM) << 6) | (calcCornerAo(oXP, oYM, cPM) << 4) | (calcCornerAo(oXP, oYP, cPP) << 2) | calcCornerAo(oXM, oYP, cMP);
                } else {
                  ao8 = (calcCornerAo(oXP, oYM, cPM) << 6) | (calcCornerAo(oXM, oYM, cMM) << 4) | (calcCornerAo(oXM, oYP, cMP) << 2) | calcCornerAo(oXP, oYP, cPP);
                }
              }
              mask[(py << 4) | lx] = (id << 16) | (sky4 << 12) | (blk4 << 8) | ao8;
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
              let ao8 = 0;
              if (smoothAo && !BLOCKS[id].emissive) {
                const nx = lx + dx;
                const oZM = isOccludingAt(nx, y, lz - 1) ? 1 : 0;
                const oZP = isOccludingAt(nx, y, lz + 1) ? 1 : 0;
                const oYM = isOccludingAt(nx, y - 1, lz) ? 1 : 0;
                const oYP = isOccludingAt(nx, y + 1, lz) ? 1 : 0;
                const cMM = isOccludingAt(nx, y - 1, lz - 1) ? 1 : 0;
                const cPM = isOccludingAt(nx, y - 1, lz + 1) ? 1 : 0;
                const cMP = isOccludingAt(nx, y + 1, lz - 1) ? 1 : 0;
                const cPP = isOccludingAt(nx, y + 1, lz + 1) ? 1 : 0;
                if (dir === 4) {
                  ao8 = (calcCornerAo(oZP, oYM, cPM) << 6) | (calcCornerAo(oZM, oYM, cMM) << 4) | (calcCornerAo(oZM, oYP, cMP) << 2) | calcCornerAo(oZP, oYP, cPP);
                } else {
                  ao8 = (calcCornerAo(oZM, oYM, cMM) << 6) | (calcCornerAo(oZP, oYM, cPM) << 4) | (calcCornerAo(oZP, oYP, cPP) << 2) | calcCornerAo(oZM, oYP, cMP);
                }
              }
              mask[(py << 4) | lz] = (id << 16) | (sky4 << 12) | (blk4 << 8) | ao8;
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
      this.smoothAo = true;
      this.clouds = true;
      this.weatherFx = true;
      this.blobShadows = true;
      this.entityTextures = true;
      this.signText = true;
      this.biomeTint = true;
      this._customSkinPalette = null;
      this._lightningTimer = 4.5;
      this._lightningFlash = 0;
      this._lightningX = 0;
      this._lightningZ = 0;
      this._signTexCache = new Map();
      this._skinTexMap = new Map();
      this._lineVerts = new Float32Array(24);
      this._localAvatar = {
        id: 'local',
        kind: 'player',
        model: 'human',
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        pitch: 0,
        walkPhase: 0,
        hurtTimer: 0,
        skinId: 'classic',
        armorIds: null,
        heldId: 0,
        offhandId: 0,
        blocking: false
      };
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

      this.mobAtlas = createMobAtlasCanvas();
      this.mobTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.mobTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.mobAtlas.canvas);

      this.itemIconsTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.itemIconsTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.itemAtlasCanvas);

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
         uniform float uBiomeTint;
         void main() {
           vec2 atlasUv = vTileOrigin + (fract(vUv) * 0.05859375 + 0.001953125);
           vec4 tex = texture2D(uAtlas, atlasUv);
           vec3 tint = vec3(1.0);
           if (uBiomeTint > 0.5 && vColor.a < 0.92) {
             if (vColor.a < 0.30) tint = vec3(0.78, 1.18, 0.72);
             else if (vColor.a < 0.50) tint = vec3(0.84, 0.90, 0.58);
             else if (vColor.a < 0.70) tint = vec3(1.12, 0.98, 0.64);
             else tint = vec3(0.80, 0.96, 0.90);
           }
           float skyLit = vColor.g * uSkyMult;
           float blkLit = vColor.b;
           float lum = clamp(max(skyLit, blkLit), 0.12, 1.05) * vColor.r;
           float warm = clamp(blkLit - skyLit * 0.65, 0.0, 1.0);
           vec3 lightCol = mix(vec3(lum), vec3(lum * 1.04, lum * 0.92, lum * 0.72), warm * 0.6);
           vec3 lit = tex.rgb * tint * lightCol;
           float fog = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
           gl_FragColor = vec4(mix(lit, uFogColor, fog), 1.0);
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
         uniform float uTime;
         uniform float uShimmer;
         void main() {
           vec4 tex = texture2D(uAtlas, vUv);
           if (tex.a < 0.1) discard;
           float skyLit = vColor.g * uSkyMult;
           float blkLit = vColor.b;
           float lum = clamp(max(skyLit, blkLit), 0.12, 1.05) * vColor.r;
           float wave = 1.0 + uShimmer * 0.09 * sin(uTime * 3.4 + vUv.x * 160.0 + vUv.y * 120.0);
           float warm = clamp(blkLit - skyLit * 0.65, 0.0, 1.0);
           vec3 lightCol = mix(vec3(lum), vec3(lum * 1.04, lum * 0.92, lum * 0.72), warm * 0.6) * wave;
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
      this.unitTexBoxVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.unitTexBoxVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this._unitTexturedBoxVerts()), gl.STATIC_DRAW);

      const starVerts = this._buildStarsVerts();
      this.starsVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.starsVbo);
      gl.bufferData(gl.ARRAY_BUFFER, starVerts, gl.STATIC_DRAW);
      this.starsCount = starVerts.length / 4;

      const cloudVerts = this._buildCloudsVerts();
      this.cloudsVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudsVbo);
      gl.bufferData(gl.ARRAY_BUFFER, cloudVerts, gl.STATIC_DRAW);
      this.cloudsCount = cloudVerts.length / 4;

      // Reusable growable scratch buffers & fixed math buffers
      this._solidData = new Float32Array(65536);
      this._cutoutData = new Float32Array(32768);
      this._transData = new Float32Array(16384);
      this._projMat = new Float32Array(16);
      this._vmProjMat = new Float32Array(16);
      this._viewMat = new Float32Array(16);
      this._vpMat = new Float32Array(16);
      this._modelMat = new Float32Array(16);
      this._mvpMat = new Float32Array(16);
      this._frustumPlanes = new Float32Array(24);
      this._selVerts = new Float32Array(72);
      this._rainPts = new Float32Array(72 * 3);
      for (let i = 0; i < 72; i++) {
        this._rainPts[i * 3] = (Math.random() - 0.5) * 20;
        this._rainPts[i * 3 + 1] = Math.random() * 14;
        this._rainPts[i * 3 + 2] = (Math.random() - 0.5) * 20;
      }
      this._lastWeatherTs = 0;
    }

    setOptions(opts, world) {
      if (typeof opts.fov === 'number') this.fov = opts.fov;
      if (typeof opts.clouds === 'boolean') this.clouds = opts.clouds;
      if (typeof opts.weatherFx === 'boolean') this.weatherFx = opts.weatherFx;
      if (typeof opts.blobShadows === 'boolean') this.blobShadows = opts.blobShadows;
      if (typeof opts.entityTextures === 'boolean') this.entityTextures = opts.entityTextures;
      if (typeof opts.signText === 'boolean') this.signText = opts.signText;
      let dirty = false;
      if (typeof opts.biomeTint === 'boolean' && opts.biomeTint !== this.biomeTint) {
        this.biomeTint = opts.biomeTint;
        dirty = true;
      }
      if (typeof opts.fastLeaves === 'boolean' && opts.fastLeaves !== this.fastLeaves) {
        this.fastLeaves = opts.fastLeaves;
        dirty = true;
      }
      if (typeof opts.smoothAo === 'boolean' && opts.smoothAo !== this.smoothAo) {
        this.smoothAo = opts.smoothAo;
        dirty = true;
      }
      if (dirty && world) this.markAllChunksDirty(world);
    }

    setCustomSkinImage(img) {
      if (!img) {
        this._customSkinPalette = null;
        return null;
      }
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, 64, Math.min(64, img.height === 32 ? 32 : 64));
      const sample = (x, y) => {
        const d = ctx.getImageData(x, y, 1, 1).data;
        if (d[3] < 20) return null;
        return [d[0] / 255, d[1] / 255, d[2] / 255];
      };
      this._customSkinPalette = {
        name: 'Custom Skin',
        skin: sample(10, 12) || [0.91, 0.74, 0.60],
        hair: sample(10, 2) || sample(42, 10) || [0.24, 0.16, 0.12],
        shirt: sample(22, 22) || [0.22, 0.56, 0.78],
        pants: sample(6, 22) || [0.22, 0.24, 0.52],
        accent: sample(44, 22) || [0.85, 0.68, 0.25]
      };
      if (this.gl) {
        const gl = this.gl;
        let tex = this._skinTexMap.get('custom');
        if (!tex) {
          tex = gl.createTexture();
          this._skinTexMap.set('custom', tex);
        }
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      }
      return this._customSkinPalette;
    }

    _getSkinTexture(skinId) {
      const key = (skinId === 'custom' && this._skinTexMap.has('custom')) ? 'custom' : (SKIN_PRESETS[skinId] ? skinId : 'classic');
      if (this._skinTexMap.has(key)) return this._skinTexMap.get(key);
      const gl = this.gl;
      const canvas = buildProceduralSkinCanvas(SKIN_PRESETS[key] || SKIN_PRESETS.classic);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      this._skinTexMap.set(key, tex);
      return tex;
    }

    _getSignTexture(text) {
      const clean = String(text || '').slice(0, 48);
      if (this._signTexCache.has(clean)) return this._signTexCache.get(clean);
      const gl = this.gl;
      if (this._signTexCache.size >= 8) {
        const oldestKey = this._signTexCache.keys().next().value;
        const oldTex = this._signTexCache.get(oldestKey);
        if (oldTex) gl.deleteTexture(oldTex);
        this._signTexCache.delete(oldestKey);
      }
      const c = document.createElement('canvas');
      c.width = 128; c.height = 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#a47e4c';
      ctx.fillRect(0, 0, 128, 64);
      ctx.fillStyle = '#6f5129';
      ctx.fillRect(0, 0, 128, 4); ctx.fillRect(0, 60, 128, 4);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = clean.length > 16 ? [clean.slice(0, 16), clean.slice(16, 32)] : [clean];
      lines.forEach((ln, idx) => ctx.fillText(ln, 64, lines.length === 1 ? 32 : (22 + idx * 20)));
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      this._signTexCache.set(clean, tex);
      return tex;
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
      if (this.itemIconsTex && this.atlas.itemAtlasCanvas) {
        gl.bindTexture(gl.TEXTURE_2D, this.itemIconsTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.itemAtlasCanvas);
      }
    }

    static greedyBenchmarkChunk(world, cx, cz, fastLeaves = false, smoothAo = true) {
      const stats = { naiveQuads: 0, mergedQuads: 0 };
      computeGreedySolidFaces(world, cx, cz, fastLeaves, () => {}, stats, smoothAo);
      return stats;
    }

    _buildStarsVerts() {
      const out = [];
      for (let i = 0; i < 140; i++) {
        const theta = ((i * 2654435761) >>> 0) / 4294967295 * 6.28318;
        const y = 0.12 + ((((i * 1103515245 + 12345) >>> 0) % 1000) / 1000) * 0.85;
        const r = Math.sqrt(Math.max(0.01, 1 - y * y));
        const x = Math.cos(theta) * r;
        const z = Math.sin(theta) * r;
        const sz = 0.011;
        out.push(
          x - sz, y - sz, z, 1.0,
          x + sz, y - sz, z, 1.0,
          x + sz, y + sz, z, 1.0,
          x - sz, y - sz, z, 1.0,
          x + sz, y + sz, z, 1.0,
          x - sz, y + sz, z, 1.0
        );
      }
      return new Float32Array(out);
    }

    _buildCloudsVerts() {
      const unit = this._unitBoxVerts();
      const out = [];
      for (let i = 0; i < 42; i++) {
        const hx = ((((i * 73856093) ^ 19349663) >>> 0) % 240) - 120;
        const hz = ((((i * 83492791) ^ 2971215073) >>> 0) % 240) - 120;
        const sx = 12 + (i % 4) * 6;
        const sz = 10 + ((i >> 2) % 3) * 6;
        const sy = 2.6;
        for (let k = 0; k < unit.length; k += 4) {
          out.push(
            hx + unit[k] * sx,
            unit[k + 1] * sy,
            hz + unit[k + 2] * sz,
            unit[k + 3]
          );
        }
      }
      return new Float32Array(out);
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

    _unitTexturedBoxVerts() {
      return [
        -0.5,0,-0.5, 0,1,  0.5,0,-0.5, 1,1,  0.5,1,-0.5, 1,0, -0.5,0,-0.5, 0,1,  0.5,1,-0.5, 1,0, -0.5,1,-0.5, 0,0,
        -0.5,0, 0.5, 0,1,  0.5,1, 0.5, 1,0,  0.5,0, 0.5, 1,1, -0.5,0, 0.5, 0,1, -0.5,1, 0.5, 0,0,  0.5,1, 0.5, 1,0,
        -0.5,0,-0.5, 0,1, -0.5,1, 0.5, 1,0, -0.5,0, 0.5, 1,1, -0.5,0,-0.5, 0,1, -0.5,1,-0.5, 0,0, -0.5,1, 0.5, 1,0,
         0.5,0,-0.5, 0,1,  0.5,0, 0.5, 1,1,  0.5,1, 0.5, 1,0,  0.5,0,-0.5, 0,1,  0.5,1, 0.5, 1,0,  0.5,1,-0.5, 0,0,
        -0.5,1,-0.5, 0,1,  0.5,1, 0.5, 1,0,  0.5,1,-0.5, 1,1, -0.5,1,-0.5, 0,1, -0.5,1, 0.5, 0,0,  0.5,1, 0.5, 1,0,
        -0.5,0,-0.5, 0,1,  0.5,0,-0.5, 1,1,  0.5,0, 0.5, 1,0, -0.5,0,-0.5, 0,1,  0.5,0, 0.5, 1,0, -0.5,0, 0.5, 0,0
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
      const pushSolidQuad = (x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3, uw, vh, orig, s0, skyN, blkN, s1 = s0, s2 = s0, s3 = s0, flip = false, tintCode = 1) => {
        const arr = this._ensureCap('_solidData', sLen + 66);
        const tu = orig[0], tv = orig[1];
        let o = sLen;
        if (flip) {
          arr[o++]=x1; arr[o++]=y1; arr[o++]=z1; arr[o++]=uw; arr[o++]=vh; arr[o++]=tu; arr[o++]=tv; arr[o++]=s1; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
          arr[o++]=x2; arr[o++]=y2; arr[o++]=z2; arr[o++]=uw; arr[o++]=0;  arr[o++]=tu; arr[o++]=tv; arr[o++]=s2; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
          arr[o++]=x3; arr[o++]=y3; arr[o++]=z3; arr[o++]=0;  arr[o++]=0;  arr[o++]=tu; arr[o++]=tv; arr[o++]=s3; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
          arr[o++]=x1; arr[o++]=y1; arr[o++]=z1; arr[o++]=uw; arr[o++]=vh; arr[o++]=tu; arr[o++]=tv; arr[o++]=s1; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
          arr[o++]=x3; arr[o++]=y3; arr[o++]=z3; arr[o++]=0;  arr[o++]=0;  arr[o++]=tu; arr[o++]=tv; arr[o++]=s3; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
          arr[o++]=x0; arr[o++]=y0; arr[o++]=z0; arr[o++]=0;  arr[o++]=vh; arr[o++]=tu; arr[o++]=tv; arr[o++]=s0; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
        } else {
          arr[o++]=x0; arr[o++]=y0; arr[o++]=z0; arr[o++]=0;  arr[o++]=vh; arr[o++]=tu; arr[o++]=tv; arr[o++]=s0; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
          arr[o++]=x1; arr[o++]=y1; arr[o++]=z1; arr[o++]=uw; arr[o++]=vh; arr[o++]=tu; arr[o++]=tv; arr[o++]=s1; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
          arr[o++]=x2; arr[o++]=y2; arr[o++]=z2; arr[o++]=uw; arr[o++]=0;  arr[o++]=tu; arr[o++]=tv; arr[o++]=s2; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
          arr[o++]=x0; arr[o++]=y0; arr[o++]=z0; arr[o++]=0;  arr[o++]=vh; arr[o++]=tu; arr[o++]=tv; arr[o++]=s0; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
          arr[o++]=x2; arr[o++]=y2; arr[o++]=z2; arr[o++]=uw; arr[o++]=0;  arr[o++]=tu; arr[o++]=tv; arr[o++]=s2; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
          arr[o++]=x3; arr[o++]=y3; arr[o++]=z3; arr[o++]=0;  arr[o++]=0;  arr[o++]=tu; arr[o++]=tv; arr[o++]=s3; arr[o++]=skyN; arr[o++]=blkN; arr[o++]=tintCode;
        }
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
        if (fastLeaves && (nb.id === 7 || nb.id === 47 || nb.id === 88)) return false;
        if (self.transparent && nb.id === self.id) return false;
        return nb.transparent || nb.liquid;
      };

      const AO_MULT = [1.0, 0.85, 0.70, 0.56];
      const baseX = cx * CHUNK_W;
      const baseZ = cz * CHUNK_W;
      const maxYLoop = Math.min(CHUNK_H - 1, (chunk.maxY || 96) + 1);
      const inv15 = 1 / 15;
      const bio = (this.biomeTint && typeof world.getBiome === 'function') ? world.getBiome(baseX + 8, baseZ + 8) : 'plains';
      const chunkGrassTint = bio === 'jungle' ? 0.20 : (bio === 'swamp' ? 0.40 : (bio === 'savanna' || bio === 'badlands' ? 0.60 : (bio === 'taiga' ? 0.80 : 1.0)));

      // Pass A: Greedy-merged solid opaque blocks with smooth corner AO
      computeGreedySolidFaces(world, cx, cz, fastLeaves, (dir, lx, y, lz, w, h, key) => {
        const id = (key >>> 16) & 0xff;
        const b = BLOCKS[id];
        if (!b) return;
        const skyN = ((key >>> 12) & 0xf) * inv15;
        const blkN = ((key >>> 8) & 0xf) * inv15;
        const ao0 = (key >>> 6) & 3;
        const ao1 = (key >>> 4) & 3;
        const ao2 = (key >>> 2) & 3;
        const ao3 = key & 3;
        const flip = (ao0 + ao2) > (ao1 + ao3);
        const baseShade = b.emissive ? 1.12 : (dir === 0 ? 1.0 : (dir === 1 ? 0.55 : (dir < 4 ? 0.82 : 0.72)));
        const s0 = baseShade * AO_MULT[ao0];
        const s1 = baseShade * AO_MULT[ao1];
        const s2 = baseShade * AO_MULT[ao2];
        const s3 = baseShade * AO_MULT[ao3];

        const wx = baseX + lx;
        const wz = baseZ + lz;
        const tOrig = origins[dir === 0 ? b.top : (dir === 1 ? b.bottom : b.side)] || origins.stone;
        const uw = w - 0.001;
        const vh = h - 0.001;
        const tCode = (id === 1 && dir === 0) ? chunkGrassTint : 1.0;

        if (dir === 0) {
          pushSolidQuad(wx, y+1, wz+h, wx+w, y+1, wz+h, wx+w, y+1, wz, wx, y+1, wz, uw, vh, tOrig, s0, skyN, blkN, s1, s2, s3, flip, tCode);
        } else if (dir === 1) {
          pushSolidQuad(wx, y, wz, wx+w, y, wz, wx+w, y, wz+h, wx, y, wz+h, uw, vh, tOrig, s0, skyN, blkN, s1, s2, s3, flip);
        } else if (dir === 2) {
          pushSolidQuad(wx, y, wz+1, wx+w, y, wz+1, wx+w, y+h, wz+1, wx, y+h, wz+1, uw, vh, tOrig, s0, skyN, blkN, s1, s2, s3, flip);
        } else if (dir === 3) {
          pushSolidQuad(wx+w, y, wz, wx, y, wz, wx, y+h, wz, wx+w, y+h, wz, uw, vh, tOrig, s0, skyN, blkN, s1, s2, s3, flip);
        } else if (dir === 4) {
          pushSolidQuad(wx+1, y, wz+w, wx+1, y, wz, wx+1, y+h, wz, wx+1, y+h, wz+w, uw, vh, tOrig, s0, skyN, blkN, s1, s2, s3, flip);
        } else {
          pushSolidQuad(wx, y, wz, wx, y, wz+w, wx, y+h, wz+w, wx, y+h, wz, uw, vh, tOrig, s0, skyN, blkN, s1, s2, s3, flip);
        }
      }, null, this.smoothAo);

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
            if (b.solid && !b.shape && !b.translucent && !b.cross && !b.directional) {
              if (fastLeaves || (id !== 7 && id !== 47 && id !== 88 && id !== 219)) continue;
            }
            const wx = baseX + lx;
            const bMeta = typeof world.getMeta === 'function' ? world.getMeta(wx, y, wz) : 0;
            const bDir = bMeta & 3;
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
              const isOffRedTorch = id === 84 && (bMeta & 4);
              const uvn = isOffRedTorch ? (uvs.redstone_off || uv) : uv;
              pushBox('_cutoutData', wx+0.42, y, wz+0.42, wx+0.58, y+0.62, wz+0.58, uvn, uvn, selfSky, Math.max(selfBlk, (b.emissive && !isOffRedTorch) ? 1.0 : 0.35), 1.0, Boolean(b.emissive && !isOffRedTorch));
              continue;
            }
            if (b.shape === 'ladder') {
              const uv = uvs.ladder || uvs.planks;
              if (bDir === 0) pushBox('_cutoutData', wx+0.05, y, wz+0.02, wx+0.95, y+1.0, wz+0.12, uv, uv, selfSky, selfBlk, 1.0, false);
              else if (bDir === 2) pushBox('_cutoutData', wx+0.05, y, wz+0.88, wx+0.95, y+1.0, wz+0.98, uv, uv, selfSky, selfBlk, 1.0, false);
              else if (bDir === 1) pushBox('_cutoutData', wx+0.88, y, wz+0.05, wx+0.98, y+1.0, wz+0.95, uv, uv, selfSky, selfBlk, 1.0, false);
              else pushBox('_cutoutData', wx+0.02, y, wz+0.05, wx+0.12, y+1.0, wz+0.95, uv, uv, selfSky, selfBlk, 1.0, false);
              continue;
            }
            if (b.shape === 'button') {
              const orig = origins[b.top] || origins.stone;
              const bh = (bMeta & 4) ? 0.08 : 0.16;
              if (bDir === 0) pushSolidBox(wx+0.32, y+0.36, wz+0.0, wx+0.68, y+0.64, wz+bh, orig, orig, selfSky, selfBlk);
              else if (bDir === 2) pushSolidBox(wx+0.32, y+0.36, wz+1-bh, wx+0.68, y+0.64, wz+1.0, orig, orig, selfSky, selfBlk);
              else if (bDir === 1) pushSolidBox(wx+1-bh, y+0.36, wz+0.32, wx+1.0, y+0.64, wz+0.68, orig, orig, selfSky, selfBlk);
              else pushSolidBox(wx+0.0, y+0.36, wz+0.32, wx+bh, y+0.64, wz+0.68, orig, orig, selfSky, selfBlk);
              continue;
            }
            if (b.shape === 'sign') {
              const orig = origins.planks;
              pushSolidBox(wx+0.44, y, wz+0.44, wx+0.56, y+0.55, wz+0.56, orig, orig, selfSky, selfBlk);
              if (bDir === 0 || bDir === 2) pushSolidBox(wx+0.08, y+0.52, wz+0.43, wx+0.92, y+0.96, wz+0.57, orig, orig, selfSky, selfBlk);
              else pushSolidBox(wx+0.43, y+0.52, wz+0.08, wx+0.57, y+0.96, wz+0.92, orig, orig, selfSky, selfBlk);
              continue;
            }
            if (b.shape === 'trapdoor') {
              const uv = uvs.trapdoor || uvs.planks;
              const isOpen = Boolean(bMeta & 4);
              if (!isOpen) {
                pushBox('_cutoutData', wx, y, wz, wx+1, y+0.18, wz+1, uv, uv, selfSky, selfBlk, 1.0, false);
              } else {
                if (bDir === 0) pushBox('_cutoutData', wx, y, wz, wx+1, y+1, wz+0.18, uv, uv, selfSky, selfBlk, 1.0, false);
                else if (bDir === 2) pushBox('_cutoutData', wx, y, wz+0.82, wx+1, y+1, wz+1, uv, uv, selfSky, selfBlk, 1.0, false);
                else if (bDir === 1) pushBox('_cutoutData', wx+0.82, y, wz, wx+1, y+1, wz+1, uv, uv, selfSky, selfBlk, 1.0, false);
                else pushBox('_cutoutData', wx, y, wz, wx+0.18, y+1, wz+1, uv, uv, selfSky, selfBlk, 1.0, false);
              }
              continue;
            }
            if (b.shape === 'anvil') {
              const orig = origins.anvil || origins.stone;
              pushSolidBox(wx+0.12, y, wz+0.12, wx+0.88, y+0.28, wz+0.88, orig, orig, selfSky, selfBlk);
              pushSolidBox(wx+0.25, y+0.28, wz+0.25, wx+0.75, y+0.58, wz+0.75, orig, orig, selfSky, selfBlk);
              pushSolidBox(wx+0.08, y+0.58, wz+0.18, wx+0.92, y+0.98, wz+0.82, orig, orig, selfSky, selfBlk);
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
              if (bDir === 0) pushSolidBox(wx, y+0.5, wz+0.5, wx+1, y+1.0, wz+1.0, orig, orig, selfSky, selfBlk);
              else if (bDir === 1) pushSolidBox(wx, y+0.5, wz, wx+0.5, y+1.0, wz+1, orig, orig, selfSky, selfBlk);
              else if (bDir === 2) pushSolidBox(wx, y+0.5, wz, wx+1, y+1.0, wz+0.5, orig, orig, selfSky, selfBlk);
              else pushSolidBox(wx+0.5, y+0.5, wz, wx+1.0, y+1.0, wz+1, orig, orig, selfSky, selfBlk);
              continue;
            }
            if (b.shape === 'door') {
              const uv = uvs.door || uvs.planks;
              if (bDir === 1 || bDir === 3) pushBox('_cutoutData', wx+0.42, y, wz, wx+0.58, y+1, wz+1, uv, uv, selfSky, selfBlk, 1.0, false);
              else pushBox('_cutoutData', wx, y, wz+0.42, wx+1, y+1, wz+0.58, uv, uv, selfSky, selfBlk, 1.0, false);
              continue;
            }
            if (b.shape === 'door_open') {
              const uv = uvs.door || uvs.planks;
              if (bDir === 1 || bDir === 3) pushBox('_cutoutData', wx, y, wz+0.02, wx+1, y+1, wz+0.18, uv, uv, selfSky, selfBlk, 1.0, false);
              else pushBox('_cutoutData', wx+0.02, y, wz, wx+0.18, y+1, wz+1, uv, uv, selfSky, selfBlk, 1.0, false);
              continue;
            }
            if (b.shape === 'end_rod') {
              const uv = uvs.end_rod || uvs.end_stone;
              pushBox('_cutoutData', wx+0.36, y, wz+0.36, wx+0.64, y+1.0, wz+0.64, uv, uv, selfSky, 1.0, 1.0, true);
              continue;
            }
            if (b.shape === 'lantern') {
              const uv = uvs.lantern || uvs.torch;
              pushBox('_cutoutData', wx+0.30, y, wz+0.30, wx+0.70, y+0.55, wz+0.70, uv, uv, selfSky, 1.0, 1.0, true);
              continue;
            }
            if (b.shape === 'campfire') {
              const orig = origins.campfire_side || origins.log_side;
              pushSolidBox(wx+0.06, y, wz+0.06, wx+0.94, y+0.36, wz+0.94, origins.campfire_top || orig, orig, selfSky, 1.0);
              const uvf = uvs.fire || uvs.campfire_side;
              cLen = pushQuad('_cutoutData', cLen, wx+0.2,y+0.32,wz+0.2, wx+0.8,y+0.32,wz+0.8, wx+0.8,y+0.95,wz+0.8, wx+0.2,y+0.95,wz+0.2, uvf, 1.05, selfSky, 1.0, 1);
              cLen = pushQuad('_cutoutData', cLen, wx+0.8,y+0.32,wz+0.2, wx+0.2,y+0.32,wz+0.8, wx+0.2,y+0.95,wz+0.8, wx+0.8,y+0.95,wz+0.2, uvf, 1.05, selfSky, 1.0, 1);
              continue;
            }
            if (b.shape === 'pane' || b.shape === 'bars') {
              const uv = uvs[b.side] || uvs.glass;
              const buf = b.shape === 'pane' ? '_transData' : '_cutoutData';
              const al = b.shape === 'pane' ? 0.78 : 1.0;
              if (bDir === 1 || bDir === 3) pushBox(buf, wx+0.44, y, wz, wx+0.56, y+1, wz+1, uv, uv, selfSky, selfBlk, al, false);
              else pushBox(buf, wx, y, wz+0.44, wx+1, y+1, wz+0.56, uv, uv, selfSky, selfBlk, al, false);
              continue;
            }
            if (b.shape === 'hopper') {
              const orig = origins.hopper_side || origins.stone;
              pushSolidBox(wx+0.06, y+0.55, wz+0.06, wx+0.94, y+1.0, wz+0.94, origins.hopper_top || orig, orig, selfSky, selfBlk);
              pushSolidBox(wx+0.28, y, wz+0.28, wx+0.72, y+0.55, wz+0.72, orig, orig, selfSky, selfBlk);
              continue;
            }
            if (b.shape === 'repeater') {
              const on = Boolean(bMeta & 4);
              const orig = origins[on ? 'repeater_on' : 'repeater_off'] || origins.plate;
              pushSolidBox(wx, y, wz, wx+1, y+0.14, wz+1, orig, orig, selfSky, on ? 0.9 : selfBlk);
              continue;
            }
            if (b.shape === 'skull') {
              const orig = origins.wither_skull || origins.coal_ore;
              pushSolidBox(wx+0.24, y, wz+0.24, wx+0.76, y+0.52, wz+0.76, orig, orig, selfSky, selfBlk);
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
              const isLeaf = b.id === 7 || b.id === 47 || b.id === 88 || b.id === 219;
              const skyN = isLeaf ? Math.max(0.62, (lByte >>> 4) * inv15) : (lByte >>> 4) * inv15;
              const blkN = b.emissive ? 1.0 : Math.max(selfBlk, (lByte & 0xf) * inv15);
              if (bufKey === '_cutoutData') cLen = pushQuad(bufKey, cLen, x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3, uv, baseShade, skyN, blkN, alpha);
              else tLen = pushQuad(bufKey, tLen, x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3, uv, baseShade, skyN, blkN, alpha);
            };

            const topYPos = b.liquid ? y + 0.92 : y + 1;
            const frontDir = b.directional ? bDir : -1;
            const uvBk = uvs[(frontDir === 2 && b.front) ? b.front : b.side];
            const uvFw = uvs[(frontDir === 0 && b.front) ? b.front : b.side];
            const uvLf = uvs[(frontDir === 1 && b.front) ? b.front : b.side];
            const uvRt = uvs[(frontDir === 3 && b.front) ? b.front : b.side];
            if (shouldDraw(b, upId)) emitSpecial(lx, y + 1, lz, wx,topYPos,wz+1, wx+1,topYPos,wz+1, wx+1,topYPos,wz, wx,topYPos,wz, uvs[b.top], shadeTop);
            if (shouldDraw(b, dnId)) emitSpecial(lx, y - 1, lz, wx,y,wz, wx+1,y,wz, wx+1,y,wz+1, wx,y,wz+1, uvs[b.bottom], shadeBot);
            if (shouldDraw(b, bkId)) emitSpecial(lx, y, lz - 1, wx+1,y,wz, wx,y,wz, wx,topYPos,wz, wx+1,topYPos,wz, uvBk, shadeNS);
            if (shouldDraw(b, fwId)) emitSpecial(lx, y, lz + 1, wx,y,wz+1, wx+1,y,wz+1, wx+1,topYPos,wz+1, wx,topYPos,wz+1, uvFw, shadeNS);
            if (shouldDraw(b, lfId)) emitSpecial(lx - 1, y, lz, wx,y,wz, wx,y,wz+1, wx,topYPos,wz+1, wx,topYPos,wz, uvLf, shadeEW);
            if (shouldDraw(b, rtId)) emitSpecial(lx + 1, y, lz, wx+1,y,wz+1, wx+1,y,wz, wx+1,topYPos,wz, wx+1,topYPos,wz+1, uvRt, shadeEW);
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

    computeSkyColor(dayTime, dimension = 'overworld', weather = 'clear') {
      if (dimension === 'nether') {
        return { rgb: [0.24, 0.05, 0.05], skyMult: 0.45, starAlpha: 0 };
      }
      if (dimension === 'end') {
        return { rgb: [0.05, 0.02, 0.09], skyMult: 0.72, starAlpha: 0.90 };
      }
      const t = ((dayTime % 24000) + 24000) % 24000;
      let d;
      if (t < 12000) d = 1.0;
      else if (t < 13500) d = 1.0 - (t - 12000) / 1500;
      else if (t < 22500) d = 0.08;
      else d = 0.08 + ((t - 22500) / 1500) * 0.92;

      let r = 0.05 + 0.45 * d;
      let g = 0.07 + 0.65 * d;
      let b = 0.12 + 0.86 * d;

      // Smooth warm orange sunrise/sunset glow
      let dusk = 0;
      if (t >= 11700 && t <= 13700) {
        dusk = Math.sin(((t - 11700) / 2000) * Math.PI);
      } else if (t >= 22400 || t <= 900) {
        const u = t >= 22400 ? (t - 22400) / 2500 : (t + 1600) / 2500;
        dusk = Math.sin(u * Math.PI);
      }
      if (dusk > 0) {
        r = r * (1 - dusk * 0.55) + 0.86 * (dusk * 0.55);
        g = g * (1 - dusk * 0.55) + 0.42 * (dusk * 0.55);
        b = b * (1 - dusk * 0.55) + 0.24 * (dusk * 0.55);
      }

      if (weather === 'rain' || weather === 'thunder') {
        const dark = weather === 'thunder' ? 0.45 : 0.72;
        const gray = (r * 0.35 + g * 0.45 + b * 0.2) * dark;
        r = r * 0.40 + gray * 0.60;
        g = g * 0.40 + gray * 0.60;
        b = b * 0.40 + (gray + 0.05) * 0.60;
      }

      const starAlpha = (weather === 'rain' || weather === 'thunder') ? 0 : Math.max(0, Math.min(1, (0.55 - d) * 2.0));
      let skyMult = (0.22 + 0.78 * d) * (weather === 'thunder' ? 0.56 : (weather === 'rain' ? 0.82 : 1.0));
      if (this._lightningFlash > 0) {
        const fl = Math.min(1, this._lightningFlash * 3.5);
        r = Math.min(1, r + fl * 0.45);
        g = Math.min(1, g + fl * 0.48);
        b = Math.min(1, b + fl * 0.55);
        skyMult = Math.min(1.25, skyMult + fl * 0.6);
      }
      return {
        rgb: [r, g, b],
        skyMult,
        starAlpha
      };
    }

    _bindChunkProgram(loc, vp, playerX, eyeY, playerZ, sky, fogStart, fogEnd, timeSec = 0, shimmer = 0) {
      const gl = this.gl;
      gl.useProgram(loc.prog);
      gl.uniformMatrix4fv(loc.uViewProj, false, vp);
      gl.uniform3f(loc.uCamPos, playerX, eyeY, playerZ);
      gl.uniform3f(loc.uFogColor, sky.rgb[0], sky.rgb[1], sky.rgb[2]);
      gl.uniform1f(loc.uFogStart, fogStart);
      gl.uniform1f(loc.uFogEnd, fogEnd);
      gl.uniform1f(loc.uSkyMult, sky.skyMult);
      if (loc.uTime) gl.uniform1f(loc.uTime, timeSec);
      if (loc.uShimmer) gl.uniform1f(loc.uShimmer, shimmer);
      if (loc.uBiomeTint) gl.uniform1f(loc.uBiomeTint, this.biomeTint ? 1.0 : 0.0);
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

    _drawBlobShadow(vp, bp, world, x, y, z, radius = 0.45) {
      if (!world) return;
      const bx = Math.floor(x);
      const bz = Math.floor(z);
      const startY = Math.floor(y + 0.1);
      let groundY = -999;
      for (let sy = startY; sy >= Math.max(0, startY - 6); sy--) {
        const id = world.getBlock(bx, sy, bz);
        if (id && BLOCKS[id] && BLOCKS[id].solid) {
          groundY = sy + 1;
          break;
        }
      }
      if (groundY < 0) return;
      const heightDiff = y - groundY;
      if (heightDiff < -0.2 || heightDiff > 6.0) return;
      const alpha = Math.max(0.06, 0.34 * (1 - heightDiff / 6.5));
      const scale = radius * (1.7 - Math.min(0.8, heightDiff * 0.12));
      this._drawColorBox(vp, bp, x, groundY + 0.015, z, scale, 0.016, scale, 0, 0.04, 0.04, 0.06, alpha);
    }

    _armorColorRgb(itemId) {
      if (!itemId) return null;
      if (itemId === 140 || itemId === 147) return [0.58, 0.35, 0.20];
      if (itemId === 144 || itemId === 150 || itemId === 151) return [0.28, 0.86, 0.84];
      if (itemId >= 306 && itemId <= 309) return [0.30, 0.26, 0.34];
      return [0.76, 0.78, 0.82];
    }

    _drawTexturedBox(vp, tex, uvRect, cx, y, cz, sx, sy, sz, yawRad, shade = 1.0) {
      const gl = this.gl;
      const il = this.itemLoc;
      const model = this._modelMat;
      const c = Math.cos(yawRad);
      const s = Math.sin(yawRad);
      model[0] = c * sx;  model[1] = 0;   model[2] = -s * sx; model[3] = 0;
      model[4] = 0;       model[5] = sy;  model[6] = 0;       model[7] = 0;
      model[8] = s * sz;  model[9] = 0;   model[10] = c * sz; model[11] = 0;
      model[12] = cx;     model[13] = y;  model[14] = cz;     model[15] = 1;
      const mvp = mulMat4(vp, model, this._mvpMat);
      gl.useProgram(il.prog);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.enableVertexAttribArray(il.aPos);
      gl.enableVertexAttribArray(il.aUv);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.unitTexBoxVbo);
      gl.vertexAttribPointer(il.aPos, 3, gl.FLOAT, false, 20, 0);
      gl.vertexAttribPointer(il.aUv, 2, gl.FLOAT, false, 20, 12);
      gl.uniform1i(il.uAtlas, 0);
      gl.uniform1f(il.uShade, shade);
      gl.uniformMatrix4fv(il.uMvp, false, mvp);
      gl.uniform4f(il.uUvRect, uvRect[0], uvRect[1], uvRect[2], uvRect[3]);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
      gl.disableVertexAttribArray(il.aPos);
      gl.disableVertexAttribArray(il.aUv);
    }

    _restoreBoxProgram(bp) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.useProgram(bp.prog);
      gl.enableVertexAttribArray(bp.aPos);
      if (bp.aShade >= 0) gl.enableVertexAttribArray(bp.aShade);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.playerVbo);
      gl.vertexAttribPointer(bp.aPos, 3, gl.FLOAT, false, 16, 0);
      if (bp.aShade >= 0) gl.vertexAttribPointer(bp.aShade, 1, gl.FLOAT, false, 16, 12);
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
      const sc = ent.baby ? 0.58 : 1.0;
      const legSwing = Math.sin(ent.walkPhase || 0) * 0.14 * sc;
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const useTex = this.entityTextures && ent.hurtTimer <= 0 && this.mobTex;
      const mUvs = this.mobAtlas?.mobUvs;
      const drawPart = (uvKey, cx, y, cz, sx, sy, sz, yawRad, pr, pg, pb) => {
        if (useTex && uvKey && mUvs && mUvs[uvKey]) {
          this._drawTexturedBox(vp, this.mobTex, mUvs[uvKey], cx, y, cz, sx, sy, sz, yawRad, 0.96);
          this._restoreBoxProgram(bp);
        } else {
          this._drawColorBox(vp, bp, cx, y, cz, sx, sy, sz, yawRad, pr, pg, pb, 1.0);
        }
      };

      if (ent.type === 'wither' || ent.model === 'wither') {
        const fy = ent.y + 0.4 + Math.sin((ent.walkPhase || 0) * 1.2) * 0.14;
        const dy = -yaw;
        drawPart('wither_body', ent.x, fy, ent.z, 0.44, 1.35, 0.62, dy, r, g, b);
        drawPart('wither_head', ent.x, fy + 1.35, ent.z, 0.56, 0.56, 0.56, dy, r, g, b);
        drawPart('wither_head', ent.x - sinY * 0.58, fy + 1.22, ent.z + cosY * 0.58, 0.38, 0.38, 0.38, dy, r, g, b);
        drawPart('wither_head', ent.x + sinY * 0.58, fy + 1.22, ent.z - cosY * 0.58, 0.38, 0.38, 0.38, dy, r, g, b);
        return;
      }
      if (ent.type === 'shulker' || ent.model === 'shulker') {
        const peek = 0.25 + Math.max(0, Math.sin((ent.walkPhase || 0) * 0.9)) * 0.25;
        drawPart('shulker_head', ent.x, ent.y + 0.15, ent.z, 0.62, 0.62, 0.62, -yaw, 0.96, 0.92, 0.72);
        drawPart('shulker_shell', ent.x, ent.y + peek, ent.z, 0.94, 0.75, 0.94, -yaw, r, g, b);
        return;
      }

      if (ent.model === 'ghast') {
        const fy = ent.y + Math.sin((ent.walkPhase || 0) * 0.5) * 0.16;
        drawPart('ghast_body', ent.x, fy, ent.z, 1.8, 1.8, 1.8, -yaw, r, g, b);
        for (let t = -1; t <= 1; t++) {
          this._drawColorBox(vp, bp, ent.x - sinY * t * 0.55, fy - 0.75, ent.z + cosY * t * 0.55, 0.18, 0.75, 0.18, -yaw, r * 0.85, g * 0.85, b * 0.85, 1.0);
        }
        return;
      }
      if (ent.model === 'blaze') {
        const fy = ent.y + 0.6 + Math.sin((ent.walkPhase || 0) * 1.4) * 0.12;
        drawPart('blaze_body', ent.x, fy + 0.5, ent.z, 0.46, 0.48, 0.46, -yaw, 0.98, 0.80, 0.18);
        for (let k = 0; k < 4; k++) {
          const ang = (ent.walkPhase || 0) * 1.6 + k * 1.57;
          this._drawColorBox(vp, bp, ent.x + Math.cos(ang) * 0.48, fy - 0.1, ent.z + Math.sin(ang) * 0.48, 0.14, 0.72, 0.14, -ang, 0.92, 0.55, 0.08, 1.0);
        }
        return;
      }
      if (ent.model === 'dragon') {
        const dy = -yaw;
        const flap = Math.sin(ent.walkPhase || 0) * 0.55;
        drawPart('dragon_body', ent.x, ent.y, ent.z, 2.8, 1.0, 1.1, dy, r, g, b);
        drawPart('dragon_body', ent.x + cosY * 1.8, ent.y + 0.35, ent.z + sinY * 1.8, 1.1, 0.75, 0.75, dy, r * 1.2, g * 1.2, b * 1.2);
        this._drawColorBox(vp, bp, ent.x - cosY * 2.1, ent.y + 0.15, ent.z - sinY * 2.1, 1.9, 0.45, 0.45, dy, r * 0.9, g * 0.9, b * 0.9, 1.0);
        const wOffX = -sinY * 1.9, wOffZ = cosY * 1.9;
        this._drawColorBox(vp, bp, ent.x + wOffX, ent.y + 0.4 + flap, ent.z + wOffZ, 1.4, 0.14, 2.4, dy, 0.25, 0.18, 0.32, 1.0);
        this._drawColorBox(vp, bp, ent.x - wOffX, ent.y + 0.4 + flap, ent.z - wOffZ, 1.4, 0.14, 2.4, dy, 0.25, 0.18, 0.32, 1.0);
        this._drawColorBox(vp, bp, ent.x + cosY * 2.25 - sinY * 0.2, ent.y + 0.75, ent.z + sinY * 2.25 + cosY * 0.2, 0.14, 0.14, 0.14, dy, 0.90, 0.28, 0.95, 1.0);
        this._drawColorBox(vp, bp, ent.x + cosY * 2.25 + sinY * 0.2, ent.y + 0.75, ent.z + sinY * 2.25 - cosY * 0.2, 0.14, 0.14, 0.14, dy, 0.90, 0.28, 0.95, 1.0);
        return;
      }

      if (ent.model === 'quad') {
        if (ent.type === 'chicken') {
          const drawY = -yaw;
          const bw = 0.36 * sc, bh = 0.34 * sc, bl = 0.48 * sc, lh = 0.24 * sc;
          drawPart('chicken_body', ent.x, ent.y + lh, ent.z, bl, bh, bw, drawY, r, g, b);
          const hx = ent.x + cosY * (bl * 0.45), hz = ent.z + sinY * (bl * 0.45);
          drawPart('chicken_head', hx, ent.y + lh + 0.14 * sc, hz, 0.24 * sc, 0.26 * sc, 0.24 * sc, drawY, r, g, b);
          this._drawColorBox(vp, bp, hx + cosY * 0.15 * sc, ent.y + lh + 0.20 * sc, hz + sinY * 0.15 * sc, 0.14 * sc, 0.08 * sc, 0.16 * sc, drawY, 0.95, 0.65, 0.14, 1.0);
          this._drawColorBox(vp, bp, hx + cosY * 0.14 * sc, ent.y + lh + 0.11 * sc, hz + sinY * 0.14 * sc, 0.10 * sc, 0.09 * sc, 0.09 * sc, drawY, 0.88, 0.16, 0.18, 1.0);
          const lxOff = -sinY * (0.10 * sc), lzOff = cosY * (0.10 * sc);
          this._drawColorBox(vp, bp, ent.x + lxOff, ent.y, ent.z + lzOff, 0.07 * sc, lh + legSwing * 0.3, 0.07 * sc, drawY, 0.94, 0.70, 0.18, 1.0);
          this._drawColorBox(vp, bp, ent.x - lxOff, ent.y, ent.z - lzOff, 0.07 * sc, lh - legSwing * 0.3, 0.07 * sc, drawY, 0.94, 0.70, 0.18, 1.0);
          return;
        }
        const isSpider = ent.type === 'spider';
        const isWolf = ent.type === 'wolf';
        const isCat = ent.type === 'cat';
        const isPig = ent.type === 'pig';
        const isCow = ent.type === 'cow';
        const isSheep = ent.type === 'sheep';
        const isHorse = ent.type === 'horse';
        const sitDrop = ((isWolf || isCat) && ent.sitting) ? 0.14 * sc : 0;
        const bodyH = (isHorse ? 0.56 : (isSpider ? 0.28 : (isCat ? 0.28 : (isWolf ? 0.38 : (isPig ? 0.44 : 0.52))))) * sc;
        const legH = Math.max(0.12, ((isHorse ? 0.68 : (isSpider ? 0.28 : (isCat ? 0.26 : (isWolf ? 0.34 : 0.42)))) * sc) - sitDrop);
        const bodyW = (isHorse ? 0.54 : (isSpider ? 0.66 : (isCat ? 0.32 : (isWolf ? 0.40 : (isSheep ? 0.60 : 0.54))))) * sc;
        const bodyLen = (isHorse ? 1.24 : (isSpider ? 0.86 : (isCat ? 0.66 : (isWolf ? 0.78 : 0.92)))) * sc;

        const drawY = -yaw;
        const qPrefix = isCow ? 'cow' : (isPig ? 'pig' : (isSheep ? 'sheep' : (isWolf ? 'wolf' : (isCat ? 'cat' : (isHorse ? 'horse' : null)))));
        drawPart(qPrefix ? `${qPrefix}_body` : null, ent.x, ent.y + legH, ent.z, bodyLen, bodyH, bodyW, drawY, r, g, b);

        if (isCow && ent.hurtTimer <= 0) {
          this._drawColorBox(vp, bp, ent.x + cosY * 0.08 * sc, ent.y + legH + bodyH - 0.06 * sc, ent.z + sinY * 0.08 * sc, 0.38 * sc, 0.10 * sc, 0.44 * sc, drawY, 0.92, 0.92, 0.92, 1.0);
        }
        if (isHorse) {
          // Neck + mane + saddle if saddled
          const nx = ent.x + cosY * (bodyLen * 0.42), nz = ent.z + sinY * (bodyLen * 0.42);
          this._drawColorBox(vp, bp, nx, ent.y + legH + bodyH * 0.55, nz, 0.30 * sc, 0.44 * sc, 0.28 * sc, drawY, r * 0.9, g * 0.9, b * 0.9, 1.0);
          this._drawColorBox(vp, bp, ent.x - cosY * (bodyLen * 0.55), ent.y + legH + 0.12 * sc, ent.z - sinY * (bodyLen * 0.55), 0.24 * sc, 0.36 * sc, 0.10 * sc, drawY, 0.18, 0.14, 0.12, 1.0);
          if (ent.saddled) {
            this._drawColorBox(vp, bp, ent.x, ent.y + legH + bodyH - 0.03 * sc, ent.z, 0.48 * sc, 0.08 * sc, bodyW + 0.05 * sc, drawY, 0.55, 0.27, 0.10, 1.0);
          }
        }
        if (isWolf || isCat) {
          // Tail & collar
          const tx = ent.x - cosY * (bodyLen * 0.55);
          const tz = ent.z - sinY * (bodyLen * 0.55);
          this._drawColorBox(vp, bp, tx, ent.y + legH + (isCat ? 0.20 : 0.14) * sc, tz, 0.32 * sc, 0.10 * sc, 0.10 * sc, drawY, r * 0.9, g * 0.9, b * 0.9, 1.0);
          if (ent.tamed) {
            const cx = ent.x + cosY * (bodyLen * 0.36);
            const cz = ent.z + sinY * (bodyLen * 0.36);
            this._drawColorBox(vp, bp, cx, ent.y + legH + 0.04 * sc, cz, 0.14 * sc, bodyH + 0.04 * sc, bodyW + 0.05 * sc, drawY, isCat ? 0.16 : 0.92, isCat ? 0.78 : 0.18, isCat ? 0.92 : 0.18, 1.0);
          }
        }

        // Head
        const hx = ent.x + cosY * (bodyLen * (isHorse ? 0.48 : 0.54));
        const hz = ent.z + sinY * (bodyLen * (isHorse ? 0.48 : 0.54));
        const headY = ent.y + legH + (isHorse ? bodyH + 0.24 : (isSpider ? 0.02 : (isCat ? 0.10 : 0.14))) * sc;
        const hr = (isSheep && ent.hurtTimer <= 0) ? 0.88 : r * 0.92;
        const hg = (isSheep && ent.hurtTimer <= 0) ? 0.76 : g * 0.92;
        const hb = (isSheep && ent.hurtTimer <= 0) ? 0.62 : b * 0.92;
        const hSize = (isCat ? 0.30 : (isWolf ? 0.36 : 0.42)) * sc;
        this._drawColorBox(vp, bp, hx, headY, hz, isHorse ? 0.56 * sc : hSize, hSize, isHorse ? 0.32 * sc : hSize, drawY, hr, hg, hb, 1.0);

        // Eyes & Snout / Ears
        const sx = hx + cosY * (hSize * 0.48);
        const sz = hz + sinY * (hSize * 0.48);
        const eyeSideX = -sinY * (0.11 * sc);
        const eyeSideZ = cosY * (0.11 * sc);
        if (isPig || isWolf || isCow) {
          const sr = isPig ? 0.96 : (isCow ? 0.78 : 0.82);
          const sg = isPig ? 0.62 : (isCow ? 0.68 : 0.80);
          const sb = isPig ? 0.72 : (isCow ? 0.62 : 0.76);
          this._drawColorBox(vp, bp, sx, headY + 0.06 * sc, sz, 0.18 * sc, 0.16 * sc, 0.22 * sc, drawY, sr, sg, sb, 1.0);
        }
        const er = isSpider ? 0.92 : (isCat ? 0.22 : 0.12);
        const eg = isCat ? 0.82 : 0.12;
        const eb = 0.14;
        this._drawColorBox(vp, bp, hx + cosY * (hSize * 0.44) + eyeSideX, headY + hSize * 0.55, hz + sinY * (hSize * 0.44) + eyeSideZ, 0.08 * sc, 0.07 * sc, 0.07 * sc, drawY, er, eg, eb, 1.0);
        this._drawColorBox(vp, bp, hx + cosY * (hSize * 0.44) - eyeSideX, headY + hSize * 0.55, hz + sinY * (hSize * 0.44) - eyeSideZ, 0.08 * sc, 0.07 * sc, 0.07 * sc, drawY, er, eg, eb, 1.0);
        if (isWolf || isCat) {
          this._drawColorBox(vp, bp, hx + eyeSideX * 1.1, headY + hSize, hz + eyeSideZ * 1.1, 0.09 * sc, 0.11 * sc, 0.09 * sc, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
          this._drawColorBox(vp, bp, hx - eyeSideX * 1.1, headY + hSize, hz - eyeSideZ * 1.1, 0.09 * sc, 0.11 * sc, 0.09 * sc, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
        }

        // 4 Legs
        const lxOff = -sinY * (bodyW * 0.34);
        const lzOff = cosY * (bodyW * 0.34);
        const fxOff = cosY * (bodyLen * 0.32);
        const fzOff = sinY * (bodyLen * 0.32);
        const legColR = isSheep ? 0.82 : r * 0.74;
        const legColG = isSheep ? 0.70 : g * 0.74;
        const legColB = isSheep ? 0.56 : b * 0.74;
        this._drawColorBox(vp, bp, ent.x + fxOff + lxOff, ent.y, ent.z + fzOff + lzOff, 0.14 * sc, legH + legSwing * 0.4, 0.14 * sc, drawY, legColR, legColG, legColB, 1.0);
        this._drawColorBox(vp, bp, ent.x + fxOff - lxOff, ent.y, ent.z + fzOff - lzOff, 0.14 * sc, legH - legSwing * 0.4, 0.14 * sc, drawY, legColR, legColG, legColB, 1.0);
        this._drawColorBox(vp, bp, ent.x - fxOff + lxOff, ent.y, ent.z - fzOff + lzOff, 0.14 * sc, legH - legSwing * 0.4, 0.14 * sc, drawY, legColR, legColG, legColB, 1.0);
        this._drawColorBox(vp, bp, ent.x - fxOff - lxOff, ent.y, ent.z - fzOff - lzOff, 0.14 * sc, legH + legSwing * 0.4, 0.14 * sc, drawY, legColR, legColG, legColB, 1.0);
      } else {
        // Humanoid (Remote Player, Zombie, Skeleton, Creeper, Villager)
        const isCreeper = ent.type === 'creeper';
        const isSkeleton = ent.type === 'skeleton' || ent.type === 'wither_skeleton';
        const isWither = ent.type === 'wither_skeleton';
        const isEnderman = ent.type === 'enderman';
        const isPiglin = ent.type === 'piglin';
        const isZombie = ent.type === 'zombie';
        const isVillager = ent.type === 'villager';
        const drawY = -yaw;
        const hScale = isEnderman ? 1.38 : (isWither ? 1.15 : 1.0);
        const lxOff = -sinY * 0.14;
        const lzOff = cosY * 0.14;
        const limbW = (isSkeleton || isEnderman) ? 0.14 : 0.24;

        // Legs (Creeper has 4 compact feet)
        if (isCreeper) {
          this._drawColorBox(vp, bp, ent.x + cosY * 0.15 + lxOff, ent.y, ent.z + sinY * 0.15 + lzOff, 0.20, 0.44 + legSwing * 0.5, 0.20, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
          this._drawColorBox(vp, bp, ent.x + cosY * 0.15 - lxOff, ent.y, ent.z + sinY * 0.15 - lzOff, 0.20, 0.44 - legSwing * 0.5, 0.20, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
          this._drawColorBox(vp, bp, ent.x - cosY * 0.15 + lxOff, ent.y, ent.z - sinY * 0.15 + lzOff, 0.20, 0.44 - legSwing * 0.5, 0.20, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
          this._drawColorBox(vp, bp, ent.x - cosY * 0.15 - lxOff, ent.y, ent.z - sinY * 0.15 - lzOff, 0.20, 0.44 + legSwing * 0.5, 0.20, drawY, r * 0.8, g * 0.8, b * 0.8, 1.0);
          drawPart('creeper_body', ent.x, ent.y + 0.44, ent.z, 0.28, 0.80, 0.46, drawY, r, g, b);
          drawPart('creeper_head', ent.x, ent.y + 1.24, ent.z, 0.44, 0.44, 0.44, drawY, r, g, b);
        } else {
          // Humanoid (Remote Player, Local F5 Avatar, Zombie, Skeleton, Piglin, Enderman, Villager)
          const isPlayer = !ent.type && (ent.kind === 'player' || !ent.kind);
          const skinPal = isPlayer
            ? ((ent.skinId === 'custom' && this._customSkinPalette) ? this._customSkinPalette : (SKIN_PRESETS[ent.skinId] || null))
            : null;
          const hurt = ent.hurtTimer > 0;
          const legCol = hurt ? [0.98, 0.28, 0.28] : (skinPal ? skinPal.pants : [r * 0.65, g * 0.65, b * 0.78]);
          const shirtCol = hurt ? [0.98, 0.28, 0.28] : (skinPal ? skinPal.shirt : [r, g, b]);
          const headCol = hurt ? [0.98, 0.28, 0.28] : (skinPal ? skinPal.skin : null);
          const armCol = isZombie && !hurt ? [0.32, 0.66, 0.34] : (skinPal ? skinPal.skin : [r * 0.9, g * 0.9, b * 0.9]);
          const hPrefix = isWither ? 'wither_skel' : (isSkeleton ? 'skeleton' : (isZombie ? 'zombie' : (isEnderman ? 'enderman' : (isPiglin ? 'piglin' : (isVillager ? 'villager' : null)))));
          const armXOff = -sinY * 0.36;
          const armZOff = cosY * 0.36;
          const armFwd = (isZombie || isSkeleton) ? 0.22 : 0;

          if (isPlayer && useTex) {
            const pTex = this._getSkinTexture(ent.skinId || 'classic');
            const pHead = [0.125, 0.125, 0.25, 0.25];
            const pBody = [0.3125, 0.3125, 0.4375, 0.50];
            const pArm  = [0.6875, 0.3125, 0.75, 0.50];
            const pLeg  = [0.0625, 0.3125, 0.125, 0.50];
            this._drawTexturedBox(vp, pTex, pLeg, ent.x + lxOff, ent.y, ent.z + lzOff, limbW, 0.68 + legSwing, limbW, drawY, 0.95);
            this._drawTexturedBox(vp, pTex, pLeg, ent.x - lxOff, ent.y, ent.z - lzOff, limbW, 0.68 - legSwing, limbW, drawY, 0.95);
            this._drawTexturedBox(vp, pTex, pBody, ent.x, ent.y + 0.68, ent.z, 0.28, 0.66, 0.50, drawY, 1.0);
            this._drawTexturedBox(vp, pTex, pArm, ent.x + armXOff, ent.y + 0.72, ent.z + armZOff, limbW, 0.60, limbW, drawY, 0.96);
            this._drawTexturedBox(vp, pTex, pArm, ent.x - armXOff, ent.y + 0.72, ent.z - armZOff, limbW, 0.60, limbW, drawY, 0.96);
            this._drawTexturedBox(vp, pTex, pHead, ent.x, ent.y + 1.34, ent.z, 0.44, 0.44, 0.44, drawY, 1.0);
            this._restoreBoxProgram(bp);
          } else {
            this._drawColorBox(vp, bp, ent.x + lxOff, ent.y, ent.z + lzOff, limbW, 0.68 * hScale + legSwing, limbW, drawY, legCol[0], legCol[1], legCol[2], 1.0);
            this._drawColorBox(vp, bp, ent.x - lxOff, ent.y, ent.z - lzOff, limbW, 0.68 * hScale - legSwing, limbW, drawY, legCol[0], legCol[1], legCol[2], 1.0);
            drawPart(hPrefix ? `${hPrefix}_body` : null, ent.x, ent.y + 0.68 * hScale, ent.z, isSkeleton ? 0.22 : 0.28, 0.66 * hScale, 0.50, drawY, shirtCol[0], shirtCol[1], shirtCol[2]);
            this._drawColorBox(vp, bp, ent.x + armXOff + cosY * armFwd, ent.y + (armFwd ? 1.05 : 0.72) * hScale, ent.z + armZOff + sinY * armFwd, armFwd ? 0.56 : limbW, armFwd ? limbW : 0.60 * hScale, limbW, drawY, armCol[0], armCol[1], armCol[2], 1.0);
            this._drawColorBox(vp, bp, ent.x - armXOff + cosY * armFwd, ent.y + (armFwd ? 1.05 : 0.72) * hScale, ent.z - armZOff + sinY * armFwd, armFwd ? 0.56 : limbW, armFwd ? limbW : 0.60 * hScale, limbW, drawY, armCol[0], armCol[1], armCol[2], 1.0);
            const hr = hurt ? 0.98 : (headCol ? headCol[0] : (isEnderman ? 0.10 : (isWither ? 0.18 : (isZombie ? 0.32 : (isSkeleton ? 0.88 : (isPiglin ? 0.90 : (isVillager ? 0.84 : 0.88)))))));
            const hg = hurt ? 0.28 : (headCol ? headCol[1] : (isEnderman ? 0.10 : (isWither ? 0.18 : (isZombie ? 0.68 : (isSkeleton ? 0.88 : (isPiglin ? 0.62 : (isVillager ? 0.64 : 0.72)))))));
            const hb = hurt ? 0.28 : (headCol ? headCol[2] : (isEnderman ? 0.16 : (isWither ? 0.20 : (isZombie ? 0.34 : (isSkeleton ? 0.84 : (isPiglin ? 0.56 : (isVillager ? 0.50 : 0.56)))))));
            drawPart(hPrefix ? `${hPrefix}_head` : null, ent.x, ent.y + 1.34 * hScale, ent.z, 0.44, isVillager ? 0.50 : 0.44, 0.44, drawY, hr, hg, hb);
            if (!useTex || !hPrefix) {
              if (skinPal && !hurt) this._drawColorBox(vp, bp, ent.x, ent.y + 1.66 * hScale, ent.z, 0.46, 0.14, 0.46, drawY, skinPal.hair[0], skinPal.hair[1], skinPal.hair[2], 1.0);
              const er = isEnderman ? 0.88 : 0.1, eg = isEnderman ? 0.22 : 0.1, eb = isEnderman ? 0.95 : 0.12;
              this._drawColorBox(vp, bp, ent.x + cosY * 0.21 + lxOff * 0.75, ent.y + 1.34 * hScale + 0.20, ent.z + sinY * 0.21 + lzOff * 0.75, 0.05, 0.08, 0.08, drawY, er, eg, eb, 1.0);
              this._drawColorBox(vp, bp, ent.x + cosY * 0.21 - lxOff * 0.75, ent.y + 1.34 * hScale + 0.20, ent.z + sinY * 0.21 - lzOff * 0.75, 0.05, 0.08, 0.08, drawY, er, eg, eb, 1.0);
            }
          }
          if (isVillager && !hurt) {
            this._drawColorBox(vp, bp, ent.x + cosY * 0.24, ent.y + 1.34, ent.z + sinY * 0.24, 0.12, 0.18, 0.12, drawY, 0.76, 0.56, 0.42, 1.0);
          }

          // Armor, Held Item & Offhand Shield Overlays for Players
          const armor = ent.armorIds;
          if (armor && !hurt) {
            const hc = this._armorColorRgb(armor[0]);
            if (hc) this._drawColorBox(vp, bp, ent.x, ent.y + 1.54 * hScale, ent.z, 0.48, 0.26, 0.48, drawY, hc[0], hc[1], hc[2], 1.0);
            const cc = this._armorColorRgb(armor[1]);
            if (cc) this._drawColorBox(vp, bp, ent.x, ent.y + 0.72 * hScale, ent.z, 0.32, 0.62 * hScale, 0.54, drawY, cc[0], cc[1], cc[2], 1.0);
            const lc = this._armorColorRgb(armor[2]);
            if (lc) {
              this._drawColorBox(vp, bp, ent.x + lxOff, ent.y + 0.32, ent.z + lzOff, 0.27, 0.38, 0.27, drawY, lc[0], lc[1], lc[2], 1.0);
              this._drawColorBox(vp, bp, ent.x - lxOff, ent.y + 0.32, ent.z - lzOff, 0.27, 0.38, 0.27, drawY, lc[0], lc[1], lc[2], 1.0);
            }
            const fc = this._armorColorRgb(armor[3]);
            if (fc) {
              this._drawColorBox(vp, bp, ent.x + lxOff, ent.y, ent.z + lzOff, 0.28, 0.22, 0.28, drawY, fc[0], fc[1], fc[2], 1.0);
              this._drawColorBox(vp, bp, ent.x - lxOff, ent.y, ent.z - lzOff, 0.28, 0.22, 0.28, drawY, fc[0], fc[1], fc[2], 1.0);
            }
          }
          if (ent.heldId > 0) {
            const isBlock = Boolean(BLOCKS[ent.heldId]);
            const hx = ent.x - armXOff + cosY * 0.26, hy = ent.y + 0.78 * hScale, hz = ent.z - armZOff + sinY * 0.26;
            const iuv = this.atlas?.itemUvs?.[ent.heldId];
            if (!isBlock && useTex && iuv && this.itemIconsTex) {
              this._drawTexturedBox(vp, this.itemIconsTex, iuv, hx, hy, hz, 0.38, 0.38, 0.06, drawY, 1.0);
              this._restoreBoxProgram(bp);
            } else {
              const hCol = isBlock ? [0.76, 0.64, 0.42] : (ITEMS[ent.heldId]?.tier >= 5 ? [0.34, 0.29, 0.38] : (ITEMS[ent.heldId]?.tier >= 4 ? [0.30, 0.90, 0.88] : [0.84, 0.86, 0.90]));
              this._drawColorBox(vp, bp, hx, hy, hz, isBlock ? 0.24 : 0.42, isBlock ? 0.24 : 0.10, isBlock ? 0.24 : 0.10, drawY, hCol[0], hCol[1], hCol[2], 1.0);
            }
          }
          if (ent.offhandId === 152) {
            const blkOff = ent.blocking ? 0.26 : 0.08;
            this._drawColorBox(vp, bp, ent.x + armXOff + cosY * blkOff, ent.y + 0.84 * hScale, ent.z + armZOff + sinY * blkOff, 0.08, 0.44, 0.30, drawY, 0.62, 0.42, 0.22, 1.0);
          }
        }
      }
    }

    _drawHeldViewmodel(w, h, handState, skyMult) {
      if (!handState) return;
      const gl = this.gl;
      const aspect = w / Math.max(1, h);
      const vmProj = fillPerspectiveMat4(this._vmProjMat, (56 * Math.PI) / 180, aspect, 0.05, 8);
      const bob = Math.sin(handState.walkBob || 0) * ((handState.moveSpeed || 0) > 0.2 ? 0.032 : 0);
      const sw = Math.sin((handState.swing || 0) * Math.PI);
      const bowPull = handState.bowCharge || 0;
      const bowVib = bowPull >= 0.95 ? (Math.sin(performance.now() * 0.08) * 0.008) : 0;
      const hx = 0.46 - sw * 0.22 - bowPull * 0.05 + bowVib;
      const hy = -0.36 + bob - sw * 0.14 + bowPull * 0.06;
      const hz = -0.78 - sw * 0.20 + bowPull * 0.18;
      const heldId = handState.heldId || 0;

      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);

      if (heldId > 0 && BLOCKS[heldId]) {
        const b = BLOCKS[heldId];
        const uv = this.atlas.uvs[b.side || b.top] || this.atlas.uvs.stone;
        const il = this.itemLoc;
        const model = this._modelMat;
        const yaw = -0.45 - sw * 0.6;
        const c = Math.cos(yaw) * 0.26;
        const s = Math.sin(yaw) * 0.26;
        model[0] = c;   model[1] = 0;    model[2] = -s;  model[3] = 0;
        model[4] = 0;   model[5] = 0.26; model[6] = 0;   model[7] = 0;
        model[8] = s;   model[9] = 0;    model[10] = c;  model[11] = 0;
        model[12] = hx; model[13] = hy + 0.08; model[14] = hz; model[15] = 1;
        const mvp = mulMat4(vmProj, model, this._mvpMat);
        gl.useProgram(il.prog);
        gl.bindTexture(gl.TEXTURE_2D, this.tex);
        gl.enableVertexAttribArray(il.aPos);
        gl.enableVertexAttribArray(il.aUv);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.itemCubeVbo);
        gl.vertexAttribPointer(il.aPos, 3, gl.FLOAT, false, 20, 0);
        gl.vertexAttribPointer(il.aUv, 2, gl.FLOAT, false, 20, 12);
        gl.uniform1i(il.uAtlas, 0);
        gl.uniform1f(il.uShade, Math.max(0.45, skyMult));
        gl.uniformMatrix4fv(il.uMvp, false, mvp);
        gl.uniform4f(il.uUvRect, uv[0], uv[1], uv[2], uv[3]);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
        gl.disableVertexAttribArray(il.aPos);
        gl.disableVertexAttribArray(il.aUv);
      } else if (heldId > 0 && this.entityTextures && this.itemIconsTex && this.atlas?.itemUvs?.[heldId]) {
        const uv = this.atlas.itemUvs[heldId];
        const yaw = -0.35 - sw * 0.72 - (heldId === 134 ? bowPull * 0.22 : 0);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        this._drawTexturedBox(vmProj, this.itemIconsTex, uv, hx, hy - 0.12, hz, 0.38, 0.38, 0.045, yaw, Math.max(0.55, skyMult));
        gl.disable(gl.BLEND);
      } else {
        const bp = this.boxLoc;
        gl.useProgram(bp.prog);
        gl.enableVertexAttribArray(bp.aPos);
        if (bp.aShade >= 0) gl.enableVertexAttribArray(bp.aShade);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.playerVbo);
        gl.vertexAttribPointer(bp.aPos, 3, gl.FLOAT, false, 16, 0);
        if (bp.aShade >= 0) gl.vertexAttribPointer(bp.aShade, 1, gl.FLOAT, false, 16, 12);

        if (heldId === 0) {
          this._drawColorBox(vmProj, bp, hx + 0.05, hy - 0.14, hz, 0.17, 0.42, 0.17, -0.35 - sw * 0.7, 0.86, 0.66, 0.49, 1.0);
        } else {
          const def = ITEMS ? ITEMS[heldId] : null;
          const tierCols = { 1: [0.72, 0.54, 0.32], 2: [0.62, 0.65, 0.70], 3: [0.88, 0.90, 0.94], 4: [0.30, 0.90, 0.88], 5: [0.34, 0.29, 0.38] };
          const tc = tierCols[def?.tier] || [0.84, 0.86, 0.90];
          const yaw = -0.32 - sw * 0.75;
          if (def?.tool === 'sword' || def?.tool === 'pickaxe' || def?.tool === 'axe' || def?.tool === 'shovel' || def?.tool === 'hoe') {
            this._drawColorBox(vmProj, bp, hx, hy - 0.12, hz, 0.06, 0.32, 0.06, yaw, 0.56, 0.37, 0.18, 1.0);
            const headW = def.tool === 'pickaxe' ? 0.28 : (def.tool === 'sword' ? 0.08 : 0.16);
            const headH = def.tool === 'sword' ? 0.34 : 0.10;
            this._drawColorBox(vmProj, bp, hx - sw * 0.04, hy + 0.18, hz - 0.02, headW, headH, 0.06, yaw, tc[0], tc[1], tc[2], 1.0);
          } else if (heldId === 134) {
            this._drawColorBox(vmProj, bp, hx, hy - 0.04, hz, 0.07, 0.42, 0.07, yaw - bowPull * 0.22, 0.58, 0.38, 0.20, 1.0);
            this._drawColorBox(vmProj, bp, hx + 0.02, hy + 0.06, hz - 0.14 + bowPull * 0.12, 0.04, 0.04, 0.34, yaw, 0.88, 0.88, 0.82, 1.0);
          } else {
            const c = def?.food ? [0.86, 0.30, 0.25] : tc;
            this._drawColorBox(vmProj, bp, hx, hy, hz, 0.18, 0.22, 0.08, yaw, c[0], c[1], c[2], 1.0);
          }
        }
        gl.disableVertexAttribArray(bp.aPos);
        if (bp.aShade >= 0) gl.disableVertexAttribArray(bp.aShade);
      }

      // Offhand Shield 3D model
      if (handState.offhandId === 152) {
        const bp = this.boxLoc;
        const coolOff = (handState.shieldCooldown || 0) * 0.22;
        const blk = handState.blocking && !(handState.shieldCooldown > 0.05);
        const bx = blk ? -0.22 : -0.52;
        const by = (blk ? -0.14 : -0.34 + bob) - coolOff;
        const bz = blk ? -0.56 : -0.76;
        gl.useProgram(bp.prog);
        gl.enableVertexAttribArray(bp.aPos);
        if (bp.aShade >= 0) gl.enableVertexAttribArray(bp.aShade);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.playerVbo);
        gl.vertexAttribPointer(bp.aPos, 3, gl.FLOAT, false, 16, 0);
        if (bp.aShade >= 0) gl.vertexAttribPointer(bp.aShade, 1, gl.FLOAT, false, 16, 12);
        this._drawColorBox(vmProj, bp, bx, by, bz, 0.24, 0.36, 0.05, blk ? 0.08 : 0.32, 0.62, 0.42, 0.22, 1.0);
        this._drawColorBox(vmProj, bp, bx, by + 0.14, bz + 0.02, 0.09, 0.10, 0.05, blk ? 0.08 : 0.32, 0.85, 0.88, 0.92, 1.0);
        gl.disableVertexAttribArray(bp.aPos);
        if (bp.aShade >= 0) gl.disableVertexAttribArray(bp.aShade);
      }
      gl.enable(gl.CULL_FACE);
    }

    render(world, player, renderDist, hit, remotePlayers, mineState, mobsList, dropsList, particlesList, projectilesList, handState = null) {
      const gl = this.gl;
      const w = this.canvas.width;
      const h = this.canvas.height;
      gl.viewport(0, 0, w, h);

      const nowMs = performance.now();
      const timeSec = nowMs * 0.001;
      const dtWeather = this._lastWeatherTs > 0 ? Math.min(0.1, (nowMs - this._lastWeatherTs) / 1000) : 0.016;
      this._lastWeatherTs = nowMs;
      if (this._lightningFlash > 0) this._lightningFlash = Math.max(0, this._lightningFlash - dtWeather);
      if (world.weather === 'thunder' && world.dimension === 'overworld') {
        this._lightningTimer -= dtWeather;
        if (this._lightningTimer <= 0) {
          this._lightningTimer = 4.5 + Math.random() * 7.5;
          this._lightningFlash = 0.28;
          this._lightningX = player.x + (Math.random() - 0.5) * 44;
          this._lightningZ = player.z + (Math.random() - 0.5) * 44;
          handState?.onLightning?.();
        }
      }

      const sky = this.computeSkyColor(world.dayTime, world.dimension, world.weather || 'clear');
      if (handState?.nightVision) sky.skyMult = Math.max(sky.skyMult, 1.0);
      gl.clearColor(sky.rgb[0], sky.rgb[1], sky.rgb[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);

      const dir = player.getLookDir();
      const eyeY = player.y + player.eyeHeight + (Math.sin(player.walkBobPhase || 0) * (player.moveSpeedNow > 0.2 ? 0.035 : 0));
      const farPlane = Math.max(96, renderDist * 16 + 32);
      const camMode = handState?.cameraMode | 0;
      let camX = player.x;
      let camY = eyeY;
      let camZ = player.z;
      let lookX = player.x + dir.x;
      let lookY = eyeY + dir.y;
      let lookZ = player.z + dir.z;
      if (camMode === 1 || camMode === 2) {
        const sign = camMode === 1 ? -1 : 1;
        const rdx = dir.x * sign;
        const rdy = dir.y * sign + 0.15;
        const rdz = dir.z * sign;
        let pullDist = 3.5;
        if (typeof world.raycast === 'function') {
          const rHit = world.raycast(player.x, eyeY, player.z, rdx, rdy, rdz, 3.6, false);
          if (rHit && rHit.hit) {
            const hd = Math.hypot((rHit.x + 0.5) - player.x, (rHit.y + 0.5) - eyeY, (rHit.z + 0.5) - player.z);
            pullDist = Math.max(0.65, hd - 0.45);
          }
        }
        camX = player.x + rdx * pullDist;
        camY = eyeY + rdy * pullDist;
        camZ = player.z + rdz * pullDist;
        lookX = player.x;
        lookY = eyeY - 0.15;
        lookZ = player.z;
      }
      fillPerspectiveMat4(this._projMat, (this.fov * Math.PI) / 180, w / Math.max(1, h), 0.08, farPlane);
      fillLookAtMat4(this._viewMat, camX, camY, camZ, lookX, lookY, lookZ, player.hurtTilt || 0);
      const vp = mulMat4(this._projMat, this._viewMat, this._vpMat);
      this._extractFrustum(vp);

      // Stars, Sun, Moon & Drifting Clouds sky pass
      const bp = this.boxLoc;
      if (world.dimension !== 'nether') {
        gl.useProgram(bp.prog);
        gl.enableVertexAttribArray(bp.aPos);
        if (bp.aShade >= 0) gl.enableVertexAttribArray(bp.aShade);
        gl.depthMask(false);

        if (sky.starAlpha > 0.04) {
          gl.bindBuffer(gl.ARRAY_BUFFER, this.starsVbo);
          gl.vertexAttribPointer(bp.aPos, 3, gl.FLOAT, false, 16, 0);
          if (bp.aShade >= 0) gl.vertexAttribPointer(bp.aShade, 1, gl.FLOAT, false, 16, 12);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          const sr = Math.max(40, farPlane * 0.65);
          const m = this._modelMat;
          m.fill(0);
          m[0] = sr; m[5] = sr; m[10] = sr; m[15] = 1;
          m[12] = player.x; m[13] = eyeY; m[14] = player.z;
          mulMat4(vp, m, this._mvpMat);
          gl.uniformMatrix4fv(bp.uMvp, false, this._mvpMat);
          gl.uniform4f(bp.uColor, 0.95, 0.97, 1.0, sky.starAlpha);
          gl.drawArrays(gl.TRIANGLES, 0, this.starsCount);
          gl.disable(gl.BLEND);
        }

        if (world.dimension === 'overworld') {
          gl.bindBuffer(gl.ARRAY_BUFFER, this.playerVbo);
          gl.vertexAttribPointer(bp.aPos, 3, gl.FLOAT, false, 16, 0);
          if (bp.aShade >= 0) gl.vertexAttribPointer(bp.aShade, 1, gl.FLOAT, false, 16, 12);
          const orbit = (((world.dayTime % 24000) + 24000) % 24000) / 24000 * 6.28318;
          const skyDist = Math.max(60, farPlane * 0.72);
          const sunX = player.x + Math.cos(orbit) * skyDist;
          const sunY = eyeY + Math.sin(orbit) * skyDist;
          this._drawColorBox(vp, bp, sunX, sunY, player.z, 7.5, 7.5, 7.5, 0, 1.0, 0.94, 0.65, 1.0);
          const moonX = player.x - Math.cos(orbit) * skyDist;
          const moonY = eyeY - Math.sin(orbit) * skyDist;
          this._drawColorBox(vp, bp, moonX, moonY, player.z, 5.5, 5.5, 5.5, 0, 0.85, 0.90, 1.0, 1.0);

          if (this.clouds) {
            gl.depthMask(true);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudsVbo);
            gl.vertexAttribPointer(bp.aPos, 3, gl.FLOAT, false, 16, 0);
            if (bp.aShade >= 0) gl.vertexAttribPointer(bp.aShade, 1, gl.FLOAT, false, 16, 12);
            const m = this._modelMat;
            m.fill(0);
            m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1;
            m[12] = Math.round(player.x / 96) * 96 - ((timeSec * 1.6) % 96);
            m[13] = 92;
            m[14] = Math.round(player.z / 96) * 96;
            mulMat4(vp, m, this._mvpMat);
            gl.uniformMatrix4fv(bp.uMvp, false, this._mvpMat);
            const cr = Math.min(1.0, 0.35 + sky.skyMult * 0.68);
            gl.uniform4f(bp.uColor, cr, cr, Math.min(1.0, cr + 0.03), 0.78);
            gl.drawArrays(gl.TRIANGLES, 0, this.cloudsCount);
            gl.disable(gl.BLEND);
          }
        }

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
      this._bindChunkProgram(cLoc, vp, player.x, eyeY, player.z, sky, fogStart, fogEnd, timeSec, 0.0);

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
      if (cLoc.uShimmer) gl.uniform1f(cLoc.uShimmer, 1.0);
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
          const b = BLOCKS[d.itemId] || null;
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

      if (camMode !== 0) {
        const av = this._localAvatar;
        av.x = player.x;
        av.y = player.y;
        av.z = player.z;
        av.yaw = ((player.yaw || 0) - 90) * Math.PI / 180;
        av.pitch = player.pitch || 0;
        av.walkPhase = player.walkBobPhase || 0;
        av.hurtTimer = player.hurtTimer || 0;
        av.skinId = handState?.skinId || 'classic';
        av.armorIds = handState?.armorIds || null;
        av.heldId = handState?.heldId || 0;
        av.offhandId = handState?.offhandId || 0;
        av.blocking = Boolean(handState?.blocking);
        this._drawArticulatedEntity(vp, bp, av);
      }

      if (this.blobShadows) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        if (camMode !== 0) {
          this._drawBlobShadow(vp, bp, world, player.x, player.y, player.z, 0.42);
        }
        if (remotePlayers && remotePlayers.size > 0) {
          for (const rp of remotePlayers.values()) {
            if (rp.kind !== 'item') this._drawBlobShadow(vp, bp, world, rp.x, rp.y, rp.z, 0.42);
          }
        }
        if (mobsList && mobsList.length > 0) {
          for (let i = 0; i < mobsList.length; i++) {
            const m = mobsList[i];
            if (m.dead) continue;
            const rad = m.type === 'ender_dragon' ? 1.6 : (m.type === 'ghast' ? 0.9 : (m.type === 'horse' ? 0.65 : 0.42));
            this._drawBlobShadow(vp, bp, world, m.x, m.y, m.z, rad);
          }
        }
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }

      if (dropsList && dropsList.length > 0) {
        for (let i = 0; i < dropsList.length; i++) {
          const d = dropsList[i];
          if (BLOCKS[d.itemId]) continue;
          const ang = (d.age || 0) * 2.4;
          const bob = Math.sin((d.age || 0) * 3.5) * 0.07;
          const iuv = this.entityTextures && this.itemIconsTex ? this.atlas?.itemUvs?.[d.itemId] : null;
          if (iuv) {
            this._drawTexturedBox(vp, this.itemIconsTex, iuv, d.x, d.y + 0.05 + bob, d.z, 0.26, 0.26, 0.05, ang, sky.skyMult);
            this._restoreBoxProgram(bp);
          } else {
            const col = d.itemId === 104 ? [0.35, 0.95, 0.92]
              : (d.itemId === 102 ? [0.22, 0.24, 0.28]
              : (d.itemId === 121 || d.itemId === 124 ? [0.88, 0.24, 0.24]
              : (d.itemId === 122 || d.itemId === 123 ? [0.95, 0.62, 0.70]
              : [0.85, 0.86, 0.90])));
            this._drawColorBox(vp, bp, d.x, d.y + 0.1 + bob, d.z, 0.24, 0.24, 0.10, ang, col[0], col[1], col[2], 1.0);
          }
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

      // Pooled Rain / Thunder / Snow Weather Particles & Lightning Bolt (Zero per-frame GC)
      if (this.weatherFx && (world.weather === 'rain' || world.weather === 'thunder') && world.dimension !== 'nether') {
        const isSnow = (typeof world.getBiome === 'function' && world.getBiome(Math.floor(player.x), Math.floor(player.z)) === 'taiga') || player.y >= 56;
        const isThunder = world.weather === 'thunder';
        const fallSpeed = isSnow ? 3.2 : (isThunder ? 21.0 : 16.0);
        const pw = isSnow ? 0.14 : 0.04;
        const ph = isSnow ? 0.14 : 0.55;
        const pts = this._rainPts;
        for (let i = 0; i < 72; i++) {
          const idx = i * 3;
          pts[idx + 1] -= fallSpeed * dtWeather;
          if (pts[idx + 1] < -2) {
            pts[idx] = (Math.random() - 0.5) * 20;
            pts[idx + 1] = 10 + Math.random() * 4;
            pts[idx + 2] = (Math.random() - 0.5) * 20;
          }
          this._drawColorBox(
            vp, bp,
            player.x + pts[idx], eyeY + pts[idx + 1] - 2, player.z + pts[idx + 2],
            pw, ph, pw, 0,
            isSnow ? 0.95 : 0.55, isSnow ? 0.97 : 0.76, 1.0, 0.85
          );
        }
        if (this._lightningFlash > 0.1) {
          this._drawColorBox(vp, bp, this._lightningX, eyeY - 10, this._lightningZ, 0.45, 42, 0.45, 0, 0.92, 0.96, 1.0, 0.95);
        }
      }

      // Player Boat / Minecart / Horse mount under feet
      if (handState?.inBoat) {
        const by = -((player.yaw || 0) * Math.PI) / 180;
        this._drawColorBox(vp, bp, player.x, player.y - 0.15, player.z, 0.95, 0.28, 1.45, by, 0.64, 0.44, 0.24, 1.0);
      } else if (handState?.inMinecart) {
        const by = -((player.yaw || 0) * Math.PI) / 180;
        this._drawColorBox(vp, bp, player.x, player.y - 0.05, player.z, 0.92, 0.48, 1.15, by, 0.42, 0.46, 0.52, 1.0);
      } else if (handState?.ridingHorse) {
        const by = -((player.yaw || 0) * Math.PI) / 180;
        this._drawColorBox(vp, bp, player.x, player.y - 0.58, player.z, 0.54, 0.52, 1.24, by, 0.61, 0.40, 0.23, 1.0);
      }

      // Fishing Bobber & Curved 3D Line
      if (handState?.bobber) {
        const fb = handState.bobber;
        this._drawColorBox(vp, bp, fb.x, fb.y, fb.z, 0.16, 0.18, 0.16, 0, fb.bite ? 0.98 : 0.92, fb.bite ? 0.92 : 0.22, 0.22, 1.0);
        const sx = player.x + dir.x * 0.45 - dir.z * 0.28;
        const sy = eyeY - 0.18;
        const sz = player.z + dir.z * 0.45 + dir.x * 0.28;
        const lv = this._lineVerts;
        for (let s = 0; s < 8; s++) {
          const u = s / 7;
          lv[s * 3] = sx + (fb.x - sx) * u;
          lv[s * 3 + 1] = sy + (fb.y + 0.1 - sy) * u - Math.sin(u * Math.PI) * 0.25;
          lv[s * 3 + 2] = sz + (fb.z - sz) * u;
        }
        if (bp.aShade >= 0) {
          gl.disableVertexAttribArray(bp.aShade);
          gl.vertexAttrib1f(bp.aShade, 1.0);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, this.selVbo);
        gl.bufferData(gl.ARRAY_BUFFER, lv, gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(bp.aPos, 3, gl.FLOAT, false, 12, 0);
        gl.uniformMatrix4fv(bp.uMvp, false, vp);
        gl.uniform4f(bp.uColor, 0.92, 0.94, 0.96, 1.0);
        gl.drawArrays(gl.LINE_STRIP, 0, 8);
        this._restoreBoxProgram(bp);
      }

      // 3D In-World Sign Text Boards
      if (this.signText && handState?.signs && world) {
        for (const [sKey, sTxt] of Object.entries(handState.signs)) {
          if (!sTxt) continue;
          const parts = sKey.split(',');
          const sx = parts[0] | 0, sy = parts[1] | 0, sz = parts[2] | 0;
          if ((sx - player.x) ** 2 + (sz - player.z) ** 2 > 196) continue;
          if (world.getBlock(sx, sy, sz) !== 76) continue;
          const sDir = world.getMeta(sx, sy, sz) & 3;
          const rotY = (sDir === 0 || sDir === 2) ? 0 : Math.PI * 0.5;
          const stex = this._getSignTexture(sTxt);
          this._drawTexturedBox(vp, stex, [0, 0, 1, 1], sx + 0.5, sy + 0.54, sz + 0.5, 0.80, 0.40, 0.16, rotY, sky.skyMult);
          this._restoreBoxProgram(bp);
        }
      }

      // Primed TNT blinking entities
      if (handState?.primedTnt && handState.primedTnt.length > 0) {
        for (let i = 0; i < handState.primedTnt.length; i++) {
          const t = handState.primedTnt[i];
          const flash = Math.floor(t.fuse * 8) % 2 === 0;
          this._drawColorBox(vp, bp, t.x + 0.5, t.y, t.z + 0.5, 0.98, 0.98, 0.98, 0, flash ? 1.0 : 0.85, flash ? 0.95 : 0.2, flash ? 0.95 : 0.2, 1.0);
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
        const stage = Math.max(0, Math.min(9, Math.floor(mineState.progress * 10)));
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
        gl.uniform4f(il.uUvRect, stage / 10, 0, (stage + 1) / 10, 1);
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

      if (handState && camMode === 0) {
        this._drawHeldViewmodel(w, h, handState, sky.skyMult);
      }
    }
  }

  global.NARRA_SKIN_PRESETS = SKIN_PRESETS;
  global.NarraEngine = { VoxelRenderer, SKIN_PRESETS };
})(typeof window !== 'undefined' ? window : globalThis);
