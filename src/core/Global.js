// 全局命名空间与通用工具（浏览器 / 微信小游戏 / 抖音小游戏共用）
(function (root) {
  'use strict';
  var GL = root.GL || (root.GL = {});
  GL.root = root;

  GL.DESIGN = {
    width: 750,
    height: 1334,
    topHud: 110,
    bottomBar: 130,
    fieldTop: 110,
    fieldBottom: 1204
  };

  GL.Scene = {
    MENU: 'menu',
    LEVELS: 'levels',
    BATTLE: 'battle',
    RESULT: 'result',
    CODEX: 'codex',
    ACHIEVEMENTS: 'achievements',
    DAILY: 'daily',
    SETTINGS: 'settings',
    CORE: 'core',
    INFINITE_RESULT: 'infiniteResult'
  };

  GL.Utils = {
    clamp: function (v, a, b) { return v < a ? a : (v > b ? b : v); },
    dist: function (x1, y1, x2, y2) { var dx = x1 - x2, dy = y1 - y2; return Math.sqrt(dx * dx + dy * dy); },
    rand: function (a, b) { return a + Math.random() * (b - a); },
    randInt: function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    choice: function (arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    inRect: function (x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; },
    inCircle: function (x, y, cx, cy, radius) { return GL.Utils.dist(x, y, cx, cy) <= radius; },
    roundRect: function (ctx, x, y, w, h, r) {
      var rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    },
    fillRound: function (ctx, x, y, w, h, r, color) {
      GL.Utils.roundRect(ctx, x, y, w, h, r);
      ctx.fillStyle = color;
      ctx.fill();
    },
    text: function (ctx, str, x, y, size, color, align, weight) {
      ctx.font = (weight || '400') + ' ' + size + 'px sans-serif';
      ctx.fillStyle = color || '#2C2C2A';
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(str, x, y);
    }
  };
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
