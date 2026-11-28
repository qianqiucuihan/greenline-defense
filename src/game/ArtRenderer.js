// 程序化美术：7 种植物 × 5 段形态，全部用 Canvas 路径绘制，零外部图片资源。
// 设计原则：每级在「体型 / 部件数量 / 配色 / 光效」上都有可辨认差异，究极形态有王冠 + 光环。
(function (root) {
  'use strict';
  var GL = root.GL;
  var U = GL.Utils;

  function star(ctx, x, y, r, color) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rr = i % 2 === 0 ? r : r * 0.45;
      var px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function eyes(ctx, r, color) {
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.12, Math.max(2.2, r * 0.09), 0, Math.PI * 2);
    ctx.arc(r * 0.3, -r * 0.12, Math.max(2.2, r * 0.09), 0, Math.PI * 2);
    ctx.fillStyle = color || '#1F2A1B';
    ctx.fill();
  }

  var ArtRenderer = {
    // 主入口：根据植物类型与等级绘制
    drawPlant: function (ctx, plant) {
      var lv = plant.level;
      var cfg = plant.cfg;
      var base = 26 * plant.size;
      ctx.save();
      ctx.translate(plant.x, plant.y);
      if (plant.flash > 0) { ctx.shadowColor = '#FFFFFF'; ctx.shadowBlur = 20; }

      // 等级 4 起的常驻微光 / 究极光环
      if (lv >= 4) {
        ctx.beginPath();
        ctx.arc(0, 0, base * 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = lv >= 5 ? 'rgba(242,193,78,0.85)' : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = lv >= 5 ? 4 : 2;
        ctx.stroke();
      }

      switch (plant.type) {
        case 'beanflower':  this.bean(ctx, base, lv, cfg); break;
        case 'hardnut':     this.nut(ctx, base, lv, cfg); break;
        case 'frostmush':   this.mush(ctx, base, lv, cfg); break;
        case 'flamecherry': this.cherry(ctx, base, lv, cfg); break;
        case 'chomper':     this.chomp(ctx, base, lv, cfg); break;
        case 'vine':        this.vine(ctx, base, lv, cfg); break;
        case 'dandelion':   this.dandelion(ctx, base, lv, cfg); break;
        default: break;
      }

      // 究极专属：金冠 + 环绕星星
      if (lv >= 5) {
        ctx.beginPath();
        ctx.moveTo(-base * 0.55, -base * 1.05);
        ctx.lineTo(-base * 0.55, -base * 1.5);
        ctx.lineTo(-base * 0.2, -base * 1.2);
        ctx.lineTo(0, -base * 1.62);
        ctx.lineTo(base * 0.2, -base * 1.2);
        ctx.lineTo(base * 0.55, -base * 1.5);
        ctx.lineTo(base * 0.55, -base * 1.05);
        ctx.closePath();
        ctx.fillStyle = '#F2C14E';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
        var t = (GL.Main && GL.Main.debug ? 0 : 0);
        star(ctx, -base * 1.45, -base * 0.9, 6, '#F2C14E');
        star(ctx, base * 1.45, -base * 0.9, 6, '#F2C14E');
      }
      ctx.shadowBlur = 0;

      // 等级标记（1-4 星 / 究极皇冠标记）
      var dots = Math.min(lv, 5);
      for (var i = 0; i < dots; i++) {
        ctx.beginPath();
        ctx.arc(-(dots - 1) * 5 + i * 10, -base - 16, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = lv >= 5 ? '#F2C14E' : '#FFFFFF';
        ctx.fill();
      }
      if (plant.hp < plant.maxHp) {
        ctx.fillStyle = '#00000066';
        ctx.fillRect(-base, base + 8, base * 2, 5);
        ctx.fillStyle = '#5DCAA5';
        ctx.fillRect(-base, base + 8, base * 2 * Math.max(0, plant.hp / plant.maxHp), 5);
      }
      ctx.restore();
    },

    // 豆弹花：花头数量随等级增加，炮管变粗
    bean: function (ctx, r, lv, cfg) {
      var heads = Math.min(lv, 4);
      ctx.strokeStyle = '#2F7D36'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, r); ctx.lineTo(0, 0); ctx.stroke();
      ctx.fillStyle = '#3B6D11';
      ctx.beginPath(); ctx.ellipse(-r * 0.6, r * 0.5, r * 0.5, r * 0.22, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.6, r * 0.5, r * 0.5, r * 0.22, 0.5, 0, Math.PI * 2); ctx.fill();
      for (var i = 0; i < heads; i++) {
        var a = heads === 1 ? 0 : (-0.5 + i * (1 / (heads - 1)));
        var hx = Math.sin(a) * r * 0.55;
        var hy = -Math.cos(a) * r * 0.35;
        var hr = r * (lv >= 5 ? 0.62 : 0.5);
        ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2);
        ctx.fillStyle = cfg.color; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = cfg.dark; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + r * 0.8, hy);
        ctx.lineWidth = lv >= 4 ? 9 : 5; ctx.strokeStyle = cfg.dark; ctx.stroke();
        eyes(ctx, hr, '#1F2A1B');
      }
    },

    // 硬壳果：壳层随等级加厚（铁箍→冰晶→熔岩）
    nut: function (ctx, r, lv, cfg) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.92, r * 1.05, 0, 0, Math.PI * 2);
      ctx.fillStyle = lv >= 4 ? '#8A5A26' : cfg.color; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = cfg.dark; ctx.stroke();
      if (lv >= 2) {
        ctx.fillStyle = lv >= 4 ? '#F2C14E' : '#93A3B4';
        ctx.fillRect(-r * 0.92, -r * 0.25, r * 1.84, r * 0.16);
        ctx.fillRect(-r * 0.92, r * 0.3, r * 1.84, r * 0.16);
      }
      if (lv >= 3) {
        ctx.fillStyle = '#6FC7E8';
        star(ctx, -r * 0.5, -r * 0.6, r * 0.25, '#6FC7E8');
        star(ctx, r * 0.5, -r * 0.6, r * 0.25, '#6FC7E8');
      }
      if (lv >= 4) {
        ctx.strokeStyle = '#E8603C'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-r * 0.6, r * 0.6); ctx.lineTo(0, r * 0.2); ctx.lineTo(r * 0.5, r * 0.7); ctx.stroke();
      }
      eyes(ctx, r, '#1F2A1B');
    },

    // 霜绒菇：伞盖数量与冰晶随等级增加
    mush: function (ctx, r, lv, cfg) {
      var caps = Math.min(lv, 3);
      for (var i = 0; i < caps; i++) {
        var cx = caps === 1 ? 0 : (-r * 0.5 + i * r * 0.5);
        var cy = caps === 1 ? -r * 0.1 : -r * 0.2;
        ctx.fillStyle = '#F1EFE8';
        ctx.fillRect(cx - r * 0.18, cy, r * 0.36, r * 0.7);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.62, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = cfg.color; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = cfg.dark; ctx.stroke();
        if (lv >= 3) {
          star(ctx, cx - r * 0.25, cy - r * 0.15, r * 0.16, '#FFFFFF');
          star(ctx, cx + r * 0.28, cy - r * 0.1, r * 0.13, '#FFFFFF');
        }
        eyes(ctx, r * 0.62, '#1F2A1B');
      }
    },

    // 焰樱桃：果实数量随等级增加，火焰升级
    cherry: function (ctx, r, lv, cfg) {
      var pairs = Math.min(lv, 3);
      for (var i = 0; i < pairs; i++) {
        var cx = pairs === 1 ? 0 : (-r * 0.5 + i * r * 0.5);
        ctx.beginPath(); ctx.arc(cx - r * 0.28, r * 0.15, r * 0.42, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.28, r * 0.15, r * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = cfg.color; ctx.fill();
        ctx.strokeStyle = cfg.dark; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = '#3B6D11'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx, -r * 0.2); ctx.quadraticCurveTo(cx + r * 0.4, -r * 0.9, cx + r * 0.6, -r * 0.5); ctx.stroke();
      }
      var flame = lv >= 4 ? '#F2C14E' : '#EF9F27';
      ctx.beginPath();
      ctx.moveTo(0, -r * (1.1 + lv * 0.08));
      ctx.quadraticCurveTo(r * 0.4, -r * 0.6, 0, -r * 0.3);
      ctx.quadraticCurveTo(-r * 0.4, -r * 0.6, 0, -r * (1.1 + lv * 0.08));
      ctx.fillStyle = flame; ctx.fill();
    },

    // 咬咬花：嘴部尺寸随等级增大，牙齿数量增加
    chomp: function (ctx, r, lv, cfg) {
      var w = r * (0.7 + lv * 0.1);
      ctx.beginPath();
      ctx.moveTo(-w, -r * 0.15);
      ctx.quadraticCurveTo(0, -r * 0.7, w, -r * 0.15);
      ctx.quadraticCurveTo(0, r * 0.9, -w, -r * 0.15);
      ctx.closePath();
      ctx.fillStyle = cfg.color; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = cfg.dark; ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      var teeth = Math.min(lv + 1, 5);
      for (var i = 0; i < teeth; i++) {
        var tx = -w * 0.7 + i * (w * 1.4 / (teeth - 1 || 1));
        ctx.beginPath();
        ctx.moveTo(tx - 4, -r * 0.25); ctx.lineTo(tx + 4, -r * 0.25); ctx.lineTo(tx, r * 0.05);
        ctx.closePath(); ctx.fill();
      }
      eyes(ctx, r, '#1F2A1B');
      if (lv >= 4) star(ctx, r * 0.9, -r * 0.7, r * 0.2, '#F2C14E');
    },

    // 电藤蔓：藤蔓缠绕 + 电弧数量随等级增加
    vine: function (ctx, r, lv, cfg) {
      ctx.strokeStyle = cfg.dark; ctx.lineWidth = 7;
      ctx.beginPath();
      for (var i = 0; i <= 20; i++) {
        var a = i / 20 * Math.PI * 3;
        var rr = r * 0.7 * (1 - i / 30);
        var x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.8;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = cfg.color; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = cfg.dark; ctx.stroke();
      var arcs = Math.min(lv, 4);
      ctx.strokeStyle = '#F2C14E'; ctx.lineWidth = 2.5;
      for (var j = 0; j < arcs; j++) {
        var aa = j / arcs * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(aa) * r * 0.6, Math.sin(aa) * r * 0.6);
        ctx.lineTo(Math.cos(aa + 0.4) * r * 1.1, Math.sin(aa + 0.4) * r * 1.1);
        ctx.stroke();
      }
      eyes(ctx, r * 0.5, '#1F2A1B');
    },

    // 飞羽蒲公英：绒球种子数随等级增加
    dandelion: function (ctx, r, lv, cfg) {
      var seeds = Math.min(6 + lv * 3, 18);
      ctx.strokeStyle = cfg.dark; ctx.lineWidth = 2;
      for (var i = 0; i < seeds; i++) {
        var a = i / seeds * Math.PI * 2;
        var len = r * (0.9 + (i % 2) * 0.2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(Math.cos(a) * len, Math.sin(a) * len, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF'; ctx.fill();
      }
      ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = cfg.color; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = cfg.dark; ctx.stroke();
      eyes(ctx, r * 0.42, '#1F2A1B');
      if (lv >= 4) {
        ctx.fillStyle = 'rgba(111,199,232,0.5)';
        ctx.beginPath(); ctx.ellipse(0, r * 0.8, r * 1.1, r * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  };

  GL.ArtRenderer = ArtRenderer;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
