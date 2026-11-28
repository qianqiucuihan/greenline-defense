// 融合进化系统：线性 4 级 + 究极（对应文档 2.4.1 节）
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

    // 究极形态的专属被动，在场景层结算
    applyUltimatePassive: function (plant, scene) {
      if (plant.level < 5) return;
      if (plant.type === 'hardnut' && plant.dead) {
        scene.explode(plant.x, plant.y, 160, 200, 'ice');
      }
    }
  };

  GL.EvolutionSystem = EvolutionSystem;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
