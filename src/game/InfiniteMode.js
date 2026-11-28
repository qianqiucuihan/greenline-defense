// 无限僵尸模式：动态波次、难度曲线与补给（对应文档 2.9 节）
(function (root) {
  'use strict';
  var GL = root.GL;

  function InfiniteMode(scene) {
    this.scene = scene;
    this.wave = 0;
    this.queue = [];
    this.queueTime = 0;
    this.gap = 3;
    this.damageBonus = 0;
    this.finished = false;
    this.active = false;
  }

  InfiniteMode.prototype.start = function () {
    this.active = true;
    this.gap = 3;
  };

  InfiniteMode.prototype.enemyModifiers = function () {
    var c = GL.Config.INFINITE;
    var w = Math.max(1, this.wave);
    return {
      hpMul: 1 + c.hpGrowth * (w - 1),
      speedMul: Math.min(c.speedCap, 1 + c.speedGrowth * (w - 1)),
      dropMul: 1 + c.dropGrowth * w
    };
  };

  InfiniteMode.prototype.generateGroups = function () {
    var w = ++this.wave;
    var groups = [];
    groups.push({ enemy: 'zombie', count: 6 + w * 2, interval: Math.max(0.45, 1.25 - w * 0.012) });
    if (w >= 2) groups.push({ enemy: 'runner', count: 2 + Math.floor(w * 0.6), interval: 0.9 });
    if (w >= 3) groups.push({ enemy: 'bat', count: 1 + Math.floor(w * 0.5), interval: 1.0 });
    if (w >= 5) groups.push({ enemy: 'cone', count: Math.floor(w * 0.6), interval: 1.1 });
    if (w >= 7) groups.push({ enemy: 'stealth', count: Math.floor(w * 0.35), interval: 1.3 });
    if (w >= 10) groups.push({ enemy: 'healer', count: Math.floor(w * 0.15), interval: 1.6 });
    if (w % 5 === 0) groups.push({ enemy: 'bucket', count: 2 + Math.floor(w / 5), interval: 1.0 });
    if (w % 10 === 0) groups.push({ enemy: 'boss', count: Math.floor(w / 10), interval: 2.0 });
    return groups;
  };

  InfiniteMode.prototype.loadWave = function () {
    var groups = this.generateGroups();
    var q = [];
    groups.forEach(function (g) {
      for (var i = 0; i < g.count; i++) q.push({ type: g.enemy, t: i * (g.interval || 1) });
    });
    q.sort(function (a, b) { return a.t - b.t; });
    this.queue = q;
    this.queueTime = 0;
    this.scene.onWaveStart({ id: this.wave });
  };

  InfiniteMode.prototype.update = function (dt) {
    if (!this.active || this.finished) return;

    if (this.queue.length) {
      this.queueTime += dt;
      while (this.queue.length && this.queue[0].t <= this.queueTime) {
        if (this.scene.enemies.length >= GL.Config.INFINITE.maxAlive) break;
        var item = this.queue.shift();
        this.scene.spawnEnemy(item.type, this.enemyModifiers());
      }
      return;
    }

    if (this.scene.enemies.length > 0) return;

    this.gap -= dt;
    if (this.gap <= 0) {
      this.loadWave();
      this.gap = this.wave % 10 === 0 ? 10 : 6;
      if (this.wave % GL.Config.INFINITE.supplyEvery === 0) this.supply();
    }
  };

  InfiniteMode.prototype.supply = function () {
    this.damageBonus = Math.min(1.0, this.damageBonus + 0.10);
    this.scene.energy += 200;
    this.scene.coreHp = Math.min(this.scene.maxCoreHp + 10, this.scene.coreHp + 2);
    this.scene.toast('补给！绿能 +200，伤害 +10%', '#F2C14E');
  };

  InfiniteMode.prototype.currentWave = function () { return this.wave; };
  InfiniteMode.prototype.totalWaves = function () { return 0; };

  GL.InfiniteMode = InfiniteMode;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
