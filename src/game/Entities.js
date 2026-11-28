// 植物 / 敌人 / 投射物实体（对应文档 2.4、2.5 与 3.4 节）
(function (root) {
  'use strict';
  var GL = root.GL;
  var U = GL.Utils;

  // ---------------- 植物 ----------------
  function Plant(slot, typeId) {
    this.slot = slot;
    this.type = typeId;
    this.cfg = GL.Config.PLANTS[typeId];
    this.level = 1;
    this.x = slot.x;
    this.y = slot.y;
    this.timer = 0;
    this.flash = 0;
    this.chew = 0;
    this.dead = false;
    this.applyStats();
  }

  Plant.prototype.applyStats = function () {
    var s = GL.EvolutionSystem.getStats(this.type, this.level);
    this.maxHp = s.hp;
    this.hp = this.hp === undefined ? s.hp : Math.min(this.hp, s.hp) + (s.hp - (this._prevHp || s.hp));
    this.damage = s.damage;
    this._prevHp = s.hp;
    this.name = s.name;
    this.size = 1 + GL.Config.EVOLUTION.sizeAdd[this.level - 1];
  };

  Plant.prototype.evolve = function () {
    if (this.level >= 5) return false;
    this.level++;
    this.applyStats();
    this.flash = 0.6;
    return true;
  };

  Plant.prototype.takeDamage = function (dmg) {
    this.hp -= dmg;
    this.flash = 0.18;
    if (this.hp <= 0) this.dead = true;
  };

  Plant.prototype.update = function (dt, scene) {
    if (this.flash > 0) this.flash -= dt;
    if (this.chew > 0) { this.chew -= dt; return; }
    this.timer -= dt;
    GL.EvolutionSystem.tick(this, dt, scene);
    if (this.timer > 0 || this.damage <= 0) return;

    var cfg = this.cfg;
    var target = null;
    var candidates = scene.enemies;
    var best = -1;
    for (var i = 0; i < candidates.length; i++) {
      var e = candidates[i];
      if (e.dead) continue;
      var ov = GL.EvolutionSystem.attackOverride(this);
      var canHitStealth = cfg.role === 'aoe' || cfg.role === 'chain' || (ov && ov.canHitStealth);
      if (e.stealthActive && !canHitStealth) continue;
      // 究极蒲公英：对空专精仍保留，但破隐时可锁定隐身地面单位
      var airCheck = cfg.airOnly && !(ov && ov.canHitStealth);
      if (airCheck ? !e.flying : e.flying) continue;
      var d = U.dist(this.x, this.y, e.x, e.y);
      if (d > cfg.range * this.size) continue;
      var score = e.dist;
      if (score > best) { best = score; target = e; }
    }
    if (!target) return;

    this.timer = cfg.interval;
    if (cfg.oneShot) {
      var radius = cfg.range * this.size;
      var mul = GL.EvolutionSystem.onExplode(this, scene);
      if (mul) radius *= mul;
      scene.explode(this.x, this.y, radius, this.damage, 'fire');
      this.dead = true;
      return;
    }
    if (cfg.role === 'melee') {
      this.chew = GL.EvolutionSystem.chewTime(this);
      scene.applyDamage(target, this.damage, null);
      return;
    }
    scene.spawnProjectile(this, target, this.damage);
  };

  Plant.prototype.draw = function (ctx) {
    // 程序化美术：35 个形态，按植物类型与进化等级绘制不同造型
    GL.ArtRenderer.drawPlant(ctx, this);
  };

  // ---------------- 敌人 ----------------
  function Enemy(typeId, opts) {
    opts = opts || {};
    var cfg = GL.Config.ENEMIES[typeId];
    this.type = typeId;
    this.cfg = cfg;
    this.maxHp = cfg.hp * (opts.hpMul || 1);
    this.hp = this.maxHp;
    this.baseSpeed = cfg.speed * (opts.speedMul || 1);
    this.reward = cfg.reward * (opts.dropMul || 1) * (opts.rewardMul || 1);
    this.dist = opts.dist || 0;
    this.flying = !!cfg.flying;
    this.boss = !!cfg.boss;
    this.miniBoss = !!opts.miniBoss;
    this.scale = opts.scale || 1;
    this.slowResist = cfg.slowResist || 0;
    this.summonEvery = cfg.summonEvery || 0;
    this.summonTimer = this.summonEvery;
    this.coreDamage = cfg.coreDamage || (cfg.boss ? 5 : 1);
    this.healer = !!cfg.healer;
    this.stealth = !!cfg.stealth;
    this.stealthActive = false;
    this.stealthTimer = 8;
    this.slowRate = 0;
    this.slowTimer = 0;
    this.blockTarget = null;
    this.dead = false;
    this.reached = false;
    this.x = 375;
    this.y = 108;
    this.hitFlash = 0;
  }

  Enemy.prototype.applySlow = function (rate, time) {
    var effective = rate * (1 - this.slowResist);
    if (effective >= this.slowRate || this.slowTimer <= 0) {
      this.slowRate = Math.max(this.slowRate, effective);
      this.slowTimer = Math.max(this.slowTimer, time);
    }
  };

  Enemy.prototype.takeDamage = function (dmg) {
    var real = dmg * (1 - (this.cfg.armor || 0));
    this.hp -= real;
    this.hitFlash = 0.12;
    if (this.hp <= 0) this.dead = true;
  };

  Enemy.prototype.update = function (dt, scene) {
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) this.slowRate = 0;
    }
    if (this.stealth) {
      this.stealthTimer -= dt;
      if (this.stealthTimer <= 0) {
        this.stealthActive = !this.stealthActive;
        this.stealthTimer = this.stealthActive ? 1.5 : 8;
      }
    }

    if (this.blockTarget && !this.blockTarget.dead) {
      this.blockTarget.takeDamage((this.boss ? 45 : 18) * dt);
      return;
    }
    this.blockTarget = null;

    if (this.flying) {
      var p = scene.path.totalLength > 0 ? U.clamp(this.dist / 900, 0, 1) : 0;
      var pos = scene.path.airPath(p);
      this.x = pos.x; this.y = pos.y;
      this.dist += this.baseSpeed * (1 - this.slowRate) * dt;
      if (p >= 1) this.reached = true;
      return;
    }

    this.dist += this.baseSpeed * (1 - this.slowRate) * dt;
    var pp = scene.path.positionAt(this.dist);
    this.x = pp.x; this.y = pp.y;
    if (this.dist >= scene.path.totalLength) this.reached = true;

    // 阻挡位拦截
    if (!this.flying) {
      for (var i = 0; i < scene.path.slots.length; i++) {
        var s = scene.path.slots[i];
        if (s.type !== 'block' || !s.plant || s.plant.dead) continue;
        if (U.dist(this.x, this.y, s.x, s.y) < 38) {
          this.blockTarget = s.plant;
          break;
        }
      }
    }

    if (this.healer) {
      for (var j = 0; j < scene.enemies.length; j++) {
        var other = scene.enemies[j];
        if (other === this || other.dead) continue;
        if (U.dist(this.x, this.y, other.x, other.y) < 130 && other.hp < other.maxHp) {
          other.hp = Math.min(other.maxHp, other.hp + 20 * dt);
        }
      }
    }

    // 大 Boss 召唤小弟：数量受场上敌人数限制，避免性能雪崩
    if (this.summonEvery && scene.enemies.length < GL.Config.INFINITE.maxAlive - 4) {
      this.summonTimer -= dt;
      if (this.summonTimer <= 0) {
        this.summonTimer = this.summonEvery;
        for (var s = 0; s < this.cfg.summonCount; s++) {
          scene.spawnEnemy(this.cfg.summonType, { dist: Math.max(0, this.dist - 30 - s * 20) });
        }
        scene.toast('铁桶王召唤了援军！', '#F09595');
      }
    }
  };

  Enemy.prototype.draw = function (ctx) {
    var cfg = this.cfg;
    var r = cfg.radius * this.scale;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.globalAlpha = this.stealthActive ? 0.42 : 1;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = this.hitFlash > 0 ? '#FFFFFF' : cfg.color;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = this.stealthActive ? '#F2C14E' : '#3C3A34';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-r * 0.32, -r * 0.12, 3, 0, Math.PI * 2);
    ctx.arc(r * 0.32, -r * 0.12, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#1F2A1B';
    ctx.fill();
    if (this.flying) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(-r, -r * 0.8, 12, 5, -0.4, 0, Math.PI * 2);
      ctx.ellipse(r, -r * 0.8, 12, 5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 铁桶王：铁桶头盔 + 金色王冠 + 肩甲，全部几何图形绘制
    if (this.type === 'bucketking') {
      ctx.fillStyle = '#6E7B8C';
      ctx.fillRect(-r * 0.78, -r * 1.15, r * 1.56, r * 0.62);
      ctx.fillStyle = '#B9C4D0';
      ctx.fillRect(-r * 0.78, -r * 1.15, r * 1.56, r * 0.14);
      ctx.fillStyle = '#F2C14E';
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 1.15);
      ctx.lineTo(-r * 0.6, -r * 1.55);
      ctx.lineTo(-r * 0.2, -r * 1.3);
      ctx.lineTo(0, -r * 1.68);
      ctx.lineTo(r * 0.2, -r * 1.3);
      ctx.lineTo(r * 0.6, -r * 1.55);
      ctx.lineTo(r * 0.6, -r * 1.15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5C6478';
      ctx.beginPath();
      ctx.arc(-r * 0.92, r * 0.2, r * 0.34, 0, Math.PI * 2);
      ctx.arc(r * 0.92, r * 0.2, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.miniBoss) {
      // 小 Boss：红色三角旗标记，表明是强化版
      ctx.fillStyle = '#E24B4A';
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r - 4);
      ctx.lineTo(-r * 0.5, -r - 20);
      ctx.lineTo(r * 0.35, -r - 12);
      ctx.closePath();
      ctx.fill();
    }

    var bw = r * 2;
    ctx.fillStyle = '#00000066';
    ctx.fillRect(-r, -r - (this.boss ? 22 : 12), bw, 5);
    ctx.fillStyle = this.boss ? '#E24B4A' : '#F09595';
    ctx.fillRect(-r, -r - (this.boss ? 22 : 12), bw * Math.max(0, this.hp / this.maxHp), 5);
    ctx.restore();
  };

  // ---------------- 投射物 ----------------
  function Projectile(x, y, target, damage, opts) {
    opts = opts || {};
    this.x = x; this.y = y;
    this.target = target;
    this.damage = damage;
    this.speed = opts.speed || 420;
    this.slow = opts.slow || 0;
    this.slowTime = opts.slowTime || 0;
    this.chain = opts.chain || 0;
    this.color = opts.color || '#F2C14E';
    this.dead = false;
  }

  Projectile.prototype.update = function (dt, scene) {
    if (!this.target || this.target.dead) { this.dead = true; return; }
    var dx = this.target.x - this.x;
    var dy = this.target.y - this.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d < 10) {
      scene.applyDamage(this.target, this.damage, this);
      if (this.slow > 0) this.target.applySlow(this.slow, this.slowTime);
      this.dead = true;
      return;
    }
    var step = this.speed * dt;
    this.x += dx / d * step;
    this.y += dy / d * step;
  };

  Projectile.prototype.draw = function (ctx) {
    ctx.beginPath();
    ctx.arc(this.x, this.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
  };

  GL.Plant = Plant;
  GL.Enemy = Enemy;
  GL.Projectile = Projectile;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
