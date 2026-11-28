// 存档：版本号 + 迁移（对应文档 3.4 节 version=2 方案）
(function (root) {
  'use strict';
  var GL = root.GL;
  var KEY = 'gl_save_v2';

  function defaults() {
    return {
      version: 2,
      stars: {},
      // v0.7：第 1 关只给 2 种植物，每通关一关解锁一种
      unlockedPlants: ['beanflower', 'hardnut'],
      unlockedEvolution: { beanflower: 1, hardnut: 1 },
      settings: { heroMode: 'auto', bgm: true, sfx: true },
      daily: { lastClaimDate: '', streak: 0, lastWinDate: '' },
      infinite: { bestWave: 0, todayWave: 0, lastDate: '' },
      achievements: {},
      stats: { totalKills: 0, bossKills: 0, ultimates: 0 },
      // v0.8：玩家核心的自定义名字（照片单独存一个键，避免主存档反复写大字符串）
      core: { name: '绿野核心' }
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

    isPlantUnlocked: function (id) {
      return this.data.unlockedPlants.indexOf(id) >= 0;
    },

    // 核心形象照片：单独键存储，只存本机、不上传服务器（未成年人隐私要求）
    getCorePhoto: function () {
      return GL.Platform.getStorage('gl_core_photo') || '';
    },

    setCorePhoto: function (value) {
      GL.Platform.setStorage('gl_core_photo', value || '');
      if (GL.CoreAvatar) GL.CoreAvatar.invalidate();
    },

    getCoreName: function () {
      var cfg = GL.Config.CORE || {};
      var name = this.data.core && this.data.core.name;
      return name || cfg.defaultName || '核心';
    },

    setCoreName: function (name) {
      var cfg = GL.Config.CORE || {};
      var max = cfg.maxNameLen || 6;
      var v = String(name || '').replace(/\s+/g, '').slice(0, max);
      if (!v) return false;
      this.data.core = this.data.core || {};
      this.data.core.name = v;
      this.save();
      return true;
    },

    // 通关关卡 n 后解锁对应植物，返回本次新解锁的植物名（供结算页提示）
    unlockPlantsForLevel: function (n) {
      var gained = [];
      for (var pid in GL.Config.PLANT_UNLOCK) {
        if (GL.Config.PLANT_UNLOCK[pid] !== n) continue;
        if (this.isPlantUnlocked(pid)) continue;
        this.data.unlockedPlants.push(pid);
        if (!this.data.unlockedEvolution[pid]) this.data.unlockedEvolution[pid] = 1;
        gained.push(GL.Config.PLANTS[pid].name);
      }
      if (gained.length) this.save();
      return gained;
    },

    reset: function () {
      this.data = defaults();
      this.save();
      // 重置存档时一并清掉自定义核心形象，避免残留照片
      GL.Platform.setStorage('gl_core_photo', '');
      if (GL.CoreAvatar) GL.CoreAvatar.invalidate();
    }
  };

  GL.SaveManager = SaveManager;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
