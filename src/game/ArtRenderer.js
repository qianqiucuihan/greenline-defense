// 植物渲染（v1.0 手绘卡通精灵图版）：
// 优先绘制 assets/plants/<type>_lv<level>.png（128×128 透明、底部对齐），
// 图片未加载完成的极短时间内用几何占位顶上，保证不白屏、不卡帧。
(function (root) {
  'use strict';
  var GL = root.GL;

  function placeholder(ctx, base, cfg, lv) {
    ctx.beginPath();
    ctx.ellipse(0, -base * 0.15, base * 0.72, base * 0.82, 0, 0, Math.PI * 2);
    ctx.fillStyle = cfg.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = cfg.dark;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-base * 0.24, -base * 0.28, Math.max(2.2, base * 0.09), 0, Math.PI * 2);
    ctx.arc(base * 0.24, -base * 0.28, Math.max(2.2, base * 0.09), 0, Math.PI * 2);
    ctx.fillStyle = '#1F2A1B';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-base * 0.5, base * 0.62, base * 0.42, base * 0.18, -0.4, 0, Math.PI * 2);
    ctx.ellipse(base * 0.5, base * 0.62, base * 0.42, base * 0.18, 0.4, 0, Math.PI * 2);
    ctx.fillStyle = '#4C8A24';
    ctx.fill();
    var dots = Math.min(lv, 5);
    for (var i = 0; i < dots; i++) {
      ctx.beginPath();
      ctx.arc(-(dots - 1) * 5 + i * 10, -base - 16, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = lv >= 5 ? '#F2C14E' : '#FFFFFF';
      ctx.fill();
    }
  }

  var ArtRenderer = {
    drawPlant: function (ctx, plant) {
      var cfg = plant.cfg;
      var lv = plant.level;
      var base = 26 * plant.size;

      ctx.save();
      ctx.translate(plant.x, plant.y);

      // 究极光环：轻量程序化特效，叠在精灵图下层
      if (lv >= 5) {
        ctx.beginPath();
        ctx.arc(0, -base * 0.2, base * 1.45, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(242,193,78,0.6)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // 待机轻晃，让静态立绘"活"起来
      var bob = Math.sin(Date.now() / 520 + (plant.x || 0) * 0.05) * 1.2;
      var img = GL.SpriteCache ? GL.SpriteCache.plant(plant.type, lv) : null;

      if (img && img.width && img.height) {
        var h = base * 2.45;
        var w = h * (img.width / img.height);
        ctx.drawImage(img, -w / 2, base * 1.0 - h + bob, w, h);
        // 受击/升级闪光：同图叠加提亮
        if (plant.flash > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(0.55, plant.flash * 1.6);
          ctx.drawImage(img, -w / 2, base * 1.0 - h + bob, w, h);
          ctx.restore();
        }
      } else {
        ctx.translate(0, bob);
        placeholder(ctx, base, cfg, lv);
      }

      if (plant.hp < plant.maxHp) {
        ctx.fillStyle = '#00000066';
        ctx.fillRect(-base, base + 8, base * 2, 5);
        ctx.fillStyle = '#5DCAA5';
        ctx.fillRect(-base, base + 8, base * 2 * Math.max(0, plant.hp / plant.maxHp), 5);
      }
      ctx.restore();
    }
  };

  GL.ArtRenderer = ArtRenderer;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
