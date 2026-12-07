(function (global) {
  'use strict';

  const { BLOCKS, CHUNK_H } = global.NarraWorld;

  const MAX_MOBS = 16;

  const MOB_TYPES = {
    pig:      { id: 'pig',      name: 'Pig',      hostile: false, hp: 10, dmg: 0, speed: 1.9, w: 0.70, h: 0.85, color: '#f29eb3', model: 'quad',  drops: [122] },
    cow:      { id: 'cow',      name: 'Cow',      hostile: false, hp: 10, dmg: 0, speed: 1.7, w: 0.80, h: 1.30, color: '#5c4033', model: 'quad',  drops: [124, 171] },
    sheep:    { id: 'sheep',    name: 'Sheep',    hostile: false, hp: 8,  dmg: 0, speed: 1.8, w: 0.75, h: 1.15, color: '#eceef2', model: 'quad',  drops: [30] },
    wolf:     { id: 'wolf',     name: 'Wolf',     hostile: false, hp: 16, dmg: 4, speed: 3.1, w: 0.62, h: 0.82, color: '#d6d9df', model: 'quad',  drops: [] },
    horse:    { id: 'horse',    name: 'Horse',    hostile: false, hp: 20, dmg: 0, speed: 3.5, w: 0.90, h: 1.50, color: '#9c663b', model: 'quad',  drops: [171] },
    zombie:   { id: 'zombie',   name: 'Zombie',   hostile: true,  hp: 20, dmg: 3, speed: 2.7, w: 0.60, h: 1.80, color: '#3b8c52', model: 'human', drops: [102, 103] },
    spider:   { id: 'spider',   name: 'Spider',   hostile: true,  hp: 16, dmg: 2, speed: 3.3, w: 0.85, h: 0.70, color: '#2b252c', model: 'quad',  drops: [101, 102, 187] },
    skeleton: { id: 'skeleton', name: 'Skeleton', hostile: true,  hp: 18, dmg: 3, speed: 2.5, w: 0.60, h: 1.80, color: '#dcdcd2', model: 'human', drops: [135, 139] },
    creeper:  { id: 'creeper',  name: 'Creeper',  hostile: true,  hp: 18, dmg: 0, speed: 2.4, w: 0.60, h: 1.70, color: '#46b846', model: 'human', drops: [138] },
    chicken:  { id: 'chicken',  name: 'Chicken',  hostile: false, hp: 6,  dmg: 0, speed: 2.0, w: 0.50, h: 0.70, color: '#f8fafc', model: 'quad',  drops: [157, 159] },
    cat:      { id: 'cat',      name: 'Cat',      hostile: false, hp: 12, dmg: 0, speed: 2.8, w: 0.55, h: 0.70, color: '#f59e0b', model: 'quad',  drops: [] },
    villager: { id: 'villager', name: 'Villager', hostile: false, hp: 20, dmg: 0, speed: 1.6, w: 0.62, h: 1.85, color: '#9a5b3c', model: 'human', drops: [161] },
    ghast:    { id: 'ghast',    name: 'Ghast',    hostile: true,  flying: true, hp: 20, dmg: 6, speed: 3.2, w: 2.2, h: 2.2, color: '#f1f5f9', model: 'ghast',  drops: [186, 138] },
    blaze:    { id: 'blaze',    name: 'Blaze',    hostile: true,  flying: true, hp: 20, dmg: 5, speed: 2.8, w: 0.7, h: 1.8, color: '#f59e0b', model: 'blaze',  drops: [176] },
    piglin:   { id: 'piglin',   name: 'Piglin',   hostile: false, hp: 16, dmg: 5, speed: 3.0, w: 0.65, h: 1.85, color: '#e19d8d', model: 'human', drops: [172] },
    wither_skeleton: { id: 'wither_skeleton', name: 'Wither Skeleton', hostile: true, hp: 24, dmg: 6, speed: 2.8, w: 0.65, h: 2.1, color: '#1f2937', model: 'human', drops: [102, 139] },
    enderman: { id: 'enderman', name: 'Enderman', hostile: false, hp: 36, dmg: 6, speed: 3.6, w: 0.65, h: 2.6, color: '#171722', model: 'human', drops: [178] },
    ender_dragon: { id: 'ender_dragon', name: 'Ender Dragon', hostile: true, flying: true, boss: true, hp: 200, dmg: 8, speed: 8.5, w: 3.2, h: 2.2, color: '#1e1b29', model: 'dragon', drops: [97] },
    wither:   { id: 'wither',   name: 'Wither',   hostile: true,  flying: true, boss: true, hp: 300, dmg: 8, speed: 4.5, w: 1.6, h: 2.8, color: '#1b1d24', model: 'wither', drops: [313] },
    shulker:  { id: 'shulker',  name: 'Shulker',  hostile: true,  stationary: true, hp: 30, dmg: 4, speed: 0, w: 0.95, h: 1.0, color: '#9c6aad', model: 'shulker', drops: [312] }
  };

  class MobManager {
    constructor() {
      this.list = [];
      this._nextId = 1;
      this._spawnClock = 0.25;
      this.dragonDefeated = false;
    }

    clear() {
      this.list.length = 0;
    }

    _isSolid(world, bx, by, bz) {
      const b = BLOCKS[world.getBlock(bx, by, bz)];
      return Boolean(b && b.solid);
    }

    _collides(world, x, y, z, hw, h) {
      const minX = Math.floor(x - hw);
      const maxX = Math.floor(x + hw);
      const minY = Math.floor(y + 0.01);
      const maxY = Math.floor(y + h - 0.01);
      const minZ = Math.floor(z - hw);
      const maxZ = Math.floor(z + hw);
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          for (let bx = minX; bx <= maxX; bx++) {
            if (this._isSolid(world, bx, by, bz)) return true;
          }
        }
      }
      return false;
    }

    spawnMob(typeKey, x, y, z, baby = false, force = false) {
      const def = MOB_TYPES[typeKey];
      const cap = (def && (def.boss || force)) ? MAX_MOBS + 4 : MAX_MOBS;
      if (!def || this.list.length >= cap) return null;
      const yaw = Math.random() * 6.28318;
      const scale = baby ? 0.58 : 1.0;
      const mob = {
        id: this._nextId++,
        type: typeKey,
        name: baby ? `Baby ${def.name}` : def.name,
        baseName: def.name,
        hostile: def.hostile,
        flying: Boolean(def.flying),
        boss: Boolean(def.boss),
        model: def.model,
        color: def.color,
        hp: def.hp,
        maxHp: def.hp,
        dmg: def.dmg,
        speed: def.speed,
        w: def.w * scale,
        h: def.h * scale,
        baby: Boolean(baby),
        growthTimer: baby ? 45 : 0,
        drops: baby ? [] : def.drops,
        x, y, z,
        vx: 0, vy: 0, vz: 0,
        yaw,
        targetYaw: yaw,
        idle: false,
        turnCooldown: 0,
        onGround: false,
        aiTimer: 1.0 + Math.random() * 2.5,
        attackCooldown: 0,
        hurtTimer: 0,
        fleeTimer: 0,
        fuseTimer: 0,
        loveTimer: 0,
        breedCooldown: 0,
        tamed: false,
        saddled: false,
        sitting: false,
        walkPhase: Math.random() * 6.28,
        burnTick: 0
      };
      this.list.push(mob);
      return mob;
    }

    spawnAt(typeKey, world, x, y, z) {
      const def = MOB_TYPES[typeKey];
      if (!def) return null;
      const sx = Math.floor(x), sz = Math.floor(z);
      const hw = def.w * 0.42;
      let sy = -1;
      if (world && typeof world.getBlock === 'function') {
        const canStandAt = (cy) => {
          const below = BLOCKS[world.getBlock(sx, cy - 1, sz)];
          if (!below || !below.solid || below.liquid) return false;
          return !this._collides(world, x, cy, z, hw, def.h);
        };
        const hi = Math.min(CHUNK_H - 3, Math.round(y + 12));
        const lo = Math.max(2, Math.round(y - 16));
        for (let cy = hi; cy >= lo; cy--) {
          if (canStandAt(cy)) { sy = cy; break; }
        }
        if (sy < 0) {
          for (let cy = CHUNK_H - 3; cy >= 2; cy--) {
            if (canStandAt(cy)) { sy = cy; break; }
          }
        }
        if (sy < 0) {
          for (let cy = CHUNK_H - 3; cy >= 2; cy--) {
            const b = BLOCKS[world.getBlock(sx, cy, sz)];
            if (!b || !b.solid) sy = cy;
            else break;
          }
        }
      }
      return this.spawnMob(typeKey, x, sy > 0 ? sy : Math.round(y), z, false, true);
    }

    tameOrTogglePet(mob, heldItemIdOrBool) {
      if (!mob) return null;
      if (mob.type === 'wolf') {
        const hasBone = heldItemIdOrBool === true || heldItemIdOrBool === 139;
        if (!mob.tamed) {
          if (!hasBone) return 'needs_bone';
          mob.tamed = true;
          mob.sitting = false;
          mob.name = 'Pet Dog';
          mob.hp = 20;
          mob.maxHp = 20;
          return 'tamed';
        }
        mob.sitting = !mob.sitting;
        return mob.sitting ? 'sit' : 'follow';
      }
      if (mob.type === 'cat') {
        const hasFish = heldItemIdOrBool === true || heldItemIdOrBool === 160;
        if (!mob.tamed) {
          if (!hasFish) return 'needs_fish';
          mob.tamed = true;
          mob.sitting = false;
          mob.name = 'Pet Cat';
          mob.hp = 16;
          mob.maxHp = 16;
          return 'tamed';
        }
        mob.sitting = !mob.sitting;
        return mob.sitting ? 'sit' : 'follow';
      }
      if (mob.type === 'horse') {
        if (!mob.tamed) {
          const canTame = heldItemIdOrBool === true || heldItemIdOrBool === 0 || heldItemIdOrBool === 121 || heldItemIdOrBool === 131;
          if (!canTame && heldItemIdOrBool !== 169) return 'needs_apple';
          mob.tamed = true;
          mob.name = 'Tamed Horse';
          mob.hp = 22;
          mob.maxHp = 22;
          if (heldItemIdOrBool === 169) {
            mob.saddled = true;
            return 'saddled';
          }
          return 'tamed';
        }
        if (!mob.saddled) {
          if (heldItemIdOrBool === true || heldItemIdOrBool === 169) {
            mob.saddled = true;
            return 'saddled';
          }
          return 'needs_saddle';
        }
        return 'ride';
      }
      return null;
    }

    breedMob(mob, heldId) {
      if (!mob || mob.baby || mob.hostile || (mob.breedCooldown || 0) > 0 || (mob.loveTimer || 0) > 0) return false;
      const validFood =
        ((mob.type === 'cow' || mob.type === 'sheep') && heldId === 131) ||
        (mob.type === 'chicken' && heldId === 130) ||
        (mob.type === 'pig' && (heldId === 131 || heldId === 121)) ||
        (mob.type === 'wolf' && mob.tamed && (heldId === 122 || heldId === 124 || heldId === 157)) ||
        (mob.type === 'cat' && mob.tamed && heldId === 160);
      if (!validFood) return false;
      mob.loveTimer = 14.0;
      return true;
    }

    _trySpawnAround(world, player, gameMode) {
      if (world.dimension === 'end') {
        if (!this.dragonDefeated && !this.list.some((m) => m.type === 'ender_dragon')) {
          this.spawnMob('ender_dragon', 0.5, 66, 0.5);
        }
        if (this.list.length >= MAX_MOBS) return;
      }
      if (this.list.length >= MAX_MOBS) return;
      const angle = Math.random() * 6.28318;
      const dist = (this.list.length < 4 ? 8 : 14) + Math.random() * 14;
      const sx = Math.floor(player.x + Math.cos(angle) * dist);
      const sz = Math.floor(player.z + Math.sin(angle) * dist);
      const chunk = world.getChunk(Math.floor(sx / 16), Math.floor(sz / 16));
      if (!chunk) return;

      const startY = Math.min(CHUNK_H - 3, Math.round(player.y + 16));
      const minY = Math.max(2, Math.round(player.y - 16));
      let spawnY = -1;
      for (let y = startY; y >= minY; y--) {
        const below = world.getBlock(sx, y - 1, sz);
        const at = world.getBlock(sx, y, sz);
        const above = world.getBlock(sx, y + 1, sz);
        const bb = BLOCKS[below];
        if (bb && bb.solid && !bb.liquid && at === 0 && above === 0 && below !== 45 && below !== 49) {
          spawnY = y;
          break;
        }
      }
      if (spawnY < 0) return;

      if (world.dimension === 'nether') {
        const belowB = world.getBlock(sx, spawnY - 1, sz);
        const r = Math.random();
        if (belowB === 91) {
          this.spawnMob(r < 0.55 ? 'blaze' : 'wither_skeleton', sx + 0.5, spawnY + (r < 0.55 ? 2 : 0), sz + 0.5);
        } else if (r < 0.25) {
          this.spawnMob('ghast', sx + 0.5, spawnY + 8, sz + 0.5);
        } else if (r < 0.65) {
          this.spawnMob('piglin', sx + 0.5, spawnY, sz + 0.5);
        } else {
          this.spawnMob('blaze', sx + 0.5, spawnY + 2, sz + 0.5);
        }
        return;
      }
      if (world.dimension === 'end') {
        const belowEnd = world.getBlock(sx, spawnY - 1, sz);
        if (belowEnd === 204) {
          let sc = 0;
          for (let j = 0; j < this.list.length; j++) if (this.list[j].type === 'shulker') sc++;
          if (sc < 4) this.spawnMob('shulker', sx + 0.5, spawnY, sz + 0.5);
        } else if (belowEnd === 93) {
          this.spawnMob('enderman', sx + 0.5, spawnY, sz + 0.5);
        }
        return;
      }

      const lt = world.getLight(sx, spawnY, sz);
      const t = ((world.dayTime % 24000) + 24000) % 24000;
      const isNight = t >= 12800 && t <= 23200;
      const skyScale = isNight ? 0.15 : 1.0;
      const effLight = Math.max(lt.block, lt.sky * skyScale);

      if (gameMode === 'survival' && effLight < 7) {
        const r = Math.random();
        const type = r < 0.38 ? 'zombie' : (r < 0.64 ? 'skeleton' : (r < 0.82 ? 'creeper' : (r < 0.94 ? 'spider' : 'enderman')));
        this.spawnMob(type, sx + 0.5, spawnY, sz + 0.5);
      } else {
        const ground = world.getBlock(sx, spawnY - 1, sz);
        if (ground === 1 || ground === 13 || ground === 2 || ground === 4) {
          const r = Math.random();
          const type = r < 0.20 ? 'pig'
            : (r < 0.40 ? 'cow'
            : (r < 0.58 ? 'sheep'
            : (r < 0.72 ? 'chicken'
            : (r < 0.82 ? 'horse'
            : (r < 0.91 ? 'wolf'
            : (r < 0.96 ? 'cat' : 'villager'))))));
          this.spawnMob(type, sx + 0.5, spawnY, sz + 0.5);
        }
      }
    }

    damageMob(mob, dmg, knockX, knockZ, onKill) {
      if (!mob) return false;
      mob.hp -= dmg;
      mob.hurtTimer = 0.28;
      const len = Math.hypot(knockX, knockZ) || 1;
      mob.vx = (knockX / len) * 5.2;
      mob.vz = (knockZ / len) * 5.2;
      mob.vy = 4.2;
      if (!mob.hostile) mob.fleeTimer = 3.5;

      if (mob.hp <= 0) {
        if (mob.type === 'ender_dragon') this.dragonDefeated = true;
        const idx = this.list.indexOf(mob);
        if (idx >= 0) this.list.splice(idx, 1);
        onKill?.(mob);
        return true;
      }
      return false;
    }

    hitTest(ox, oy, oz, dx, dy, dz, maxDist = 4.2) {
      let bestMob = null;
      let bestDist = maxDist;
      for (let i = 0; i < this.list.length; i++) {
        const m = this.list[i];
        const hw = m.w * 0.58;
        const t = ((m.x - ox) * dx + (m.y + m.h * 0.5 - oy) * dy + (m.z - oz) * dz);
        if (t < 0 || t > bestDist) continue;
        const px = ox + dx * t;
        const py = oy + dy * t;
        const pz = oz + dz * t;
        if (
          Math.abs(px - m.x) <= hw &&
          Math.abs(pz - m.z) <= hw &&
          py >= m.y - 0.1 &&
          py <= m.y + m.h + 0.1
        ) {
          bestDist = t;
          bestMob = m;
        }
      }
      return bestMob ? { mob: bestMob, dist: bestDist } : null;
    }

    update(dt, world, player, gameMode, callbacks) {
      if (dt <= 0) return;
      if (dt > 0.08) dt = 0.05;

      this._spawnClock -= dt;
      if (this._spawnClock <= 0) {
        this._spawnClock = this.list.length < 4 ? 0.35 : 1.5;
        this._trySpawnAround(world, player, gameMode);
      }

      const t = ((world.dayTime % 24000) + 24000) % 24000;
      const isDay = t < 12500 || t > 23500;

      for (let i = this.list.length - 1; i >= 0; i--) {
        const m = this.list[i];
        const dxp = player.x - m.x;
        const dzp = player.z - m.z;
        const d2 = dxp * dxp + dzp * dzp;
        if (d2 > 2400 && !m.boss) { // > ~49 blocks
          if (m.tamed && !m.sitting) {
            m.x = player.x + 1.5;
            m.y = player.y + 0.5;
            m.z = player.z + 1.5;
            m.vx = m.vy = m.vz = 0;
          } else if (!m.tamed) {
            this.list.splice(i, 1);
            continue;
          }
        }

        if (m.hurtTimer > 0) m.hurtTimer -= dt;
        if (m.attackCooldown > 0) m.attackCooldown -= dt;
        if (m.fleeTimer > 0) m.fleeTimer -= dt;
        if (m.turnCooldown > 0) m.turnCooldown -= dt;
        if (m.breedCooldown > 0) m.breedCooldown -= dt;
        if (m.baby && m.growthTimer > 0) {
          m.growthTimer -= dt;
          if (m.growthTimer <= 0) {
            const def = MOB_TYPES[m.type];
            m.baby = false;
            m.w = def.w;
            m.h = def.h;
            m.drops = def.drops;
            m.name = m.tamed ? (m.type === 'cat' ? 'Pet Cat' : 'Pet Dog') : def.name;
          }
        }
        if (m.loveTimer > 0) {
          m.loveTimer -= dt;
          if (this.list.length < MAX_MOBS) {
            for (let j = i - 1; j >= 0; j--) {
              const mate = this.list[j];
              if (mate.type === m.type && mate.loveTimer > 0 && !mate.baby) {
                const md2 = (mate.x - m.x) ** 2 + (mate.z - m.z) ** 2;
                if (md2 < 7.0) {
                  m.loveTimer = 0; mate.loveTimer = 0;
                  m.breedCooldown = 25; mate.breedCooldown = 25;
                  const child = this.spawnMob(m.type, (m.x + mate.x) * 0.5, Math.max(m.y, mate.y), (m.z + mate.z) * 0.5, true);
                  if (child && m.tamed) child.tamed = true;
                  callbacks?.onBreed?.(child || m);
                  break;
                }
              }
            }
          }
        }

        // Sunlight burn for zombies & skeletons
        if ((m.type === 'zombie' || m.type === 'skeleton') && isDay) {
          m.burnTick += dt;
          if (m.burnTick >= 1.0) {
            m.burnTick = 0;
            const lt = world.getLight(Math.floor(m.x), Math.floor(m.y + 1), Math.floor(m.z));
            if (lt.sky >= 12) {
              const died = this.damageMob(m, 3, 0, 0, callbacks?.onMobKilled);
              if (died) continue;
            }
          }
        }

        const hw = m.w * 0.5;
        let goalX = Math.cos(m.yaw);
        let goalZ = Math.sin(m.yaw);
        let spd = m.speed * 0.55;

        if ((m.type === 'ender_dragon' || (m.hostile && gameMode === 'survival' && d2 < 256))) {
          const dist = Math.sqrt(d2) || 1;
          goalX = dxp / dist;
          goalZ = dzp / dist;
          m.targetYaw = Math.atan2(goalZ, goalX);
          spd = m.speed;

          if (m.type === 'ender_dragon') {
            m.walkPhase += dt * 5.0;
            const orbit = (m.aiTimer = (m.aiTimer || 0) + dt * 0.65);
            const tx = Math.cos(orbit) * 18;
            const tz = Math.sin(orbit) * 18;
            const ty = 62 + Math.sin(orbit * 2.1) * 7;
            const dxo = tx - m.x, dzo = tz - m.z;
            const dlo = Math.hypot(dxo, dzo) || 1;
            goalX = dxo / dlo; goalZ = dzo / dlo;
            m.targetYaw = Math.atan2(goalZ, goalX);
            spd = m.speed;
            m.x += goalX * spd * dt;
            m.z += goalZ * spd * dt;
            m.y += (ty - m.y) * Math.min(1, dt * 2.2);
            if (gameMode === 'survival' && d2 < 784 && m.attackCooldown <= 0) {
              m.attackCooldown = 2.6;
              callbacks?.onMobShoot?.(m, player.x - m.x, (player.y + 1) - m.y, player.z - m.z, Math.sqrt(d2));
            }
            if (m.hurtTimer <= 0 && m.hp < m.maxHp) {
              m.burnTick = (m.burnTick || 0) + dt;
              if (m.burnTick >= 1.2) {
                m.burnTick = 0;
                for (let p = 0; p < 6; p++) {
                  const ang = (p / 6) * Math.PI * 2;
                  const px = Math.round(Math.cos(ang) * 22), pz = Math.round(Math.sin(ang) * 22);
                  const pyTop = 64 + (p % 3) * 4;
                  if (world.getBlock(px, pyTop + 1, pz) === 96) { m.hp = Math.min(m.maxHp, m.hp + 2); break; }
                }
              }
            }
            continue;
          }
          if (m.type === 'wither') {
            m.walkPhase += dt * 4.2;
            const orbit = (m.aiTimer = (m.aiTimer || 0) + dt * 0.9);
            const tx = player.x + Math.cos(orbit) * 7.5;
            const tz = player.z + Math.sin(orbit) * 7.5;
            const ty = player.y + 4.8 + Math.sin(orbit * 2.0) * 1.1;
            m.x += Math.max(-m.speed * dt, Math.min(m.speed * dt, tx - m.x));
            m.z += Math.max(-m.speed * dt, Math.min(m.speed * dt, tz - m.z));
            m.y += Math.max(-3.5 * dt, Math.min(3.5 * dt, ty - m.y));
            m.targetYaw = Math.atan2(dzp, dxp);
            if (gameMode === 'survival' && d2 < 900 && m.attackCooldown <= 0) {
              m.attackCooldown = 1.9;
              callbacks?.onMobShoot?.(m, dxp, (player.y + 1.1) - (m.y + 1.8), dzp, Math.sqrt(d2));
            }
            if (m.hurtTimer <= 0 && m.hp < m.maxHp) {
              m.burnTick = (m.burnTick || 0) + dt;
              if (m.burnTick >= 1.5) { m.burnTick = 0; m.hp = Math.min(m.maxHp, m.hp + 1); }
            }
            continue;
          }
          if (m.type === 'shulker') {
            spd = 0;
            m.targetYaw = Math.atan2(dzp, dxp);
            if (gameMode === 'survival' && dist <= 16 && m.attackCooldown <= 0) {
              m.attackCooldown = 2.8;
              callbacks?.onMobShoot?.(m, dxp, (player.y + 1.0) - (m.y + 0.5), dzp, dist);
            }
          }
          if (m.type === 'ghast' || m.type === 'blaze') {
            const hoverY = m.type === 'ghast' ? 9 : 4;
            const desiredY = Math.max(player.y + (m.type === 'ghast' ? 6 : 2), 28 + hoverY);
            m.y += Math.max(-3, Math.min(3, (desiredY - m.y))) * dt;
            if (dist < (m.type === 'ghast' ? 12 : 8)) spd = 0;
            if (dist <= 22 && m.attackCooldown <= 0) {
              m.attackCooldown = m.type === 'ghast' ? 3.2 : 2.1;
              callbacks?.onMobShoot?.(m, dxp, player.y + 1.0 - (m.y + 0.8), dzp, dist);
            }
          }
          if (m.type === 'skeleton') {
            if (dist < 7.5) spd = 0;
            if (dist <= 15 && m.attackCooldown <= 0) {
              m.attackCooldown = 2.2;
              callbacks?.onMobShoot?.(m, dxp, player.y + 1.0 - (m.y + 1.3), dzp, dist);
            }
          } else if (m.type === 'creeper') {
            let nearCat = null;
            for (let j = 0; j < this.list.length; j++) {
              const other = this.list[j];
              if (other.type === 'cat' && (other.x - m.x) ** 2 + (other.z - m.z) ** 2 < 28) {
                nearCat = other; break;
              }
            }
            if (nearCat) {
              const cd = Math.hypot(m.x - nearCat.x, m.z - nearCat.z) || 1;
              goalX = (m.x - nearCat.x) / cd;
              goalZ = (m.z - nearCat.z) / cd;
              m.targetYaw = Math.atan2(goalZ, goalX);
              spd = m.speed * 1.35;
              m.fuseTimer = 0;
            } else if (dist < 2.9 && Math.abs(player.y - m.y) < 2.4) {
              if (m.fuseTimer === 0) callbacks?.onCreeperHiss?.(m);
              m.fuseTimer += dt;
              m.hurtTimer = (Math.floor(m.fuseTimer * 10) % 2 === 0) ? 0.08 : 0;
              spd = m.speed * 0.45;
              if (m.fuseTimer >= 1.35) {
                this.list.splice(i, 1);
                callbacks?.onExplode?.(m.x, m.y + 0.5, m.z, 2.6, 8);
                continue;
              }
            } else {
              m.fuseTimer = Math.max(0, m.fuseTimer - dt * 1.5);
            }
          } else if (!m.flying && m.type !== 'shulker' && dist < 1.65 && Math.abs(player.y - m.y) < 1.8 && m.attackCooldown <= 0) {
            m.attackCooldown = 1.05;
            callbacks?.onPlayerHit?.(m.dmg, m.name, dxp, dzp);
          }
        } else if (m.tamed) {
          if (m.sitting) {
            spd = 0;
            m.targetYaw = Math.atan2(dzp, dxp);
          } else {
            // Defend owner against nearest hostile mob, otherwise follow owner
            let target = null;
            let bestD2 = 144;
            for (let j = 0; j < this.list.length; j++) {
              const other = this.list[j];
              if (!other.hostile || other === m) continue;
              const hd2 = (other.x - m.x) ** 2 + (other.z - m.z) ** 2;
              if (hd2 < bestD2) { bestD2 = hd2; target = other; }
            }
            if (target) {
              const distH = Math.sqrt(bestD2) || 1;
              goalX = (target.x - m.x) / distH;
              goalZ = (target.z - m.z) / distH;
              m.targetYaw = Math.atan2(goalZ, goalX);
              spd = m.speed * 1.15;
              if (distH < 1.55 && m.attackCooldown <= 0) {
                m.attackCooldown = 0.85;
                this.damageMob(target, m.dmg || 4, goalX, goalZ, callbacks?.onMobKilled);
              }
            } else {
              const distP = Math.sqrt(d2) || 1;
              if (distP > 18) {
                m.x = player.x + 1.4;
                m.y = player.y + 0.5;
                m.z = player.z + 1.4;
                spd = 0;
              } else if (distP > 3.2) {
                goalX = dxp / distP;
                goalZ = dzp / distP;
                m.targetYaw = Math.atan2(goalZ, goalX);
                spd = m.speed * (distP > 7 ? 1.25 : 0.95);
              } else {
                spd = 0;
              }
            }
          }
        } else if (m.fleeTimer > 0) {
          const dist = Math.sqrt(d2) || 1;
          goalX = -dxp / dist;
          goalZ = -dzp / dist;
          m.targetYaw = Math.atan2(goalZ, goalX);
          spd = m.speed * 1.4;
        } else {
          m.aiTimer -= dt;
          if (m.aiTimer <= 0) {
            m.idle = Math.random() < 0.42;
            if (m.idle) {
              m.aiTimer = 1.4 + Math.random() * 2.2;
            } else {
              m.aiTimer = 2.0 + Math.random() * 3.0;
              m.targetYaw = m.yaw + (Math.random() - 0.5) * 2.2;
            }
          }
          spd = m.idle ? 0 : m.speed * 0.55;
        }

        // Smooth angular turn toward targetYaw (prevents snapping / helicopter spin)
        let diff = (m.targetYaw ?? m.yaw) - m.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = 4.0 * dt;
        if (Math.abs(diff) <= maxTurn) m.yaw += diff;
        else m.yaw += Math.sign(diff) * maxTurn;
        if (!(m.hostile || m.tamed || m.fleeTimer > 0)) {
          goalX = Math.cos(m.yaw);
          goalZ = Math.sin(m.yaw);
        }

        // Friction decay on knockback
        m.vx *= Math.max(0, 1 - 6 * dt);
        m.vz *= Math.max(0, 1 - 6 * dt);
        if (m.flying) {
          m.vy *= Math.max(0, 1 - 4 * dt);
        } else {
          m.vy = Math.max(-32, m.vy - 26 * dt);
        }

        const moveX = (goalX * spd + m.vx) * dt;
        const moveZ = (goalZ * spd + m.vz) * dt;

        let bumped = false;
        if (!this._collides(world, m.x + moveX, m.y, m.z, hw, m.h)) {
          m.x += moveX;
        } else {
          bumped = true;
        }
        if (!this._collides(world, m.x, m.y, m.z + moveZ, hw, m.h)) {
          m.z += moveZ;
        } else {
          bumped = true;
        }
        if (bumped && m.onGround) {
          const canStepUp = !this._collides(world, m.x + moveX * 2, m.y + 1.05, m.z + moveZ * 2, hw, m.h);
          if (canStepUp) {
            m.vy = 7.4;
            m.onGround = false;
          } else if (m.turnCooldown <= 0) {
            m.turnCooldown = 1.2;
            m.targetYaw = m.yaw + (Math.random() < 0.5 ? 1 : -1) * (1.5 + Math.random() * 1.0);
            if (!m.hostile && Math.random() < 0.35) {
              m.idle = true;
              m.aiTimer = 1.5;
            }
          }
        }

        const nextY = m.y + m.vy * dt;
        if (!this._collides(world, m.x, nextY, m.z, hw, m.h)) {
          m.y = nextY;
          m.onGround = false;
        } else {
          if (m.vy < 0) {
            let landedY = Math.floor(nextY) + 1;
            if (this._collides(world, m.x, landedY, m.z, hw, m.h)) {
              landedY = Math.ceil(m.y);
            }
            m.y = landedY;
            m.onGround = true;
          }
          m.vy = 0;
        }

        // Anti-bury guard: lift mob cleanly if pushed into terrain by slope/step
        if (this._collides(world, m.x, m.y + 0.05, m.z, hw * 0.5, 0.5)) {
          const liftY = Math.floor(m.y) + 1;
          if (!this._collides(world, m.x, liftY, m.z, hw * 0.5, m.h)) {
            m.y = liftY;
            m.onGround = true;
          }
        }

        if (spd > 0.1) m.walkPhase += spd * dt * 3.2;
        if (m.y < 1) this.list.splice(i, 1);
      }
    }

    exportState() {
      const out = [];
      for (let i = 0; i < this.list.length; i++) {
        const m = this.list[i];
        out.push({
          id: m.id,
          t: m.type,
          n: m.name,
          x: Math.round(m.x * 100) / 100,
          y: Math.round(m.y * 100) / 100,
          z: Math.round(m.z * 100) / 100,
          yaw: Math.round(m.yaw * 100) / 100,
          hp: Math.ceil(m.hp),
          tm: m.tamed ? 1 : 0,
          st: m.sitting ? 1 : 0,
          by: m.baby ? 1 : 0,
          wp: Math.round((m.walkPhase || 0) * 100) / 100
        });
      }
      return out;
    }

    applyRemoteSnapshot(arr) {
      if (!Array.isArray(arr)) return;
      const keep = new Set();
      for (let i = 0; i < arr.length; i++) {
        const s = arr[i];
        const def = MOB_TYPES[s.t];
        if (!def) continue;
        keep.add(s.id);
        let m = this.list.find((x) => x.id === s.id);
        const scale = s.by ? 0.58 : 1.0;
        if (!m) {
          m = {
            id: s.id,
            type: s.t,
            name: s.n || def.name,
            hostile: def.hostile,
            model: def.model,
            color: def.color,
            hp: s.hp || def.hp,
            maxHp: def.hp,
            dmg: def.dmg,
            speed: def.speed,
            w: def.w * scale,
            h: def.h * scale,
            baby: Boolean(s.by),
            drops: [],
            x: s.x, y: s.y, z: s.z,
            tx: s.x, ty: s.y, tz: s.z,
            vx: 0, vy: 0, vz: 0,
            yaw: s.yaw || 0,
            targetYaw: s.yaw || 0,
            hurtTimer: 0,
            tamed: Boolean(s.tm),
            sitting: Boolean(s.st),
            walkPhase: s.wp || 0
          };
          this.list.push(m);
        } else {
          m.tx = s.x; m.ty = s.y; m.tz = s.z;
          m.yaw = s.yaw ?? m.yaw;
          m.hp = s.hp ?? m.hp;
          m.tamed = Boolean(s.tm);
          m.sitting = Boolean(s.st);
          m.walkPhase = s.wp ?? m.walkPhase;
          m.name = s.n || m.name;
        }
      }
      for (let i = this.list.length - 1; i >= 0; i--) {
        if (!keep.has(this.list[i].id)) this.list.splice(i, 1);
      }
    }

    interpolateRemote(dt) {
      const k = Math.min(1, dt * 12);
      for (let i = 0; i < this.list.length; i++) {
        const m = this.list[i];
        if (typeof m.tx !== 'number') continue;
        const dx = m.tx - m.x, dy = m.ty - m.y, dz = m.tz - m.z;
        if (dx * dx + dy * dy + dz * dz > 144) {
          m.x = m.tx; m.y = m.ty; m.z = m.tz;
        } else {
          m.x += dx * k; m.y += dy * k; m.z += dz * k;
        }
      }
    }
  }

  global.NarraMobs = { MAX_MOBS, MOB_TYPES, MobManager };
})(typeof window !== 'undefined' ? window : globalThis);
