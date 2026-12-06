(function (global) {
  'use strict';

  const { BLOCKS, CHUNK_H } = global.NarraWorld;

  const MAX_MOBS = 16;

  const MOB_TYPES = {
    pig:      { id: 'pig',      name: 'Pig',      hostile: false, hp: 10, dmg: 0, speed: 1.9, w: 0.70, h: 0.85, color: '#f29eb3', model: 'quad',  drops: [122] },
    cow:      { id: 'cow',      name: 'Cow',      hostile: false, hp: 10, dmg: 0, speed: 1.7, w: 0.80, h: 1.30, color: '#5c4033', model: 'quad',  drops: [124] },
    sheep:    { id: 'sheep',    name: 'Sheep',    hostile: false, hp: 8,  dmg: 0, speed: 1.8, w: 0.75, h: 1.15, color: '#eceef2', model: 'quad',  drops: [30] },
    wolf:     { id: 'wolf',     name: 'Wolf',     hostile: false, hp: 16, dmg: 4, speed: 3.1, w: 0.62, h: 0.82, color: '#d6d9df', model: 'quad',  drops: [] },
    zombie:   { id: 'zombie',   name: 'Zombie',   hostile: true,  hp: 20, dmg: 3, speed: 2.7, w: 0.60, h: 1.80, color: '#3b8c52', model: 'human', drops: [102, 103] },
    spider:   { id: 'spider',   name: 'Spider',   hostile: true,  hp: 16, dmg: 2, speed: 3.3, w: 0.85, h: 0.70, color: '#2b252c', model: 'quad',  drops: [101, 102] },
    skeleton: { id: 'skeleton', name: 'Skeleton', hostile: true,  hp: 18, dmg: 3, speed: 2.5, w: 0.60, h: 1.80, color: '#dcdcd2', model: 'human', drops: [135, 139] },
    creeper:  { id: 'creeper',  name: 'Creeper',  hostile: true,  hp: 18, dmg: 0, speed: 2.4, w: 0.60, h: 1.70, color: '#46b846', model: 'human', drops: [138] }
  };

  class MobManager {
    constructor() {
      this.list = [];
      this._nextId = 1;
      this._spawnClock = 0.25;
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

    spawnMob(typeKey, x, y, z) {
      const def = MOB_TYPES[typeKey];
      if (!def || this.list.length >= MAX_MOBS) return null;
      const yaw = Math.random() * 6.28318;
      const mob = {
        id: this._nextId++,
        type: typeKey,
        name: def.name,
        hostile: def.hostile,
        model: def.model,
        color: def.color,
        hp: def.hp,
        maxHp: def.hp,
        dmg: def.dmg,
        speed: def.speed,
        w: def.w,
        h: def.h,
        drops: def.drops,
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
        tamed: false,
        sitting: false,
        walkPhase: Math.random() * 6.28,
        burnTick: 0
      };
      this.list.push(mob);
      return mob;
    }

    tameOrTogglePet(mob, holdingBone) {
      if (!mob || mob.type !== 'wolf') return null;
      if (!mob.tamed) {
        if (!holdingBone) return 'needs_bone';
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

    _trySpawnAround(world, player, gameMode) {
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

      const lt = world.getLight(sx, spawnY, sz);
      const t = ((world.dayTime % 24000) + 24000) % 24000;
      const isNight = t >= 12800 && t <= 23200;
      const skyScale = isNight ? 0.15 : 1.0;
      const effLight = Math.max(lt.block, lt.sky * skyScale);

      if (gameMode === 'survival' && effLight < 7) {
        const r = Math.random();
        const type = r < 0.42 ? 'zombie' : (r < 0.68 ? 'skeleton' : (r < 0.86 ? 'creeper' : 'spider'));
        this.spawnMob(type, sx + 0.5, spawnY, sz + 0.5);
      } else {
        const ground = world.getBlock(sx, spawnY - 1, sz);
        if (ground === 1 || ground === 13 || ground === 2) {
          const r = Math.random();
          const type = r < 0.28 ? 'pig' : (r < 0.56 ? 'cow' : (r < 0.80 ? 'sheep' : 'wolf'));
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
        if (d2 > 2400) { // > ~49 blocks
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

        if (m.hostile && gameMode === 'survival' && d2 < 256) {
          const dist = Math.sqrt(d2) || 1;
          goalX = dxp / dist;
          goalZ = dzp / dist;
          m.targetYaw = Math.atan2(goalZ, goalX);
          spd = m.speed;

          if (m.type === 'skeleton') {
            if (dist < 7.5) spd = 0;
            if (dist <= 15 && m.attackCooldown <= 0) {
              m.attackCooldown = 2.2;
              callbacks?.onMobShoot?.(m, dxp, player.y + 1.0 - (m.y + 1.3), dzp, dist);
            }
          } else if (m.type === 'creeper') {
            if (dist < 2.9 && Math.abs(player.y - m.y) < 2.4) {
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
          } else if (dist < 1.65 && Math.abs(player.y - m.y) < 1.8 && m.attackCooldown <= 0) {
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
        m.vy = Math.max(-32, m.vy - 26 * dt);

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
  }

  global.NarraMobs = { MAX_MOBS, MOB_TYPES, MobManager };
})(typeof window !== 'undefined' ? window : globalThis);
