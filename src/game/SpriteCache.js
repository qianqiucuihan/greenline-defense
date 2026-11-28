// 精灵图缓存：按需异步加载 PNG，加载完成前返回 null，由 ArtRenderer 走占位绘制
(function (root) {
  'use strict';
  var GL = root.GL;
  var cache = {};
  var BASE = 'assets/';

  function request(key, path) {
    if (cache[key] !== undefined) return;
    cache[key] = null;   // 占位，避免每帧重复发起加载
    if (GL.Platform && GL.Platform.loadImage) {
      GL.Platform.loadImage(path, function (img) { cache[key] = img; });
    }
  }

  var SpriteCache = {
    plantPath: function (type, level) { return BASE + 'plants/' + type + '_lv' + level + '.png'; },
    enemyPath: function (type) { return BASE + 'enemies/' + type + '.png'; },

    plant: function (type, level) {
      var k = 'p_' + type + '_' + level;
      request(k, this.plantPath(type, level));
      return cache[k];
    },

    enemy: function (type) {
      var k = 'e_' + type;
      request(k, this.enemyPath(type));
      return cache[k];
    },

    // 已加载数量，供测试与性能检查
    loaded: function () {
      var n = 0;
      for (var k in cache) if (cache[k]) n++;
      return n;
    },

    // 测试用：直接注入一张"图片"（Node 环境无 Image）
    inject: function (key, fakeImg) { cache[key] = fakeImg; },

    reset: function () { cache = {}; }
  };

  GL.SpriteCache = SpriteCache;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
