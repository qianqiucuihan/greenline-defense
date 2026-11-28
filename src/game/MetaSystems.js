// 元系统：成就判定、每日挑战关卡生成、英雄队长
(function (root) {
  'use strict';
  var GL = root.GL;

  // ---------------- 成就 ----------------
  var Achievements = {
    isUnlocked: function (id) { return !!GL.SaveManager.data.achievements[id]; },

    unlock: function (id) {
      if (this.isUnlocked(id)) return false;
      GL.SaveManager.data.achievements[id] = true;
      GL.SaveManager.save();
      GL.Audio.play('achieve');
      if (GL.UI) GL.UI.achievementToast = { id: id, life: 3.0 };
      GL.Analytics.record('achievement_unlock', { id: id });
      return true;
    },

    // 事件驱动判定，参数来自战斗结算/养成动作
    check: function (event, data) {
      var cfg = GL.Config.ACHIEVEMENTS;
      var self = this;
      var hitIds = [];
      cfg.forEach(function (a) {
        if (self.isUnlocked(a.id)) return;
        var ok = false;
        switch (a.check) {
          case 'winAny':     ok = event === 'level_end' && data.win; break;
          case 'threeStar':  ok = event === 'level_end' && data.stars >= 3; break;
          case 'ultimate':   ok = event === 'ultimate' && data.count >= 1; break;
          case 'chapter1':
            if (event === 'level_end') {
              var all = true;
              for (var i = 1; i <= 12; i++) if (!(GL.SaveManager.data.stars['1-' + i] > 0)) { all = false; break; }
              ok = all;
            }
            break;
          case 'infinite10': ok = event === 'infinite_end' && data.wave >= 10; break;
          case 'infinite30': ok = event === 'infinite_end' && data.wave >= 30; break;
          case 'bossKill':   ok = event === 'boss_kill'; break;
          case 'allPlants':
            ok = GL.Config.plantList.every(function (p) {
              return GL.SaveManager.data.unlockedPlants.indexOf(p) >= 0;
            });
            break;
          default: break;
        }
        if (ok) hitIds.push(a.id);
      });
      hitIds.forEach(function (id) { self.unlock(id); });
      return hitIds;
    },

    progress: function () {
      var got = 0;
      GL.Config.ACHIEVEMENTS.forEach(function (a) { if (GL.SaveManager.data.achievements[a.id]) got++; });
      return { got: got, total: GL.Config.ACHIEVEMENTS.length };
    }
  };

  // ---------------- 每日挑战 ----------------
  var DailyChallenge = {
    todayKey: function () {
      var d = new Date();
      return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    },

    // 用日期生成确定性伪随机，保证同一天所有玩家关卡一致
    seedFromDate: function (key) {
      var h = 0;
      for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
      return h;
    },

    makeLevel: function () {
      var key = this.todayKey();
      var seed = this.seedFromDate(key);
      var rnd = function (n) { return (seed >> (n % 16)) % n; };
      var cfg = GL.Config.DAILY;
      var waves = [];
      for (var w = 1; w <= cfg.waves; w++) {
        var groups = [
          { enemy: 'zombie', count: 6 + w * 2, interval: 1.2 },
          { enemy: 'runner', count: 2 + rnd(w + 3), interval: 1.0 }
        ];
        if (w >= 3) groups.push({ enemy: 'bat', count: 2 + rnd(w + 5), interval: 1.1 });
        if (w >= 5) groups.push({ enemy: 'cone', count: 3 + rnd(w + 7), interval: 1.2 });
        if (w === Math.ceil(cfg.waves * 0.6)) {
          groups.push({ enemy: 'cone', count: 1, interval: 1, mods: { hpMul: 3, scale: 1.7, rewardMul: 4, miniBoss: true } });
        }
        if (w === cfg.waves) {
          groups.push({ enemy: 'bucketking', count: 1, interval: 1, mods: { hpMul: 0.8 + rnd(w) * 0.03 } });
        }
        waves.push({ id: w, delay: w === 1 ? 0 : 10, groups: groups });
      }
      return {
        id: 'daily-' + key,
        name: '每日挑战 · ' + key,
        prepTime: 16,
        startEnergy: cfg.startEnergy,
        energyPerSec: 8,
        waveBonus: 80,
        coreHp: cfg.coreHp,
        isDaily: true,
        waves: waves
      };
    },

    isDoneToday: function () {
      return GL.SaveManager.data.daily.lastWinDate === this.todayKey();
    },

    claim: function () {
      var key = this.todayKey();
      var d = GL.SaveManager.data.daily;
      if (d.lastWinDate !== key) {
        d.lastWinDate = key;
        d.streak = d.lastClaimDate === key ? d.streak : Math.min(30, d.streak + 1);
        d.lastClaimDate = key;
        GL.SaveManager.save();
      }
    }
  };

  // ---------------- 英雄队长 ----------------
  function Hero(scene) {
    this.scene = scene;
    this.cfg = GL.Config.HERO;
    this.x = 375;
    this.y = 1120;
    this.hp = this.cfg.hp;
    this.maxHp = this.cfg.hp;
    this.timer = 0;
    this.flash = 0;
    this.mode = (GL.SaveManager.data.settings.heroMode || 'auto');
  }

  Hero.prototype.update = function (dt) {
    if (this.flash > 0) this.flash -= dt;
    this.timer -= dt;
    if (this.timer > 0) return;

    // 自动攻击射程内最靠近终点的敌人（半手动模式下也可手动点击附近敌人集火）
    var target = null;
    var best = -1;
    for (var i = 0; i < this.scene.enemies.length; i++) {
      var e = this.scene.enemies[i];
      if (e.dead) continue;
      if (GL.Utils.dist(this.x, this.y, e.x, e.y) > this.cfg.range) continue;
      if (e.dist > best) { best = e.dist; target = e; }
    }
    if (!target) return;
    this.timer = this.cfg.interval;
    this.flash = 0.15;
    this.scene.applyDamage(target, this.cfg.damage, null);
  };

  Hero.prototype.draw = function (ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fillStyle = this.flash > 0 ? '#FFFFFF' : '#3C3489';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -10); ctx.lineTo(30, -34);
    ctx.lineWidth = 5; ctx.strokeStyle = '#F2C14E'; ctx.stroke();
    ctx.beginPath();
    ctx.arc(-8, -4, 3, 0, Math.PI * 2);
    ctx.arc(8, -4, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.restore();
  };

  GL.Achievements = Achievements;
  GL.DailyChallenge = DailyChallenge;
  GL.Hero = Hero;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
