// 融合进化系统：线性 4 级 + 究极（对应文档 2.4.1 节，v0.6 补齐 7 种究极技能）
(function (root) {
  'use strict';
  var GL = root.GL;

  var EvolutionSystem = {
    maxLevel: 5,

    getStats: function (typeId, level) {
      var cfg = GL.Config.PLANTS[typeId];
      var evo = GL.Config.EVOLUTION;
      var i = GL.Utils.clamp(level, 1, 5) - 1;
      return {
        name: evo.names[typeId][i],
        damage: cfg.damage * evo.damageMul[i],
        hp: cfg.hp * evo.hpMul[i],
        size: 1 + evo.sizeAdd[i],
        ultimate: i === 4,
        skill: i === 4 ? evo.ultimate[typeId] : ''
      };
    },

    costTo: function (level) {
      return GL.Config.EVOLUTION.cost[GL.Utils.clamp(level, 1, 5) - 1];
    },

    isUnlocked: function (level) {
      var stars = GL.SaveManager.getStars();
      return stars >= GL.Config.EVOLUTION.unlockAt[GL.Utils.clamp(level, 1, 5) - 1];
    },

    isUltimate: function (plant) { return !!plant && plant.level >= 5; },

    fx: function (typeId) {
      return GL.Config.EVOLUTION.ultimateFx[typeId] || {};
    },

    // 究极形态死亡被动：目前硬壳果「被摧毁时爆炸冰冻」
    applyUltimatePassive: function (plant, scene) {
      if (!this.isUltimate(plant)) return;
      if (plant.type === 'hardnut' && plant.dead) {
        var f = this.fx('hardnut');
        scene.explode(plant.x, plant.y, f.deathRadius, f.deathDamage, 'ice');
        for (var i = 0; i < scene.enemies.length; i++) {
          var e = scene.enemies[i];
          if (!e.dead && GL.Utils.dist(plant.x, plant.y, e.x, e.y) <= f.deathRadius) {
            e.applySlow(0.5, f.freeze);
          }
        }
      }
    },

    // 究极形态攻击修正：返回投射物参数覆盖
    attackOverride: function (plant) {
      if (!this.isUltimate(plant)) return null;
      var cfg = plant.cfg;
      var f = this.fx(plant.type);
      var out = {};
      if (plant.type === 'beanflower') out.chain = f.pierce;
      if (plant.type === 'vine') out.chain = (cfg.chain || 0) + f.chainBonus;
      if (plant.type === 'frostmush') { out.slow = f.slow; out.slowTime = 2; }
      if (plant.type === 'dandelion') out.canHitStealth = f.canHitStealth;
      return out;
    },

    // 究极焰樱桃：爆炸范围放大并留下灼烧区
    onExplode: function (plant, scene) {
      if (!this.isUltimate(plant) || plant.type !== 'flamecherry') return null;
      var f = this.fx('flamecherry');
      scene.addBurnZone(plant.x, plant.y, plant.cfg.range * f.radiusMul, f.burnDamage, f.burnDuration);
      return f.radiusMul;
    },

    // 究极咬咬花：咀嚼减半，击杀返还绿能（击杀返还在 BattleScene 结算处调用）
    chewTime: function (plant) {
      if (!this.isUltimate(plant) || plant.type !== 'chomper') return plant.cfg.interval;
      return plant.cfg.interval * this.fx('chomper').chewMul;
    },

    killRefund: function (plant) {
      if (!this.isUltimate(plant) || plant.type !== 'chomper') return 0;
      return this.fx('chomper').killRefund;
    },

    // 究极霜绒菇：周期性冰晶伤害
    tick: function (plant, dt, scene) {
      if (!this.isUltimate(plant) || plant.type !== 'frostmush') return;
      var f = this.fx('frostmush');
      plant._shardTimer = (plant._shardTimer || 0) - dt;
      if (plant._shardTimer > 0) return;
      plant._shardTimer = f.shardInterval;
      for (var i = 0; i < scene.enemies.length; i++) {
        var e = scene.enemies[i];
        if (!e.dead && GL.Utils.dist(plant.x, plant.y, e.x, e.y) <= plant.cfg.range * plant.size) {
          e.takeDamage(f.shardDamage);
          e.applySlow(f.slow, f.slowTime || 2);
        }
      }
    }
  };

  GL.EvolutionSystem = EvolutionSystem;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
