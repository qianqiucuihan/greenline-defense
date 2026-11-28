// 蛇形路径、塔位与阻挡位
(function (root) {
  'use strict';
  var GL = root.GL;

  // 路径中心线（从顶部入口到底部能量核心）
  var WAYPOINTS = [
    { x: 375, y: 108 }, { x: 375, y: 300 },
    { x: 140, y: 300 }, { x: 140, y: 560 },
    { x: 610, y: 560 }, { x: 610, y: 820 },
    { x: 180, y: 820 }, { x: 180, y: 1080 },
    { x: 375, y: 1080 }, { x: 375, y: 1170 }
  ];

  var TOWER_SLOTS = [
    { x: 280, y: 205 }, { x: 470, y: 205 },
    { x: 250, y: 380 }, { x: 75,  y: 450 },
    { x: 250, y: 500 }, { x: 400, y: 490 },
    { x: 540, y: 490 }, { x: 680, y: 700 },
    { x: 540, y: 745 }, { x: 400, y: 750 },
    { x: 265, y: 950 }, { x: 75,  y: 960 },
    { x: 280, y: 1130 }, { x: 470, y: 1130 }
  ];

  var BLOCK_SLOTS = [
    { x: 140, y: 440 }, { x: 610, y: 700 }, { x: 180, y: 960 }
  ];

  function PathController() {
    this.waypoints = WAYPOINTS;
    this.segments = [];
    this.totalLength = 0;
    for (var i = 0; i < WAYPOINTS.length - 1; i++) {
      var a = WAYPOINTS[i], b = WAYPOINTS[i + 1];
      var len = GL.Utils.dist(a.x, a.y, b.x, b.y);
      this.segments.push({ a: a, b: b, len: len, start: this.totalLength });
      this.totalLength += len;
    }
    this.slots = [];
    var self = this;
    TOWER_SLOTS.forEach(function (s, i) {
      self.slots.push({ id: 't' + i, x: s.x, y: s.y, type: 'tower', plant: null });
    });
    BLOCK_SLOTS.forEach(function (s, i) {
      self.slots.push({ id: 'b' + i, x: s.x, y: s.y, type: 'block', plant: null });
    });
    this.core = { x: 375, y: 1170 };
  }

  PathController.prototype.positionAt = function (distance) {
    var d = GL.Utils.clamp(distance, 0, this.totalLength);
    for (var i = 0; i < this.segments.length; i++) {
      var seg = this.segments[i];
      if (d <= seg.start + seg.len || i === this.segments.length - 1) {
        var t = seg.len ? (d - seg.start) / seg.len : 0;
        return {
          x: seg.a.x + (seg.b.x - seg.a.x) * t,
          y: seg.a.y + (seg.b.y - seg.a.y) * t,
          angle: Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x)
        };
      }
    }
    return { x: this.core.x, y: this.core.y, angle: Math.PI / 2 };
  };

  // 空中单位直线通道：从右侧到核心
  PathController.prototype.airPath = function (progress) {
    return { x: 720 - 345 * progress, y: 180 + (this.core.y - 180) * progress };
  };

  PathController.prototype.draw = function (ctx) {
    var self = this;
    // 草地底
    ctx.fillStyle = '#93CF63';
    ctx.fillRect(0, GL.DESIGN.fieldTop, GL.DESIGN.width, GL.DESIGN.fieldBottom - GL.DESIGN.fieldTop);

    // 路径（宽 140）
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#C9A86B';
    ctx.lineWidth = 140;
    ctx.beginPath();
    ctx.moveTo(this.waypoints[0].x, this.waypoints[0].y);
    for (var i = 1; i < this.waypoints.length; i++) ctx.lineTo(this.waypoints[i].x, this.waypoints[i].y);
    ctx.stroke();
    ctx.strokeStyle = '#DCC191';
    ctx.lineWidth = 124;
    ctx.stroke();

    // 空中通道虚线
    ctx.setLineDash([12, 14]);
    ctx.strokeStyle = 'rgba(123,107,176,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(720, 180);
    ctx.lineTo(this.core.x, this.core.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // 核心
    ctx.beginPath();
    ctx.arc(this.core.x, this.core.y, 36, 0, Math.PI * 2);
    ctx.fillStyle = '#4FC3F7';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    GL.Utils.text(ctx, '核心', this.core.x, this.core.y, 16, '#FFFFFF', 'center', '500');

    // 塔位与阻挡位
    this.slots.forEach(function (s) {
      var isBlock = s.type === 'block';
      ctx.beginPath();
      ctx.arc(s.x, s.y, isBlock ? 34 : 32, 0, Math.PI * 2);
      ctx.fillStyle = s.plant ? 'rgba(255,255,255,0.30)' : (isBlock ? 'rgba(217,160,91,0.45)' : 'rgba(255,255,255,0.38)');
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = s.plant ? 'rgba(255,255,255,0.6)' : (isBlock ? '#8A5A26' : '#3B6D11');
      ctx.stroke();
      if (!s.plant && !isBlock) {
        GL.Utils.text(ctx, '+', s.x, s.y - 1, 26, 'rgba(59,109,17,0.75)', 'center', '500');
      }
    });
  };

  GL.PathController = PathController;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
