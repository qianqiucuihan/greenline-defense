// Canvas UI：主菜单 / 关卡选择 / HUD / 建造 / 进化 / 结算（对应文档 4.1 UI 规范）
(function (root) {
  'use strict';
  var GL = root.GL;
  var U = GL.Utils;

  var UI = {
    panel: function (ctx, x, y, w, h) {
      U.fillRound(ctx, x, y, w, h, 20, 'rgba(24,36,28,0.90)');
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FFFFFF';
      U.roundRect(ctx, x, y, w, h, 20);
      ctx.stroke();
    },

    button: function (ctx, r, label, fill, size) {
      U.fillRound(ctx, r.x, r.y, r.w, r.h, 14, fill || '#3B6D11');
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      U.roundRect(ctx, r.x, r.y, r.w, r.h, 14);
      ctx.stroke();
      U.text(ctx, label, r.x + r.w / 2, r.y + r.h / 2, size || 22, '#FFFFFF', 'center', '500');
    },

    // ---------- 点击区域 ----------
    menuButtons: function () {
      return [
        { id: 'start',       x: 175, y: 470, w: 400, h: 92, label: '开始闯关' },
        { id: 'daily',       x: 175, y: 580, w: 400, h: 92, label: '每日挑战' },
        { id: 'infinite',    x: 175, y: 690, w: 400, h: 92, label: '无限僵尸模式' },
        { id: 'codex',       x: 75,  y: 812, w: 285, h: 80, label: '植物图鉴' },
        { id: 'achievements',x: 390, y: 812, w: 285, h: 80, label: '成就' },
        { id: 'settings',    x: 225, y: 912, w: 300, h: 70, label: '设置' },
        { id: 'reset',       x: 275, y: 1180, w: 200, h: 60, label: '重置存档' }
      ];
    },

    // 战斗技能栏：三个技能按钮
    skillButtons: function (scene) {
      var ids = ['meteor', 'reinforce', 'tide'];
      var arr = [];
      for (var i = 0; i < ids.length; i++) {
        arr.push({
          id: 'skill', skillId: ids[i],
          x: 380 + i * 120, y: 16, w: 112, h: 76,
          label: GL.Config.SKILLS[ids[i]].name,
          state: scene ? scene.skills[ids[i]] : null
        });
      }
      return arr;
    },

    levelButtons: function () {
      var arr = [];
      for (var i = 0; i < 12; i++) {
        arr.push({
          id: 'level', index: i + 1,
          x: 52 + (i % 3) * 225,
          y: 230 + Math.floor(i / 3) * 172,
          w: 200, h: 145
        });
      }
      arr.push({ id: 'back', x: 20, y: 20, w: 110, h: 80, label: '返回' });
      return arr;
    },

    battleButtons: function () {
      return [
        { id: 'back', x: 14, y: 16, w: 76, h: 76 },
        { id: 'skill', x: 575, y: 16, w: 160, h: 76 }
      ];
    },

    buildItems: function () {
      var arr = [];
      for (var i = 0; i < GL.Config.plantList.length; i++) {
        arr.push({
          id: 'build', typeId: GL.Config.plantList[i],
          x: 100 + (i % 2) * 290,
          y: 430 + Math.floor(i / 2) * 116,
          w: 260, h: 100
        });
      }
      arr.push({ id: 'close', x: 275, y: 885, w: 200, h: 66, label: '关闭' });
      return arr;
    },

    evolveItems: function () {
      return [
        { id: 'evolve', x: 125, y: 745, w: 250, h: 90, label: '升级' },
        { id: 'sell', x: 385, y: 745, w: 240, h: 90, label: '铲除' },
        { id: 'close', x: 275, y: 855, w: 200, h: 62, label: '关闭' }
      ];
    },

    // 结算按钮：主按钮强调「下一关」，通关后主动引导无限模式
    resultButtons: function (scene) {
      var r = scene && scene.result;
      var win = r && r.win;
      var isChapterEnd = !!(r && !r.infinite && r.levelId === '1-12');
      var levelNo = r && r.levelId ? parseInt(r.levelId.split('-')[1], 10) : 0;
      var hasNext = !!(r && !r.infinite && levelNo > 0 && levelNo < 12);
      var unlocked = GL.SaveManager.isInfiniteUnlocked();
      var list = [];

      // 主按钮：通关且有下一关 → 下一关；通关第12关 → 无限模式；失败/无限结束 → 再来一局
      if (win && hasNext) {
        list.push({ id: 'nextLevel', label: '下一关  ▶', x: 105, y: 650, w: 540, h: 112, role: 'primary' });
      } else if (win && isChapterEnd) {
        list.push({ id: 'infinite', label: '挑战无限僵尸模式  ▶', x: 105, y: 650, w: 540, h: 112, role: 'primary' });
      } else {
        list.push({ id: 'again', label: '再来一局  ▶', x: 105, y: 650, w: 540, h: 112, role: 'primary' });
      }

      // 通关主线且已解锁无限模式时，主动引导
      if (win && !r.infinite && unlocked && !isChapterEnd) {
        list.push({ id: 'infinite', label: '★ 通关了！去试试无限僵尸模式', x: 105, y: 778, w: 540, h: 76, role: 'guide' });
      }

      var y = list.length > 1 ? 868 : 778;
      var doubled = r && r.doubled;
      list.push({ id: 'double', label: doubled ? '双倍奖励已领取 ✓' : '看广告领双倍奖励', x: 105, y: y, w: 540, h: 68, role: 'sub' });
      list.push({ id: 'map', label: '返回地图', x: 105, y: y + 82, w: 540, h: 62, role: 'ghost' });
      return list;
    },

    // ---------- 绘制 ----------
    drawMenu: function (ctx) {
      ctx.fillStyle = '#7EC850';
      ctx.fillRect(0, 0, 750, 1334);
      U.fillRound(ctx, 0, 0, 750, 430, 0, '#6FBB44');
      U.text(ctx, '绿 野 防 线', 375, 220, 62, '#FFFFFF', 'center', '500');
      U.text(ctx, '击杀变强 · 进化到究极', 375, 295, 24, 'rgba(255,255,255,0.85)', 'center');
      U.fillRound(ctx, 205, 350, 340, 8, 4, 'rgba(255,255,255,0.35)');

      var unlocked = GL.SaveManager.isInfiniteUnlocked();
      var ap = GL.Achievements.progress();
      this.menuButtons().forEach(function (b) {
        var color = '#3B6D11', label = b.label, size = 24;
        if (b.id === 'infinite') {
          color = unlocked ? '#BA7517' : '#8C8C8C';
          if (!unlocked) label = '无限模式 · 15 星解锁';
        } else if (b.id === 'daily') {
          color = GL.DailyChallenge.isDoneToday() ? '#5F5E5A' : '#BA7517';
          if (GL.DailyChallenge.isDoneToday()) label = '每日挑战 · 已完成';
        } else if (b.id === 'codex') color = '#534AB7';
        else if (b.id === 'achievements') color = '#0F6E56';
        else if (b.id === 'settings') color = '#5F5E5A';
        if (b.id === 'reset') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 14, 'rgba(0,0,0,0.25)');
          U.text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 16, 'rgba(255,255,255,0.6)', 'center');
        } else {
          UI.button(ctx, b, label, color, b.h < 85 ? 19 : size);
        }
      });
      U.text(ctx, '星星 ' + GL.SaveManager.getStars() + ' · 成就 ' + ap.got + '/' + ap.total, 375, 1040, 20, '#FFFFFF', 'center');
    },

    drawLevels: function (ctx) {
      ctx.fillStyle = '#EAF3DE';
      ctx.fillRect(0, 0, 750, 1334);
      U.text(ctx, '第 1 章 · 绿野防线', 375, 110, 36, '#27500A', 'center', '500');
      U.text(ctx, '累计星星 ' + GL.SaveManager.getStars() + ' / 36', 375, 165, 20, '#3B6D11', 'center');
      var stars = GL.SaveManager.data.stars;
      this.levelButtons().forEach(function (b) {
        if (b.id === 'back') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, '#5F5E5A');
          U.text(ctx, '返回', b.x + b.w / 2, b.y + b.h / 2, 20, '#FFFFFF', 'center', '500');
          return;
        }
        var st = stars['1-' + b.index] || 0;
        U.fillRound(ctx, b.x, b.y, b.w, b.h, 16, '#FFFFFF');
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#97C459';
        U.roundRect(ctx, b.x, b.y, b.w, b.h, 16);
        ctx.stroke();
        U.text(ctx, '1-' + b.index, b.x + b.w / 2, b.y + 45, 28, '#27500A', 'center', '500');
        var s = '';
        for (var i = 0; i < 3; i++) s += i < st ? '★' : '☆';
        U.text(ctx, s, b.x + b.w / 2, b.y + 95, 26, '#BA7517', 'center');
      });
    },

    // ---------- 图鉴 ----------
    codexButtons: function () {
      var arr = [{ id: 'back', x: 20, y: 20, w: 110, h: 80, label: '返回' }];
      return arr;
    },

    drawCodex: function (ctx) {
      ctx.fillStyle = '#EAF3DE';
      ctx.fillRect(0, 0, 750, 1334);
      U.text(ctx, '植物图鉴 · 进化形态', 375, 90, 32, '#27500A', 'center', '500');
      U.text(ctx, '已解锁 ' + GL.SaveManager.data.unlockedPlants.length + '/' + GL.Config.plantList.length + ' 种植物', 375, 140, 18, '#3B6D11', 'center');
      var unlocked = GL.SaveManager.data.unlockedPlants;
      var records = GL.SaveManager.data.unlockedEvolution || {};
      var self = this;
      this.codexButtons().forEach(function (b) {
        U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, '#5F5E5A');
        U.text(ctx, '返回', b.x + b.w / 2, b.y + b.h / 2, 20, '#FFFFFF', 'center', '500');
      });
      GL.Config.plantList.forEach(function (pid, i) {
        var y = 200 + i * 150;
        var cfg = GL.Config.PLANTS[pid];
        var isOpen = unlocked.indexOf(pid) >= 0;
        if (!isOpen) {
          U.text(ctx, '通关 1-' + GL.Config.PLANT_UNLOCK[pid] + ' 解锁', 65, y + 70, 16, '#888780', 'left');
        }
        U.fillRound(ctx, 40, y, 670, 132, 16, '#FFFFFF');
        ctx.lineWidth = 2;
        ctx.strokeStyle = isOpen ? '#97C459' : '#D3D1C7';
        U.roundRect(ctx, 40, y, 670, 132, 16);
        ctx.stroke();
        U.text(ctx, isOpen ? cfg.name : '未解锁', 65, y + 34, 22, isOpen ? '#27500A' : '#888780', 'left', '500');
        for (var lv = 0; lv < 5; lv++) {
          var cx = 130 + lv * 125;
          var cy = y + 82;
          var open = isOpen && (records[pid] || 1) >= lv + 1;
          ctx.beginPath();
          ctx.arc(cx, cy, 34, 0, Math.PI * 2);
          ctx.fillStyle = open ? cfg.color : '#D3D1C7';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = open && lv === 4 ? '#F2C14E' : '#FFFFFF';
          ctx.stroke();
          U.text(ctx, open ? (lv === 4 ? '究极' : 'Lv' + (lv + 1)) : '?', cx, cy, lv === 4 ? 16 : 18, open ? '#FFFFFF' : '#888780', 'center', '500');
          U.text(ctx, open ? GL.Config.EVOLUTION.names[pid][lv] : '???', cx, cy + 50, 13, open ? '#3B6D11' : '#B4B2A9', 'center');
        }
      });
    },

    // ---------- 成就 ----------
    achievementButtons: function () {
      return [{ id: 'back', x: 20, y: 20, w: 110, h: 80, label: '返回' }];
    },

    drawAchievements: function (ctx) {
      ctx.fillStyle = '#E1F5EE';
      ctx.fillRect(0, 0, 750, 1334);
      var p = GL.Achievements.progress();
      U.text(ctx, '成就', 375, 90, 34, '#085041', 'center', '500');
      U.text(ctx, '已完成 ' + p.got + ' / ' + p.total, 375, 145, 20, '#0F6E56', 'center');
      this.achievementButtons().forEach(function (b) {
        U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, '#5F5E5A');
        U.text(ctx, '返回', b.x + b.w / 2, b.y + b.h / 2, 20, '#FFFFFF', 'center', '500');
      });
      GL.Config.ACHIEVEMENTS.forEach(function (a, i) {
        var y = 200 + i * 135;
        var got = GL.Achievements.isUnlocked(a.id);
        U.fillRound(ctx, 40, y, 670, 118, 16, got ? '#FFFFFF' : 'rgba(255,255,255,0.55)');
        ctx.lineWidth = 2;
        ctx.strokeStyle = got ? '#1D9E75' : '#B4B2A9';
        U.roundRect(ctx, 40, y, 670, 118, 16);
        ctx.stroke();
        U.text(ctx, got ? '★' : '☆', 80, y + 40, 34, got ? '#EF9F27' : '#B4B2A9', 'center');
        U.text(ctx, a.name, 120, y + 38, 24, got ? '#085041' : '#5F5E5A', 'left', '500');
        U.text(ctx, a.desc, 120, y + 78, 18, got ? '#0F6E56' : '#888780', 'left');
      });
      // 成就解锁提示
      if (GL.UI.achievementToast && GL.UI.achievementToast.life > 0) {
        var t = GL.UI.achievementToast;
        var def = GL.Config.ACHIEVEMENTS.find(function (a) { return a.id === t.id; });
        U.fillRound(ctx, 125, 1150, 500, 80, 16, 'rgba(15,110,86,0.94)');
        U.text(ctx, '成就解锁：' + (def ? def.name : t.id), 375, 1190, 22, '#FFFFFF', 'center', '500');
      }
    },

    // ---------- 每日挑战 ----------
    dailyButtons: function () {
      return [
        { id: 'back', x: 20, y: 20, w: 110, h: 80, label: '返回' },
        { id: 'dailyStart', x: 175, y: 900, w: 400, h: 110, label: '开始今日挑战' }
      ];
    },

    drawDaily: function (ctx) {
      ctx.fillStyle = '#FAEEDA';
      ctx.fillRect(0, 0, 750, 1334);
      var done = GL.DailyChallenge.isDoneToday();
      U.text(ctx, '每日挑战', 375, 130, 38, '#633806', 'center', '500');
      U.text(ctx, GL.DailyChallenge.todayKey(), 375, 190, 22, '#854F0B', 'center');
      U.fillRound(ctx, 75, 260, 600, 560, 20, '#FFFFFF');
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#EF9F27';
      U.roundRect(ctx, 75, 260, 600, 560, 20);
      ctx.stroke();
      U.text(ctx, '每天一关 · 全服相同', 375, 330, 24, '#633806', 'center', '500');
      U.text(ctx, '8 波进攻 + 小 Boss + 铁桶王', 375, 400, 21, '#854F0B', 'center');
      U.text(ctx, '初始绿能 400 · 核心生命 15', 375, 460, 20, '#854F0B', 'center');
      U.text(ctx, '胜利奖励：绿能 +' + GL.Config.DAILY.energyBonus, 375, 530, 21, '#993C1D', 'center', '500');
      U.text(ctx, '连续挑战天数：' + GL.SaveManager.data.daily.streak + ' 天', 375, 610, 20, '#854F0B', 'center');
      U.text(ctx, done ? '今日已完成，明天再来！' : '今日尚未挑战', 375, 690, 20, done ? '#0F6E56' : '#993C1D', 'center');
      var self = this;
      this.dailyButtons().forEach(function (b) {
        if (b.id === 'back') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, '#5F5E5A');
          U.text(ctx, '返回', b.x + b.w / 2, b.y + b.h / 2, 20, '#FFFFFF', 'center', '500');
        } else {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 16, done ? '#8C8C8C' : '#BA7517');
          U.text(ctx, done ? '今日已完成' : b.label, b.x + b.w / 2, b.y + b.h / 2, 25, '#FFFFFF', 'center', '500');
        }
      });
    },

    // ---------- 设置 ----------
    settingsButtons: function () {
      return [
        { id: 'back', x: 20, y: 20, w: 110, h: 80, label: '返回' },
        { id: 'bgm', x: 175, y: 330, w: 400, h: 90, label: '' },
        { id: 'sfx', x: 175, y: 440, w: 400, h: 90, label: '' },
        { id: 'heroMode', x: 175, y: 550, w: 400, h: 90, label: '' },
        { id: 'core', x: 175, y: 660, w: 400, h: 90, label: '' }
      ];
    },

    drawSettings: function (ctx) {
      ctx.fillStyle = '#F1EFE8';
      ctx.fillRect(0, 0, 750, 1334);
      U.text(ctx, '设置', 375, 130, 36, '#2C2C2A', 'center', '500');
      var s = GL.SaveManager.data.settings;
      this.settingsButtons().forEach(function (b) {
        if (b.id === 'back') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, '#5F5E5A');
          U.text(ctx, '返回', b.x + b.w / 2, b.y + b.h / 2, 20, '#FFFFFF', 'center', '500');
          return;
        }
        var label, value;
        if (b.id === 'bgm') { label = '背景音乐'; value = s.bgm ? '开' : '关'; }
        else if (b.id === 'sfx') { label = '音效'; value = s.sfx ? '开' : '关'; }
        else if (b.id === 'core') { label = '核心形象'; value = GL.SaveManager.getCoreName(); }
        else { label = '队长操作'; value = s.heroMode === 'manual' ? '半手动' : '全自动'; }
        U.fillRound(ctx, b.x, b.y, b.w, b.h, 14, '#FFFFFF');
        U.text(ctx, label, b.x + 30, b.y + b.h / 2, 23, '#2C2C2A', 'left', '500');
        U.fillRound(ctx, b.x + 220, b.y + 20, 160, b.h - 40, 10, b.id === 'core' ? '#F2C14E' : '#3B6D11');
        U.text(ctx, value, b.x + 300, b.y + b.h / 2, 19, b.id === 'core' ? '#412402' : '#FFFFFF', 'center', '500');
        if (b.id === 'core') U.text(ctx, '›', b.x + b.w - 26, b.y + b.h / 2, 26, '#8C8C8C', 'center');
      });
      U.text(ctx, '默认全自动，小朋友不用操作队长', 375, 810, 18, '#5F5E5A', 'center');
      U.text(ctx, '核心是你要守护的目标，可换成自己的照片', 375, 850, 17, '#8C8C8C', 'center');
    },

    // ---------- 我的核心（命名 + 自定义照片）----------
    coreButtons: function () {
      var arr = [
        { id: 'back', x: 20, y: 20, w: 110, h: 80, label: '返回' },
        { id: 'upload', x: 70, y: 690, w: 290, h: 88, label: '上传照片' },
        { id: 'rename', x: 390, y: 690, w: 290, h: 88, label: '自定义名字' },
        { id: 'clear', x: 70, y: 792, w: 290, h: 70, label: '恢复默认形象' }
      ];
      var names = (GL.Config.CORE && GL.Config.CORE.names) || [];
      for (var i = 0; i < names.length; i++) {
        arr.push({ id: 'preset', name: names[i], x: 60 + (i % 3) * 220, y: 468 + Math.floor(i / 3) * 92, w: 200, h: 76 });
      }
      return arr;
    },

    drawCore: function (ctx) {
      ctx.fillStyle = '#EAF3DE';
      ctx.fillRect(0, 0, 750, 1334);
      U.text(ctx, '我的核心', 375, 92, 34, '#27500A', 'center', '500');
      U.text(ctx, '把想守护的东西放在核心上', 375, 140, 19, '#3B6D11', 'center');

      var cx = 375, cy = 288, r = 100;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      var img = GL.CoreAvatar ? GL.CoreAvatar.get() : null;
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = '#4FC3F7';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
        ctx.fill();
        U.text(ctx, '核心', cx, cy, 30, '#FFFFFF', 'center', '500');
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#F2C14E';
      ctx.stroke();

      var name = GL.SaveManager.getCoreName();
      U.text(ctx, '名字：' + name, 375, 418, 24, '#27500A', 'center', '500');
      U.text(ctx, '选一个名字，或点「自定义名字」自己起', 375, 448, 15, '#5F5E5A', 'center');
      this.coreButtons().forEach(function (b) {
        if (b.id === 'back') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, '#5F5E5A');
          U.text(ctx, '返回', b.x + b.w / 2, b.y + b.h / 2, 20, '#FFFFFF', 'center', '500');
        } else if (b.id === 'preset') {
          var on = b.name === name;
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 14, on ? '#3B6D11' : '#FFFFFF');
          ctx.lineWidth = 2;
          ctx.strokeStyle = on ? '#27500A' : '#97C459';
          U.roundRect(ctx, b.x, b.y, b.w, b.h, 14);
          ctx.stroke();
          U.text(ctx, b.name, b.x + b.w / 2, b.y + b.h / 2, 20, on ? '#FFFFFF' : '#27500A', 'center', '500');
        } else if (b.id === 'upload') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 16, '#534AB7');
          U.text(ctx, '上传照片', b.x + b.w / 2, b.y + b.h / 2 - 10, 24, '#FFFFFF', 'center', '500');
          U.text(ctx, '从相册选一张', b.x + b.w / 2, b.y + b.h / 2 + 22, 15, 'rgba(255,255,255,0.75)', 'center');
        } else if (b.id === 'rename') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 16, '#0F6E56');
          U.text(ctx, '自定义名字', b.x + b.w / 2, b.y + b.h / 2 - 10, 24, '#FFFFFF', 'center', '500');
          U.text(ctx, '最多 ' + ((GL.Config.CORE && GL.Config.CORE.maxNameLen) || 6) + ' 个字', b.x + b.w / 2, b.y + b.h / 2 + 22, 15, 'rgba(255,255,255,0.75)', 'center');
        } else if (b.id === 'clear') {
          var hasPhoto = !!(GL.SaveManager.getCorePhoto && GL.SaveManager.getCorePhoto());
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 14, hasPhoto ? '#993C1D' : '#D3D1C7');
          U.text(ctx, '恢复默认形象', b.x + b.w / 2, b.y + b.h / 2, 20, hasPhoto ? '#FFFFFF' : '#8C8C8C', 'center', '500');
        }
      });

      U.text(ctx, '照片只保存在本机，不会上传服务器', 375, 902, 18, '#0F6E56', 'center', '500');
      U.text(ctx, '随时可以更换或恢复默认', 375, 934, 16, '#5F5E5A', 'center');
      if (GL.UI.coreHint) {
        U.fillRound(ctx, 125, 980, 500, 56, 14, 'rgba(0,0,0,0.62)');
        U.text(ctx, GL.UI.coreHint, 375, 1008, 18, '#FAC775', 'center');
      }
    },

    drawBattleHUD: function (ctx, scene) {
      U.fillRound(ctx, 0, 0, 750, 110, 0, 'rgba(24,36,28,0.92)');
      var btns = this.battleButtons();
      U.fillRound(ctx, btns[0].x, btns[0].y, btns[0].w, btns[0].h, 12, '#5F5E5A');
      U.text(ctx, '返回', btns[0].x + btns[0].w / 2, btns[0].y + btns[0].h / 2, 18, '#FFFFFF', 'center');
      U.text(ctx, '绿能 ' + Math.floor(scene.energy), 105, 38, 22, '#F2C14E', 'left', '500');
      U.text(ctx, '核心 ' + scene.coreHp + '/' + scene.maxCoreHp, 105, 76, 20, '#9FE1CB');
      U.text(ctx, scene.isInfinite ? ('第 ' + scene.waves.currentWave() + ' 波') : ('波次 ' + scene.waves.currentWave() + '/' + scene.waves.totalWaves()), 255, 55, 19, '#FFFFFF', 'left');

      // 三个技能按钮
      this.skillButtons(scene).forEach(function (b) {
        var st = b.state;
        var armed = scene.armedSkill === b.skillId;
        var color = !st || !st.unlocked ? '#5F5E5A' : (armed ? '#E24B4A' : (st.uses > 0 && st.cd <= 0 ? '#BA7517' : '#7A6A3A'));
        U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, color);
        ctx.lineWidth = 2;
        ctx.strokeStyle = armed ? '#FFFFFF' : 'rgba(255,255,255,0.35)';
        U.roundRect(ctx, b.x, b.y, b.w, b.h, 12);
        ctx.stroke();
        var cx = b.x + b.w / 2;
        if (!st || !st.unlocked) {
          U.text(ctx, '未解锁', cx, b.y + 26, 15, '#FFFFFF', 'center');
          U.text(ctx, GL.Config.SKILLS[b.skillId].needStars + '星', cx, b.y + 54, 14, 'rgba(255,255,255,0.7)', 'center');
        } else {
          U.text(ctx, b.label, cx, b.y + 24, 17, '#FFFFFF', 'center', '500');
          U.text(ctx, st.cd > 0 ? (Math.ceil(st.cd) + 's') : ('剩 ' + st.uses + ' 次'), cx, b.y + 54, 14, '#FFFFFF', 'center');
        }
      });

      U.fillRound(ctx, 0, 1204, 750, 130, 0, 'rgba(24,36,28,0.92)');
      if (scene.armedSkill) U.text(ctx, '点击战场释放「' + GL.Config.SKILLS[scene.armedSkill].name + '」', 375, 1250, 24, '#F2C14E', 'center', '500');
      else if (scene.phase === 'prep') U.text(ctx, '准备时间 ' + Math.ceil(scene.prepTimer) + 's · 点击空塔位种植物', 375, 1250, 22, '#FFFFFF', 'center');
      else U.text(ctx, '点击空塔位种植 · 点击已有植物升级 · 击杀获得绿能', 375, 1250, 20, '#FFFFFF', 'center');

      for (var i = 0; i < scene.toasts.length; i++) {
        var t = scene.toasts[i];
        ctx.globalAlpha = Math.min(1, t.life);
        U.fillRound(ctx, 175, 150, 400, 60, 14, 'rgba(0,0,0,0.55)');
        U.text(ctx, t.msg, 375, 180, 22, t.color, 'center', '500');
        ctx.globalAlpha = 1;
      }
    },

    drawBuildMenu: function (ctx, scene) {
      this.panel(ctx, 75, 330, 600, 640);
      U.text(ctx, '选择植物', 375, 385, 30, '#FFFFFF', 'center', '500');
      var self = this;
      this.buildItems().forEach(function (b) {
        if (b.id === 'close') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, '#5F5E5A');
          U.text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 20, '#FFFFFF', 'center');
          return;
        }
        var cfg = GL.Config.PLANTS[b.typeId];
        var unlocked = GL.SaveManager.isPlantUnlocked(b.typeId);
        var afford = scene.energy >= cfg.cost;
        U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, !unlocked ? '#3A3A3A' : (afford ? cfg.dark : '#5F5E5A'));
        ctx.beginPath();
        ctx.arc(b.x + 42, b.y + 50, 22, 0, Math.PI * 2);
        ctx.fillStyle = unlocked ? cfg.color : '#6B6B6B';
        ctx.fill();
        if (!unlocked) {
          U.text(ctx, '🔒', b.x + 42, b.y + 50, 22, '#FFFFFF', 'center');
          U.text(ctx, '通关 1-' + GL.Config.PLANT_UNLOCK[b.typeId] + ' 解锁', b.x + 78, b.y + 50, 17, 'rgba(255,255,255,0.65)', 'left');
        } else {
          U.text(ctx, cfg.name, b.x + 78, b.y + 35, 22, '#FFFFFF', 'left', '500');
          U.text(ctx, cfg.cost + ' 绿能', b.x + 78, b.y + 68, 18, '#FAC775');
          // 能力标签：让玩家一眼看出这株植物干什么用（尤其"对空"）
          if (cfg.tag) {
            var tw = cfg.tag.length * 15 + 16;
            U.fillRound(ctx, b.x + b.w - tw - 14, b.y + 18, tw, 26, 13, cfg.tag === '对空' ? 'rgba(242,193,78,0.92)' : 'rgba(255,255,255,0.22)');
            U.text(ctx, cfg.tag, b.x + b.w - tw / 2 - 14, b.y + 31, 14, cfg.tag === '对空' ? '#412402' : '#FFFFFF', 'center', '500');
          }
        }
      });
    },

    drawEvolveMenu: function (ctx, scene) {
      var plant = scene.evolveMenu;
      if (!plant) return;
      this.panel(ctx, 95, 420, 560, 520);
      U.text(ctx, plant.name, 375, 478, 30, '#FFFFFF', 'center', '500');
      U.text(ctx, '等级 ' + plant.level + ' / 5 · 生命 ' + Math.floor(plant.hp) + '/' + Math.floor(plant.maxHp), 375, 528, 19, '#C0DD97', 'center');
      var next = plant.level < 5;
      var cost = next ? GL.EvolutionSystem.costTo(plant.level + 1) : 0;
      var info = next
        ? ('下一级：' + GL.EvolutionSystem.getStats(plant.type, plant.level + 1).name + ' · ' + cost + ' 绿能')
        : ('终极形态 · ' + GL.Config.EVOLUTION.ultimate[plant.type]);
      U.text(ctx, info, 375, 590, 18, '#FAC775', 'center');
      U.text(ctx, '铲除返还 ' + Math.floor(plant.cfg.cost * 0.6) + ' 绿能', 375, 635, 17, 'rgba(255,255,255,0.65)', 'center');
      var self = this;
      this.evolveItems().forEach(function (b) {
        if (b.id === 'evolve') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, next ? '#3B6D11' : '#5F5E5A');
          U.text(ctx, next ? '升级' : '已满级', b.x + b.w / 2, b.y + b.h / 2, 22, '#FFFFFF', 'center', '500');
        } else if (b.id === 'sell') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, '#993C1D');
          U.text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 22, '#FFFFFF', 'center', '500');
        } else {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 12, '#5F5E5A');
          U.text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 18, '#FFFFFF', 'center');
        }
      });
    },

    drawResult: function (ctx, scene) {
      var r = scene.result;
      if (!r) return;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, 750, 1334);
      this.panel(ctx, 60, 250, 630, 850);
      U.text(ctx, r.win ? '通关成功！' : '防线失守', 375, 385, 44, r.win ? '#C0DD97' : '#F09595', 'center', '500');
      if (!r.infinite && r.win) {
        var s = '';
        for (var i = 0; i < 3; i++) s += i < r.stars ? '★' : '☆';
        U.text(ctx, s, 375, 470, 56, '#F2C14E', 'center');
      }
      U.text(ctx, '击杀 ' + r.kills + ' · 漏怪 ' + r.leaked, 375, 525, 24, '#FFFFFF', 'center');
      U.text(ctx, r.infinite ? ('坚持到第 ' + r.wave + ' 波') : ('关卡 ' + r.levelId), 375, 570, 22, '#C0DD97', 'center');
      if (r.unlocked && r.unlocked.length) {
        U.fillRound(ctx, 105, 608, 540, 40, 10, '#3B6D11');
        U.text(ctx, '新植物解锁：' + r.unlocked.join('、'), 375, 628, 19, '#FFFFFF', 'center', '500');
      } else {
        U.text(ctx, r.win && !r.infinite ? '继续前进，下一关等你！' : (r.win ? '再来挑战更高的波数！' : '再试一次，你可以的！'), 375, 620, 20, 'rgba(255,255,255,0.7)', 'center');
      }
      if (r.infinite) {
        var best = GL.SaveManager.data.infinite.bestWave;
        U.text(ctx, '历史最高：第 ' + best + ' 波', 375, 665, 22, '#FAC775', 'center');
      }
      this.resultButtons(scene).forEach(function (b) {
        if (b.role === 'primary') {
          // 呼吸光晕 + 金色主按钮，强烈引导点击
          var pulse = 0.5 + 0.5 * Math.sin(Date.now() / 260);
          U.fillRound(ctx, b.x - 8, b.y - 8, b.w + 16, b.h + 16, 20, 'rgba(242,193,78,' + (0.18 + pulse * 0.30) + ')');
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 16, '#F2C14E');
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#FFFFFF';
          U.roundRect(ctx, b.x, b.y, b.w, b.h, 16);
          ctx.stroke();
          U.text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 32, '#412402', 'center', '500');
        } else if (b.role === 'guide') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 14, '#7F77DD');
          U.text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 21, '#FFFFFF', 'center', '500');
        } else if (b.role === 'sub') {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 14, '#BA7517');
          U.text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 19, '#FFFFFF', 'center', '500');
        } else {
          U.fillRound(ctx, b.x, b.y, b.w, b.h, 14, 'rgba(255,255,255,0.14)');
          U.text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 18, 'rgba(255,255,255,0.75)', 'center');
        }
      });
    }
  };

  GL.UI = UI;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
