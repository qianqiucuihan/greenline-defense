// 程序化美术（v0.9 水果特攻队版）：7 种植物 × 5 段形态，全部 Canvas 路径绘制，零外部图片资源。
// 造型与命名一一对应：葡萄串 / 椰子 / 雪梨 / 火龙果 / 榴莲 / 荔枝 / 杨桃。
// 递进规则：数量（串/果/刺/籽）→ 武装（炮管/铁箍/冰晶/熔岩/电弧）→ 究极（金冠 + 光环 + 星饰）。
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

  // 叶子：椭圆 + 叶脉，作为整套美术的统一元素（成族规则）
  function leaf(ctx, x, y, rx, ry, rot, color, vein) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color || '#3B6D11';
    ctx.fill();
    if (vein) {
      ctx.beginPath();
      ctx.moveTo(-rx * 0.8, 0);
      ctx.lineTo(rx * 0.8, 0);
      ctx.strokeStyle = vein;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 尖刺环：榴莲/椰子用，数量随等级增长
  function spikes(ctx, cx, cy, radius, count, len, color) {
    for (var i = 0; i < count; i++) {
      var a = i / count * Math.PI * 2;
      var x1 = cx + Math.cos(a - 0.12) * radius;
      var y1 = cy + Math.sin(a - 0.12) * radius;
      var x2 = cx + Math.cos(a) * (radius + len);
      var y2 = cy + Math.sin(a) * (radius + len);
      var x3 = cx + Math.cos(a + 0.12) * radius;
      var y3 = cy + Math.sin(a + 0.12) * radius;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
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
        case 'beanflower':  this.grape(ctx, base, lv, cfg); break;
        case 'hardnut':     this.coconut(ctx, base, lv, cfg); break;
        case 'frostmush':   this.pear(ctx, base, lv, cfg); break;
        case 'flamecherry': this.dragon(ctx, base, lv, cfg); break;
        case 'chomper':     this.durian(ctx, base, lv, cfg); break;
        case 'vine':        this.lychee(ctx, base, lv, cfg); break;
        case 'dandelion':   this.starfruit(ctx, base, lv, cfg); break;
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
        star(ctx, -base * 1.45, -base * 0.9, 6, '#F2C14E');
        star(ctx, base * 1.45, -base * 0.9, 6, '#F2C14E');
      }
      ctx.shadowBlur = 0;

      // 等级标记（1-4 星 / 究极金色）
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

    // 葡萄射手：葡萄串随等级增加，炮管从细到加特林
    grape: function (ctx, r, lv, cfg) {
      // 藤蔓主干 + 两片叶（成族元素）
      ctx.strokeStyle = '#5C7A2E'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, r * 0.95); ctx.lineTo(0, r * 0.1); ctx.stroke();
      leaf(ctx, -r * 0.55, r * 0.62, r * 0.46, r * 0.2, -0.5, '#4C8A24', '#2F5C12');
      leaf(ctx, r * 0.55, r * 0.62, r * 0.46, r * 0.2, 0.5, '#4C8A24', '#2F5C12');

      var clusters = Math.min(lv, 4);
      for (var i = 0; i < clusters; i++) {
        var a = clusters === 1 ? 0 : (-0.55 + i * (1.1 / (clusters - 1)));
        var hx = Math.sin(a) * r * 0.58;
        var hy = -Math.cos(a) * r * 0.42;
        var hr = r * (lv >= 5 ? 0.44 : 0.38);

        // 葡萄串：主球 + 3 颗小葡萄（一眼看出是葡萄）
        ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2);
        ctx.fillStyle = cfg.color; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = cfg.dark; ctx.stroke();
        for (var g = 0; g < 3; g++) {
          var ga = -Math.PI / 2 + g * (Math.PI * 2 / 3) + 0.5;
          ctx.beginPath();
          ctx.arc(hx + Math.cos(ga) * hr * 0.62, hy + Math.sin(ga) * hr * 0.62, hr * 0.34, 0, Math.PI * 2);
          ctx.fillStyle = cfg.color; ctx.fill();
          ctx.lineWidth = 1.6; ctx.strokeStyle = cfg.dark; ctx.stroke();
        }
        // 高光：让果实有果冻感
        ctx.beginPath();
        ctx.arc(hx - hr * 0.3, hy - hr * 0.34, hr * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();

        // 炮管：射手的职能特征
        ctx.beginPath();
        ctx.moveTo(hx + hr * 0.3, hy - hr * 0.18);
        ctx.lineTo(hx + r * 0.86, hy - hr * 0.18);
        ctx.lineWidth = lv >= 4 ? 9 : 5;
        ctx.strokeStyle = lv >= 4 ? '#4A4A55' : cfg.dark;
        ctx.stroke();
        if (lv >= 4) {
          ctx.beginPath();
          ctx.arc(hx + r * 0.86, hy - hr * 0.18, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#8C8C99'; ctx.fill();
        }
        eyes(ctx, hr, '#1F2A1B');
      }
    },

    // 椰子盾卫：椰壳 + 纤维毛 + 铁箍/冰甲/熔岩
    coconut: function (ctx, r, lv, cfg) {
      var body = r * 0.94;
      ctx.beginPath(); ctx.arc(0, 0, body, 0, Math.PI * 2);
      ctx.fillStyle = lv >= 4 ? '#7A4A22' : cfg.color; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = cfg.dark; ctx.stroke();

      // 纤维毛：数量随等级增长，强化"椰子"辨识
      var hair = 6 + lv * 4;
      ctx.strokeStyle = 'rgba(65,38,16,0.55)'; ctx.lineWidth = 2;
      for (var i = 0; i < hair; i++) {
        var a = i / hair * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * body * 0.86, Math.sin(a) * body * 0.86);
        ctx.lineTo(Math.cos(a) * body * 1.06, Math.sin(a) * body * 1.06);
        ctx.stroke();
      }

      // 椰子的三个"眼"
      ctx.beginPath();
      ctx.arc(-body * 0.22, -body * 0.45, body * 0.1, 0, Math.PI * 2);
      ctx.arc(0, -body * 0.52, body * 0.1, 0, Math.PI * 2);
      ctx.arc(body * 0.22, -body * 0.45, body * 0.1, 0, Math.PI * 2);
      ctx.fillStyle = '#40260F'; ctx.fill();

      if (lv >= 2) {
        ctx.fillStyle = lv >= 4 ? '#F2C14E' : '#93A3B4';
        ctx.fillRect(-body, -body * 0.2, body * 2, body * 0.16);
        ctx.fillRect(-body, body * 0.34, body * 2, body * 0.16);
      }
      if (lv >= 3) {
        star(ctx, -body * 0.5, -body * 0.62, body * 0.24, '#6FC7E8');
        star(ctx, body * 0.5, -body * 0.62, body * 0.24, '#6FC7E8');
      }
      if (lv >= 4) {
        // 熔岩裂纹
        ctx.strokeStyle = '#FF7A3D'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-body * 0.62, body * 0.6); ctx.lineTo(-body * 0.1, body * 0.16); ctx.lineTo(body * 0.5, body * 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(body * 0.15, -body * 0.05); ctx.lineTo(body * 0.55, body * 0.1);
        ctx.stroke();
      }
      eyes(ctx, body, '#1F2A1B');
    },

    // 冰霜雪梨：梨形轮廓（下大上小）+ 霜晶 + 冰柱
    pear: function (ctx, r, lv, cfg) {
      var pears = Math.min(lv, 3);
      for (var i = 0; i < pears; i++) {
        var cx = pears === 1 ? 0 : (-r * 0.55 + i * r * 0.55);
        var cy = pears === 1 ? 0 : -r * 0.12;
        var s = pears === 1 ? r * 0.92 : r * 0.62;

        // 梨形：上窄下宽，用贝塞尔拼出
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.bezierCurveTo(cx + s * 0.52, cy - s * 0.6, cx + s * 0.78, cy - s * 0.12, cx + s * 0.82, cy + s * 0.32);
        ctx.bezierCurveTo(cx + s * 0.9, cy + s * 0.95, cx - s * 0.9, cy + s * 0.95, cx - s * 0.82, cy + s * 0.32);
        ctx.bezierCurveTo(cx - s * 0.78, cy - s * 0.12, cx - s * 0.52, cy - s * 0.6, cx, cy - s);
        ctx.closePath();
        ctx.fillStyle = cfg.color; ctx.fill();
        ctx.lineWidth = 2.6; ctx.strokeStyle = cfg.dark; ctx.stroke();

        // 果柄 + 叶
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx + s * 0.1, cy - s * 1.22);
        ctx.lineWidth = 3; ctx.strokeStyle = '#6E5A2A'; ctx.stroke();
        if (pears === 1 || i === 0) {
          leaf(ctx, cx + s * 0.34, cy - s * 1.16, s * 0.34, s * 0.15, 0.5, '#4C8A24', '#2F5C12');
        }

        // 霜面
        if (lv >= 3) {
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.ellipse(cx - s * 0.22, cy + s * 0.34, s * 0.4, s * 0.22, -0.3, 0, Math.PI * 2);
          ctx.fill();
          star(ctx, cx + s * 0.42, cy + s * 0.2, s * 0.2, '#FFFFFF');
        }
        eyes(ctx, s * 0.7, '#1F2A1B');
      }
      if (lv >= 4) {
        // 冰柱：向下挂，强化"冰霜"
        ctx.fillStyle = 'rgba(150,230,255,0.85)';
        for (var k = 0; k < 5; k++) {
          var ix = -r * 0.7 + k * r * 0.35;
          ctx.beginPath();
          ctx.moveTo(ix - 5, r * 0.7);
          ctx.lineTo(ix + 5, r * 0.7);
          ctx.lineTo(ix, r * 1.12);
          ctx.closePath(); ctx.fill();
        }
      }
    },

    // 火龙果炮：椭圆果身 + 绿色鳞片 + 引信火焰
    dragon: function (ctx, r, lv, cfg) {
      var fruits = Math.min(lv, 3);
      for (var i = 0; i < fruits; i++) {
        var cx = fruits === 1 ? 0 : (-r * 0.55 + i * r * 0.55);
        var cy = fruits === 1 ? r * 0.05 : r * 0.1;
        var s = fruits === 1 ? r * 0.9 : r * 0.6;

        ctx.beginPath();
        ctx.ellipse(cx, cy, s * 0.78, s * 0.92, 0, 0, Math.PI * 2);
        ctx.fillStyle = cfg.color; ctx.fill();
        ctx.lineWidth = 2.6; ctx.strokeStyle = cfg.dark; ctx.stroke();

        // 鳞片：火龙果的招牌特征，数量随等级增加
        var fins = 4 + lv;
        for (var f = 0; f < fins; f++) {
          var fa = -Math.PI * 0.9 + f * (Math.PI * 1.8 / (fins - 1));
          var fx = cx + Math.cos(fa) * s * 0.76;
          var fy = cy + Math.sin(fa) * s * 0.9;
          ctx.beginPath();
          ctx.moveTo(fx - s * 0.16, fy);
          ctx.lineTo(fx + Math.cos(fa) * s * 0.34, fy + Math.sin(fa) * s * 0.34);
          ctx.lineTo(fx + s * 0.16, fy);
          ctx.closePath();
          ctx.fillStyle = '#7FB93E'; ctx.fill();
        }
        // 果籽
        ctx.fillStyle = '#2C2C2A';
        for (var d = 0; d < 4; d++) {
          ctx.beginPath();
          ctx.arc(cx - s * 0.3 + d * s * 0.2, cy + s * 0.1 + (d % 2) * s * 0.2, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        eyes(ctx, s * 0.7, '#1F2A1B');
      }
      // 引信火焰：等级越高火苗越多
      var flameH = 1.05 + lv * 0.08;
      var flames = Math.min(lv, 3);
      for (var k = 0; k < flames; k++) {
        var off = (k - (flames - 1) / 2) * r * 0.22;
        ctx.beginPath();
        ctx.moveTo(off, -r * flameH);
        ctx.quadraticCurveTo(off + r * 0.22, -r * 0.72, off, -r * 0.5);
        ctx.quadraticCurveTo(off - r * 0.22, -r * 0.72, off, -r * flameH);
        ctx.fillStyle = lv >= 4 ? '#F2C14E' : '#EF9F27';
        ctx.fill();
      }
    },

    // 大嘴榴莲：满身尖刺 + 血盆大口（牙齿随等级增加）
    durian: function (ctx, r, lv, cfg) {
      var body = r * 0.72;
      spikes(ctx, 0, 0, body, 8 + lv * 3, r * 0.24, cfg.dark);
      ctx.beginPath(); ctx.arc(0, 0, body, 0, Math.PI * 2);
      ctx.fillStyle = cfg.color; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = cfg.dark; ctx.stroke();

      // 果壳纹理
      ctx.strokeStyle = 'rgba(110,90,18,0.5)'; ctx.lineWidth = 1.6;
      for (var i = 0; i < 3 + lv; i++) {
        var a = i / (3 + lv) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * body * 0.4, Math.sin(a) * body * 0.4, body * 0.22, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 大嘴
      var w = body * 0.92;
      ctx.beginPath();
      ctx.moveTo(-w, body * 0.05);
      ctx.quadraticCurveTo(0, -body * 0.5, w, body * 0.05);
      ctx.quadraticCurveTo(0, body * 0.95, -w, body * 0.05);
      ctx.closePath();
      ctx.fillStyle = '#5A2A2A'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = cfg.dark; ctx.stroke();

      // 牙齿
      var teeth = Math.min(lv + 1, 5);
      ctx.fillStyle = '#FFFFFF';
      for (var t = 0; t < teeth; t++) {
        var tx = -w * 0.62 + t * (w * 1.24 / Math.max(1, teeth - 1));
        ctx.beginPath();
        ctx.moveTo(tx - 4, body * 0.02);
        ctx.lineTo(tx + 4, body * 0.02);
        ctx.lineTo(tx, body * 0.3);
        ctx.closePath(); ctx.fill();
      }
      eyes(ctx, body, '#1F2A1B');
      if (lv >= 4) star(ctx, body * 0.86, -body * 0.66, body * 0.2, '#F2C14E');
    },

    // 荔枝电网：荔枝串 + 疙瘩纹 + 电弧
    lychee: function (ctx, r, lv, cfg) {
      var balls = Math.min(lv + 1, 5);
      for (var i = 0; i < balls; i++) {
        var a = i / balls * Math.PI * 2;
        var bx = Math.cos(a) * r * 0.42;
        var by = Math.sin(a) * r * 0.42;
        var br = r * (i === 0 ? 0.5 : 0.34);
        ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fillStyle = cfg.color; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = cfg.dark; ctx.stroke();
        // 荔枝疙瘩
        var bumps = 4 + lv;
        for (var b = 0; b < bumps; b++) {
          var ba = b / bumps * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(bx + Math.cos(ba) * br * 0.6, by + Math.sin(ba) * br * 0.6, br * 0.13, 0, Math.PI * 2);
          ctx.fillStyle = cfg.dark; ctx.fill();
        }
      }
      // 电弧：等级越高越多
      var arcs = Math.min(lv + 1, 5);
      ctx.strokeStyle = '#F2C14E'; ctx.lineWidth = 2.6;
      for (var j = 0; j < arcs; j++) {
        var aa = j / arcs * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(aa) * r * 0.55, Math.sin(aa) * r * 0.55);
        ctx.lineTo(Math.cos(aa + 0.18) * r * 0.92, Math.sin(aa + 0.18) * r * 0.92);
        ctx.lineTo(Math.cos(aa + 0.1) * r * 1.16, Math.sin(aa + 0.1) * r * 1.16);
        ctx.stroke();
      }
      eyes(ctx, r * 0.42, '#1F2A1B');
    },

    // 杨桃飞镖：五角星果身 + 棱线 + 果籽，升级后变成双星飞镖
    starfruit: function (ctx, r, lv, cfg) {
      var layers = lv >= 3 ? 2 : 1;
      for (var L = 0; L < layers; L++) {
        var rot = L === 0 ? 0 : Math.PI / 5;
        var rr = L === 0 ? r * 0.92 : r * 0.7;
        ctx.save();
        ctx.rotate(rot);
        ctx.beginPath();
        for (var i = 0; i < 10; i++) {
          var a = -Math.PI / 2 + i * Math.PI / 5;
          var rad = i % 2 === 0 ? rr : rr * 0.46;
          var px = Math.cos(a) * rad, py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = L === 0 ? cfg.color : '#F7E98A';
        ctx.fill();
        ctx.lineWidth = 2.4; ctx.strokeStyle = cfg.dark; ctx.stroke();

        // 棱线：杨桃的纵向棱
        ctx.strokeStyle = 'rgba(138,122,18,0.55)'; ctx.lineWidth = 1.6;
        for (var k = 0; k < 5; k++) {
          var ka = -Math.PI / 2 + k * Math.PI * 2 / 5;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ka) * rr * 0.92, Math.sin(ka) * rr * 0.92);
          ctx.stroke();
        }
        ctx.restore();
      }
      // 果籽：数量随等级
      ctx.fillStyle = '#6B5A0E';
      for (var s = 0; s < lv; s++) {
        var sa = -Math.PI / 2 + s * Math.PI * 2 / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(sa) * r * 0.34, Math.sin(sa) * r * 0.34, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      eyes(ctx, r * 0.5, '#1F2A1B');
      // 飞行拖尾：强调"飞镖/对空"
      if (lv >= 2) {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
        for (var m = 0; m < lv; m++) {
          ctx.beginPath();
          ctx.moveTo(-r * (1.1 + m * 0.14), -r * 0.12 + m * 4);
          ctx.lineTo(-r * (0.7 + m * 0.1), -r * 0.12 + m * 4);
          ctx.stroke();
        }
      }
    }
  };

  GL.ArtRenderer = ArtRenderer;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
