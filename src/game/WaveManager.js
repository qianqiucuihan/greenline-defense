// 波次调度：按 delay 与组间隔生成敌人
(function (root) {
  'use strict';
  var GL = root.GL;

  function WaveManager(scene, waves) {
    this.scene = scene;
    this.waves = waves || [];
    this.index = 0;
    this.queue = [];
    this.queueTime = 0;
    this.timer = 0;
    this.active = false;
    this.finished = false;
  }

  WaveManager.prototype.start = function () {
    this.active = true;
    this.timer = this.waves.length ? this.waves[0].delay : 0;
  };

  WaveManager.prototype.loadWave = function (wave) {
    var q = [];
    (wave.groups || []).forEach(function (g) {
      for (var i = 0; i < g.count; i++) {
        q.push({ type: g.enemy, t: i * (g.interval || 1), mods: g.mods || null });
      }
    });
    q.sort(function (a, b) { return a.t - b.t; });
    this.queue = q;
    this.queueTime = 0;
    this.scene.onWaveStart(wave);
  };

  WaveManager.prototype.update = function (dt) {
    if (!this.active || this.finished) return;

    if (this.queue.length) {
      this.queueTime += dt;
      while (this.queue.length && this.queue[0].t <= this.queueTime) {
        var item = this.queue.shift();
        var mods = this.enemyModifiers();
        if (item.mods) {
          for (var k in item.mods) mods[k] = item.mods[k];
        }
        this.scene.spawnEnemy(item.type, mods);
      }
      return;
    }

    if (this.index < this.waves.length) {
      var wave = this.waves[this.index++];
      this.timer -= dt;
      if (this.timer <= 0) {
        this.loadWave(wave);
        this.timer = this.index < this.waves.length ? this.waves[this.index].delay : 0;
      }
      return;
    }

    if (this.scene.enemies.length === 0) {
      this.finished = true;
      this.scene.onAllWavesCleared();
    }
  };

  WaveManager.prototype.enemyModifiers = function () { return {}; };

  WaveManager.prototype.currentWave = function () {
    return Math.max(0, this.index);
  };

  WaveManager.prototype.totalWaves = function () { return this.waves.length; };

  GL.WaveManager = WaveManager;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
