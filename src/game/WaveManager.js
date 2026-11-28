// 波次调度：统一时间轴，波次重叠生成（v0.7 修复"节奏太慢"）
// 旧实现在上一波生成期间暂停下一波计时，导致一波打完要等很久；改为绝对时间排程。
(function (root) {
  'use strict';
  var GL = root.GL;

  function WaveManager(scene, waves) {
    this.scene = scene;
    this.waves = waves || [];
    this.events = [];       // 全局生成事件，按绝对时间排序
    this.eventIndex = 0;
    this.time = 0;          // 战斗已进行时间
    this.current = 0;       // 当前波次（1-based）
    this.startedWaves = {}; // 已播报的波次
    this.active = false;
    this.finished = false;
    this._buildSchedule();
  }

  // 把每波展开成绝对时间events：第 n 波起始 = 前 n-1 波 delay 累加
  WaveManager.prototype._buildSchedule = function () {
    var ev = [];
    var cursor = 0;
    this.waveStarts = [];
    for (var wi = 0; wi < this.waves.length; wi++) {
      var w = this.waves[wi];
      cursor += (wi === 0 ? (w.delay || 0) : (this.waves[wi].gap !== undefined ? this.waves[wi].gap : 4.5));
      this.waveStarts.push(cursor);
      (w.groups || []).forEach(function (g) {
        for (var i = 0; i < g.count; i++) {
          ev.push({
            t: cursor + i * (g.interval || 1),
            type: g.enemy,
            mods: g.mods || null,
            wave: w.id
          });
        }
      });
    }
    ev.sort(function (a, b) { return a.t - b.t; });
    this.events = ev;
    this.totalDuration = cursor;
  };

  WaveManager.prototype.start = function () { this.active = true; };

  WaveManager.prototype.update = function (dt) {
    if (!this.active || this.finished) return;
    this.time += dt;

    // 到点的生成事件全部触发（波次之间自然重叠）
    while (this.eventIndex < this.events.length && this.events[this.eventIndex].t <= this.time) {
      var e = this.events[this.eventIndex++];
      var mods = this.enemyModifiers();
      if (e.mods) for (var k in e.mods) mods[k] = e.mods[k];
      this.scene.spawnEnemy(e.type, mods);
    }

    // 波次播报：按当前时间落在哪一波
    for (var i = 0; i < this.waveStarts.length; i++) {
      if (this.time >= this.waveStarts[i] && !this.startedWaves[i]) {
        this.startedWaves[i] = true;
        this.current = i + 1;
        this.scene.onWaveStart(this.waves[i]);
      }
    }

    // 全部事件生成完 且 场上清空 → 通关
    if (this.eventIndex >= this.events.length && this.scene.enemies.length === 0) {
      this.finished = true;
      this.scene.onAllWavesCleared();
    }
  };

  WaveManager.prototype.enemyModifiers = function () { return {}; };
  WaveManager.prototype.currentWave = function () { return this.current; };
  WaveManager.prototype.totalWaves = function () { return this.waves.length; };

  GL.WaveManager = WaveManager;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
