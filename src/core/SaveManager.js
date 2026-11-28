// 存档：版本号 + 迁移（对应文档 3.4 节 version=2 方案）
(function (root) {
  'use strict';
  var GL = root.GL;
  var KEY = 'gl_save_v2';

  function defaults() {
    return {
      version: 2,
      stars: {},
      unlockedPlants: ['beanflower', 'hardnut', 'frostmush'],
      unlockedEvolution: { beanflower: 1, hardnut: 1, frostmush: 1 },
      settings: { heroMode: 'auto', bgm: true, sfx: true },
      daily: { lastClaimDate: '', streak: 0, lastWinDate: '' },
      infinite: { bestWave: 0, todayWave: 0, lastDate: '' },
      achievements: {},
      stats: { totalKills: 0, bossKills: 0, ultimates: 0 }
    };
  }

  var SaveManager = {
    data: defaults(),

    load: function () {
      var raw = GL.Platform.getStorage(KEY);
      if (!raw) { this.data = defaults(); return this.data; }
      try {
        var parsed = JSON.parse(raw);
        var fresh = defaults();
        // 字段级合并，保证旧存档新增字段有默认值
        for (var k in fresh) {
          if (parsed[k] === undefined) parsed[k] = fresh[k];
          else if (fresh[k] && typeof fresh[k] === 'object' && !Array.isArray(fresh[k])) {
            for (var kk in fresh[k]) {
              if (parsed[k][kk] === undefined) parsed[k][kk] = fresh[k][kk];
            }
          }
        }
        parsed.version = 2;
        this.data = parsed;
      } catch (e) {
        this.data = defaults();
      }
      return this.data;
    },

    save: function () {
      GL.Platform.setStorage(KEY, JSON.stringify(this.data));
    },

    getStars: function () {
      var total = 0;
      for (var k in this.data.stars) total += this.data.stars[k];
      return total;
    },

    isInfiniteUnlocked: function () {
      return this.getStars() >= 15 || !!this.data.stars['1-12'];
    },

    reset: function () {
      this.data = defaults();
      this.save();
    }
  };

  GL.SaveManager = SaveManager;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
