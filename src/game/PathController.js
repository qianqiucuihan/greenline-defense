// 蛇形路径、塔位与阻挡位
(function (root) {
  'use strict';
  var GL = root.GL;
  var U = GL.Utils;

  // v0.7：4 套地图，按关卡轮换；每套含路径、塔位、阻挡位与草地色调
  var MAPS = [
    {
      name: '绿野小径', grass: '#93CF63',
      waypoints: [
        { x: 375, y: 108 }, { x: 375, y: 300 },
        { x: 140, y: 300 }, { x: 140, y: 560 },
        { x: 610, y: 560 }, { x: 610, y: 820 },
        { x: 180, y: 820 }, { x: 180, y: 1080 },
        { x: 375, y: 1080 }, { x: 375, y: 1170 }
      ],
      towers: [
        { x: 280, y: 205 }, { x: 470, y: 205 }, { x: 250, y: 380 }, { x: 75, y: 450 },
        { x: 250, y: 500 }, { x: 400, y: 490 }, { x: 540, y: 490 }, { x: 680, y: 700 },
        { x: 540, y: 745 }, { x: 400, y: 750 }, { x: 265, y: 950 }, { x: 75, y: 960 },
        { x: 280, y: 1130 }, { x: 470, y: 1130 }
      ],
      blocks: [{ x: 140, y: 440 }, { x: 610, y: 700 }, { x: 180, y: 960 }]
    },
    {
      name: '蜿蜒河谷', grass: '#A8D98A',
      waypoints: [
        { x: 120, y: 108 }, { x: 120, y: 340 },
        { x: 620, y: 340 }, { x: 620, y: 600 },
        { x: 120, y: 600 }, { x: 120, y: 860 },
        { x: 620, y: 860 }, { x: 620, y: 1080 },
        { x: 375, y: 1080 }, { x: 375, y: 1170 }
      ],
      towers: [
        { x: 260, y: 205 }, { x: 430, y: 205 }, { x: 300, y: 450 }, { x: 450, y: 470 },
        { x: 300, y: 700 }, { x: 450, y: 730 }, { x: 300, y: 950 }, { x: 450, y: 960 },
        { x: 250, y: 1130 }, { x: 500, y: 1130 }, { x: 90, y: 480 }, { x: 660, y: 740 }
      ],
      blocks: [{ x: 120, y: 460 }, { x: 620, y: 730 }, { x: 620, y: 970 }]
    },
    {
      name: '回旋花园', grass: '#8FC98C',
      waypoints: [
        { x: 620, y: 108 }, { x: 620, y: 300 },
        { x: 180, y: 300 }, { x: 180, y: 520 },
        { x: 560, y: 520 }, { x: 560, y: 740 },
        { x: 180, y: 740 }, { x: 180, y: 1000 },
        { x: 375, y: 1000 }, { x: 375, y: 1170 }
      ],
      towers: [
        { x: 470, y: 200 }, { x: 320, y: 200 }, { x: 380, y: 420 }, { x: 480, y: 420 },
        { x: 380, y: 640 }, { x: 480, y: 640 }, { x: 380, y: 880 }, { x: 300, y: 880 },
        { x: 280, y: 1120 }, { x: 470, y: 1120 }, { x: 100, y: 420 }, { x: 680, y: 640 }
      ],
      blocks: [{ x: 180, y: 420 }, { x: 560, y: 640 }, { x: 180, y: 870 }]
    },
    {
      name: '锯齿林地', grass: '#9ED07A',
      waypoints: [
        { x: 375, y: 108 }, { x: 375, y: 260 },
        { x: 620, y: 260 }, { x: 620, y: 480 },
        { x: 130, y: 480 }, { x: 130, y: 700 },
        { x: 620, y: 700 }, { x: 620, y: 920 },
        { x: 130, y: 920 }, { x: 130, y: 1080 },
        { x: 375, y: 1080 }, { x: 375, y: 1170 }
      ],
      towers: [
        { x: 260, y: 180 }, { x: 490, y: 180 }, { x: 400, y: 370 }, { x: 260, y: 590 },
        { x: 400, y: 590 }, { x: 520, y: 590 }, { x: 260, y: 810 }, { x: 400, y: 810 },
        { x: 520, y: 810 }, { x: 300, y: 1030 }, { x: 450, y: 1030 }, { x: 280, y: 1130 }
      ],
      blocks: [{ x: 620, y: 370 }, { x: 130, y: 590 }, { x: 620, y: 810 }, { x: 130, y: 1030 }]
    }
  ];

  GL.MAPS = MAPS;

  function PathController(mapIndex) {
    var map = MAPS[((mapIndex || 0) % MAPS.length + MAPS.length) % MAPS.length];
    this.map = map;
    this.mapName = map.name;
    this.waypoints = map.waypoints;
    this.segments = [];
    this.totalLength = 0;
    for (var i = 0; i < this.waypoints.length - 1; i++) {
      var a = this.waypoints[i], b = this.waypoints[i + 1];
      var len = GL.Utils.dist(a.x, a.y, b.x, b.y);
      this.segments.push({ a: a, b: b, len: len, start: this.totalLength });
      this.totalLength += len;
    }
    this.slots = [];
    var self = this;
    map.towers.forEach(function (s, i) {
      self.slots.push({ id: 't' + i, x: s.x, y: s.y, type: 'tower', plant: null });
    });
    map.blocks.forEach(function (s, i) {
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
    // 草地底（按地图色调）
    ctx.fillStyle = this.map.grass;
    ctx.fillRect(0, GL.DESIGN.fieldTop, GL.DESIGN.width, GL.DESIGN.fieldBottom - GL.DESIGN.fieldTop);
    // 地图名水印（淡）
    U.text(ctx, this.mapName, 375, GL.DESIGN.fieldBottom - 20, 34, 'rgba(255,255,255,0.28)', 'center', '500');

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
