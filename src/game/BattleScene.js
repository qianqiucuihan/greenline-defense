// 战斗场景：串联路径、植物、敌人、波次、经济、技能与结算
(function (root) {
  'use strict';
  var GL = root.GL;
  var U = GL.Utils;

  function BattleScene(levelId, isInfinite) {
    this.levelId = levelId;
    this.isInfinite = !!isInfinite;
    // v0.7：按关卡轮换地图（1-1 用地图0，1-2 用地图1 ...）
    var mapIndex = 0;
    if (levelId && levelId.indexOf('1-') === 0) {
      mapIndex = (parseInt(levelId.split('-')[1], 10) - 1) % GL.MAPS.length;
    } else if (isInfinite) {
      mapIndex = 3; // 无限模式固定锯齿林地
    }
    this.path = new GL.PathController(mapIndex);
    // 每日挑战关卡由日期种子生成
    this.level = isInfinite ? null : (levelId && levelId.indexOf('daily-') === 0
      ? GL.DailyChallenge.makeLevel()
      : GL.Config.LEVELS[levelId]);
    this.isDaily = !!(this.level && this.level.isDaily);
    this.maxCoreHp = isInfinite ? GL.Config.INFINITE.coreHp : this.level.coreHp;
    this.coreHp = this.maxCoreHp;
    this.energy = isInfinite ? GL.Config.INFINITE.startEnergy : this.level.startEnergy;
    this.enemies = [];
    this.plants = [];
    this.projectiles = [];
    this.effects = [];
    this.toasts = [];
    this.waves = isInfinite ? new GL.InfiniteMode(this) : new GL.WaveManager(this, this.level.waves);
    this.prepTimer = isInfinite ? 3 : this.level.prepTime;
    this.phase = 'prep';
    this.result = null;
    this.buildMenu = null;
    this.evolveMenu = null;
    // 三个全局技能：按累计星数解锁
    this.armedSkill = null;
    var stars = GL.SaveManager.getStars();
    this.skills = {};
    for (var sid in GL.Config.SKILLS) {
      var sc = GL.Config.SKILLS[sid];
      this.skills[sid] = { unlocked: stars >= sc.needStars, uses: sc.uses, cd: 0 };
    }
    this.hero = new GL.Hero(this);
    this.kills = 0;
    this.leaked = 0;
    this.time = 0;
    this._lastWave = 0;
    this.onEnd = null;
    this.enemyPool = new GL.ObjectPool(function () { return {}; }, null, 40);
    this.projPool = new GL.ObjectPool(function () { return {}; }, null, 60);
    this.particles = [];
    this.particlePool = new GL.ObjectPool(function () { return {}; }, null, 80);
  }

  BattleScene.prototype.start = function () {
    this.waves.start();
  };

  BattleScene.prototype.toast = function (msg, color) {
    this.toasts.push({ msg: msg, color: color || '#FFFFFF', life: 2.0 });
  };

  BattleScene.prototype.spawnEnemy = function (type, mods) {
    // 同屏敌人上限保护（文档 2.9 长稳指标）：超限时推迟生成，避免中低端机卡顿
    if (this.enemies.length >= GL.Config.INFINITE.maxAlive) return;
    mods = mods || {};
    // 设计兜底：当前存档打不到的敌人（如还没有对空植物时的飞行敌人）降级为地面僵尸
    var safeType = GL.LevelDesign ? GL.LevelDesign.sanitizeSpawn(type) : type;
    if (safeType !== type) {
      if (!this._airFallbackHint) {
        this._airFallbackHint = true;
        this.toast(GL.Config.ENEMIES[type].flying ? '暂无对空植物，飞行敌人改为地面进攻' : '暂无破隐植物，隐身敌人现身进攻', '#FAC775');
      }
    }
    var e = new GL.Enemy(safeType, mods);
    if (this.isInfinite) e.damageBonus = this.waves.damageBonus;
    this.enemies.push(e);
  };

  BattleScene.prototype.spawnProjectile = function (plant, target, damage) {
    var cfg = plant.cfg;
    var ov = GL.EvolutionSystem.attackOverride(plant) || {};
    var chain = ov.chain !== undefined ? ov.chain : (cfg.chain || 0);
    var p = new GL.Projectile(plant.x, plant.y - 18, target, damage, {
      color: cfg.color,
      slow: ov.slow !== undefined ? ov.slow : (cfg.slow || 0),
      slowTime: ov.slowTime !== undefined ? ov.slowTime : (cfg.slowTime || 0),
      chain: chain
    });
    this.projectiles.push(p);
  };

  // 灼烧区：究极焰樱桃留下，持续伤害
  BattleScene.prototype.addBurnZone = function (x, y, radius, damage, duration) {
    this.burnZones = this.burnZones || [];
    this.burnZones.push({ x: x, y: y, r: radius, damage: damage, life: duration, maxLife: duration, tick: 0 });
  };

  BattleScene.prototype.applyDamage = function (enemy, damage, projectile) {
    if (!enemy || enemy.dead) return;
    enemy.takeDamage(damage);
    if (projectile && projectile.chain > 0) {
      var hit = 0;
      for (var i = 0; i < this.enemies.length && hit < projectile.chain; i++) {
        var other = this.enemies[i];
        if (other === enemy || other.dead) continue;
        if (U.dist(enemy.x, enemy.y, other.x, other.y) < 110) {
          other.takeDamage(damage * 0.6);
          if (projectile.slow) other.applySlow(projectile.slow, projectile.slowTime);
          hit++;
        }
      }
    }
  };

  // 粒子特效：对象池复用，上限保护，避免长局内存增长
  BattleScene.prototype.emitParticles = function (x, y, count, color, speed) {
    for (var i = 0; i < count && this.particles.length < 160; i++) {
      var p = this.particlePool.get();
      var a = Math.random() * Math.PI * 2;
      var v = (speed || 90) * (0.5 + Math.random());
      p.x = x; p.y = y;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.life = 0.4 + Math.random() * 0.4;
      p.maxLife = p.life;
      p.color = color || '#F2C14E';
      p.r = 2 + Math.random() * 3;
      this.particles.push(p);
    }
  };

  BattleScene.prototype.explode = function (x, y, radius, damage, type) {
    this.emitParticles(x, y, 18, type === 'ice' ? '#6FC7E8' : '#EF9F27', 130);
    this.effects.push({ x: x, y: y, r: radius, life: 0.5, type: type || 'fire' });
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.dead) continue;
      if (U.dist(x, y, e.x, e.y) <= radius) {
        e.takeDamage(damage);
        if (type === 'ice') e.applySlow(0.7, 2);
      }
    }
  };

  BattleScene.prototype.buildPlant = function (slot, typeId) {
    var cfg = GL.Config.PLANTS[typeId];
    if (!cfg) return;
    if (!GL.SaveManager.isPlantUnlocked(typeId)) {
      this.toast('通关 1-' + GL.Config.PLANT_UNLOCK[typeId] + ' 解锁', '#F09595');
      return;
    }
    if (this.energy < cfg.cost) { this.toast('绿能不足', '#F09595'); return; }
    if (slot.plant && !slot.plant.dead) return;
    if (slot.type === 'block' && cfg.role !== 'block') { this.toast('这里只能种阻挡植物', '#F09595'); return; }
    if (slot.type === 'tower' && cfg.role === 'block') { this.toast('阻挡植物请种在路径上', '#F09595'); return; }
    this.energy -= cfg.cost;
    var plant = new GL.Plant(slot, typeId);
    slot.plant = plant;
    this.plants.push(plant);
    this.emitParticles(plant.x, plant.y, 8, cfg.color, 70);
    GL.Audio.play('build');
    this.buildMenu = null;
    GL.Platform.vibrate();
  };

  BattleScene.prototype.evolvePlant = function (plant) {
    if (!plant || plant.level >= 5) return;
    var cost = GL.EvolutionSystem.costTo(plant.level + 1);
    if (!GL.EvolutionSystem.isUnlocked(plant.level + 1)) { this.toast('累计星数不足', '#F09595'); return; }
    if (this.energy < cost) { this.toast('绿能不足', '#F09595'); return; }
    this.energy -= cost;
    plant.evolve();
    this.emitParticles(plant.x, plant.y, 20, plant.level >= 5 ? '#F2C14E' : '#FFFFFF', 120);
    this.evolveMenu = null;
    this.toast('进化为「' + plant.name + '」！', '#F2C14E');
    GL.Audio.play(plant.level >= 5 ? 'ultimate' : 'evolve');
    if (plant.level >= 5) {
      GL.SaveManager.data.stats.ultimates = (GL.SaveManager.data.stats.ultimates || 0) + 1;
      GL.SaveManager.save();
      GL.Achievements.check('ultimate', { count: GL.SaveManager.data.stats.ultimates });
    }
    GL.Platform.vibrate();
  };

  BattleScene.prototype.sellPlant = function (plant) {
    if (!plant) return;
    this.energy += Math.floor(plant.cfg.cost * 0.6);
    plant.dead = true;
    plant.slot.plant = null;
    this.evolveMenu = null;
  };

  // 统一技能入口：流星雨需选点，援军召唤与绿能潮汐即时生效
  BattleScene.prototype.canUseSkill = function (id) {
    var st = this.skills[id];
    return !!(st && st.unlocked && st.uses > 0 && st.cd <= 0);
  };

  BattleScene.prototype.activateSkill = function (id) {
    var cfg = GL.Config.SKILLS[id];
    if (!cfg || !this.canUseSkill(id)) return false;
    if (cfg.target) {
      this.armedSkill = (this.armedSkill === id ? null : id);
      return true;
    }
    this.useSkill(id, 0, 0);
    return true;
  };

  BattleScene.prototype.useSkill = function (id, x, y) {
    var cfg = GL.Config.SKILLS[id];
    var st = this.skills[id];
    if (!cfg || !st || !this.canUseSkill(id)) return false;
    st.uses--;
    st.cd = cfg.cd;
    this.armedSkill = null;
    GL.Audio.play('skill');
    if (id === 'meteor') {
      this.explode(x, y, cfg.radius, cfg.damage, 'fire');
      this.toast('流星雨！', '#F2C14E');
    } else if (id === 'reinforce') {
      // 在第一个空阻挡位放置临时硬壳果
      var slot = null;
      for (var i = 0; i < this.path.slots.length; i++) {
        var s = this.path.slots[i];
        if (s.type === 'block' && (!s.plant || s.plant.dead)) { slot = s; break; }
      }
      if (slot) {
        var p = new GL.Plant(slot, 'hardnut');
        p.temporary = true;
        p.tempLife = cfg.duration;
        slot.plant = p;
        this.plants.push(p);
      }
      this.toast('援军到达！', '#C0DD97');
    } else if (id === 'tide') {
      this.energy += cfg.energy;
      this.toast('绿能 +' + cfg.energy + '！', '#F2C14E');
    }
    return true;
  };

  BattleScene.prototype.onWaveStart = function (wave) {
    this.toast('第 ' + wave.id + ' 波来袭！', '#FFFFFF');
    GL.Audio.play('wave');
    // 空中波引导：有对空植物但场上没种时，给儿童玩家一条明确提示
    var hasFlying = (wave.groups || []).some(function (g) {
      var ec = GL.Config.ENEMIES[g.enemy];
      return ec && ec.flying;
    });
    if (hasFlying && GL.SaveManager.isPlantUnlocked('dandelion')) {
      var planted = false;
      for (var i = 0; i < this.plants.length; i++) {
        if (this.plants[i].cfg.airOnly && !this.plants[i].dead) planted = true;
      }
      if (!planted) this.toast('飞行敌人出现！种下' + GL.Config.PLANTS.dandelion.name + '（对空）', '#F2C14E');
    }
  };

  BattleScene.prototype.onAllWavesCleared = function () {
    this.finish(true);
  };

  BattleScene.prototype.finish = function (win) {
    if (this.result) return;
    GL.Audio.play(win ? 'win' : 'lose');
    this.result = {
      win: win,
      kills: this.kills,
      leaked: this.leaked,
      wave: this.waves.currentWave(),
      levelId: this.levelId,
      infinite: this.isInfinite,
      daily: this.isDaily
    };
    if (!win && !this.isInfinite) this.result.stars = 0;
    else if (!this.isInfinite) {
      var ratio = this.coreHp / this.maxCoreHp;
      var stars = 1;
      if (ratio >= 0.5) stars = 2;
      if (ratio >= 0.8 && this.leaked <= 1) stars = 3;
      this.result.stars = stars;
    }
  };

  BattleScene.prototype.update = function (dt) {
    if (this.result) return;
    this.time += dt;
    for (var sk in this.skills) {
      if (this.skills[sk].cd > 0) this.skills[sk].cd -= dt;
    }

    if (this.phase === 'prep') {
      this.prepTimer -= dt;
      if (this.prepTimer <= 0) this.phase = 'battle';
    }

    if (this.phase === 'battle') {
      this.energy += (this.isInfinite ? 8 : this.level.energyPerSec) * dt;
      this.waves.update(dt);
      var cw = this.waves.currentWave();
      if (cw > this._lastWave) {
        this._lastWave = cw;
        if (!this.isInfinite) {
          this.energy += this.level.waveBonus;
          this.toast('波次奖励 +' + this.level.waveBonus + ' 绿能', '#F2C14E');
        }
      }
    }

    var i;
    for (i = 0; i < this.plants.length; i++) {
      var pl = this.plants[i];
      if (pl.temporary) {
        pl.tempLife -= dt;
        if (pl.tempLife <= 0) pl.dead = true;
      }
      pl.update(dt, this);
    }
    for (i = 0; i < this.enemies.length; i++) this.enemies[i].update(dt, this);

    // 灼烧区持续伤害
    if (this.burnZones) {
      for (i = this.burnZones.length - 1; i >= 0; i--) {
        var bz = this.burnZones[i];
        bz.life -= dt;
        bz.tick -= dt;
        if (bz.tick <= 0) {
          bz.tick = 0.5;
          for (var bi = 0; bi < this.enemies.length; bi++) {
            var be = this.enemies[bi];
            if (!be.dead && U.dist(bz.x, bz.y, be.x, be.y) <= bz.r) be.takeDamage(bz.damage * 0.5);
          }
        }
        if (bz.life <= 0) this.burnZones.splice(i, 1);
      }
    }
    if (this.phase === 'battle') this.hero.update(dt);
    for (i = 0; i < this.projectiles.length; i++) this.projectiles[i].update(dt, this);

    // 结算死亡敌人与漏怪
    for (i = this.enemies.length - 1; i >= 0; i--) {
      var e = this.enemies[i];
      if (e.dead) {
        this.energy += e.reward;
        // 究极咬咬花：击杀返还绿能
        for (var pi = 0; pi < this.plants.length; pi++) {
          var refund = GL.EvolutionSystem.killRefund(this.plants[pi]);
          if (refund) { this.energy += refund; break; }
        }
        this.kills++;
        this.emitParticles(e.x, e.y, e.boss ? 24 : 6, '#F2C14E', e.boss ? 150 : 80);
        if (e.boss || e.type === 'bucketking') GL.Achievements.check('boss_kill', {});
        GL.Audio.play('kill');
        this.enemies.splice(i, 1);
      } else if (e.reached) {
        this.coreHp -= e.coreDamage;
        this.leaked++;
        this.enemies.splice(i, 1);
        if (e.boss) GL.EvolutionSystem.applyUltimatePassive(e, this);
      }
    }
    for (i = this.projectiles.length - 1; i >= 0; i--) {
      if (this.projectiles[i].dead) this.projectiles.splice(i, 1);
    }
    for (i = this.plants.length - 1; i >= 0; i--) {
      var p = this.plants[i];
      if (p.dead) {
        if (p.slot.plant === p) p.slot.plant = null;
        GL.EvolutionSystem.applyUltimatePassive(p, this);
        this.plants.splice(i, 1);
      }
    }
    for (i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].life -= dt;
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }
    for (i = this.particles.length - 1; i >= 0; i--) {
      var pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        this.particlePool.put(pt);
      }
    }
    for (i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i].life -= dt;
      if (this.toasts[i].life <= 0) this.toasts.splice(i, 1);
    }

    if (this.coreHp <= 0) {
      this.coreHp = 0;
      this.finish(false);
    }
  };

  BattleScene.prototype.drawWorld = function (ctx) {
    this.path.draw(ctx);
    var i;
    for (i = 0; i < this.effects.length; i++) {
      var fx = this.effects[i];
      var alpha = fx.life / 0.5;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.r * (1.15 - alpha * 0.15), 0, Math.PI * 2);
      ctx.fillStyle = fx.type === 'ice' ? 'rgba(111,199,232,' + (alpha * 0.45) + ')' : 'rgba(232,96,60,' + (alpha * 0.45) + ')';
      ctx.fill();
    }
    if (this.burnZones) {
      for (i = 0; i < this.burnZones.length; i++) {
        var bz = this.burnZones[i];
        ctx.beginPath();
        ctx.arc(bz.x, bz.y, bz.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(232,96,60,' + (0.12 + 0.18 * (bz.life / bz.maxLife)) + ')';
        ctx.fill();
      }
    }
    for (i = 0; i < this.plants.length; i++) this.plants[i].draw(ctx);
    this.hero.draw(ctx);
    for (i = 0; i < this.enemies.length; i++) this.enemies[i].draw(ctx);
    for (i = 0; i < this.projectiles.length; i++) this.projectiles[i].draw(ctx);
    for (i = 0; i < this.particles.length; i++) {
      var pt = this.particles[i];
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  GL.BattleScene = BattleScene;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
