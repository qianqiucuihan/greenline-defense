// 入口与主循环：状态切换、输入分发、存档结算
(function (root) {
  'use strict';
  var GL = root.GL;
  var U = GL.Utils;

  GL.Analytics = {
    record: function (name, params) {
      if (typeof console !== 'undefined' && console.log) console.log('[GL]', name, params || '');
    }
  };

  var canvas = GL.Platform.canvas;
  var ctx = GL.Platform.ctx;
  var state = GL.Scene.MENU;
  var battle = null;

  function resize() {
    if (GL.Platform.type !== 'browser') return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var scale = Math.min(vw / GL.DESIGN.width, vh / GL.DESIGN.height);
    canvas.style.width = Math.floor(GL.DESIGN.width * scale) + 'px';
    canvas.style.height = Math.floor(GL.DESIGN.height * scale) + 'px';
  }

  function startBattle(levelId, infinite) {
    battle = new GL.BattleScene(levelId, infinite);
    battle.start();
    state = GL.Scene.BATTLE;
    GL.Analytics.record(infinite ? 'infinite_run_start' : 'level_start', { level: levelId });
  }

  function settleBattle() {
    var r = battle.result;
    if (!r) return;
    if (r.infinite) {
      var inf = GL.SaveManager.data.infinite;
      var today = new Date().toISOString().slice(0, 10);
      if (inf.lastDate !== today) { inf.todayWave = 0; inf.lastDate = today; }
      if (r.wave > inf.todayWave) inf.todayWave = r.wave;
      if (r.wave > inf.bestWave) inf.bestWave = r.wave;
      GL.Analytics.record('infinite_run_end', { wave: r.wave, kills: r.kills });
    } else if (r.win) {
      if (r.daily) {
        GL.DailyChallenge.claim();
        battle.energy += GL.Config.DAILY.energyBonus;
      } else {
        var old = GL.SaveManager.data.stars[r.levelId] || 0;
        GL.SaveManager.data.stars[r.levelId] = Math.max(old, r.stars);
      }
      GL.SaveManager.data.stats.totalKills += r.kills;
      // v0.7：通关后解锁新植物，并在结算页提示
      var no = parseInt(r.levelId.split('-')[1], 10);
      var gained = GL.SaveManager.unlockPlantsForLevel(no);
      if (gained.length) {
        r.unlocked = gained;
        GL.Audio.play('achieve');
      }
      GL.Achievements.check('level_end', { win: true, stars: r.stars });
      GL.Analytics.record('level_end', { level: r.levelId, stars: r.stars });
    }
    if (r.infinite) GL.Achievements.check('infinite_end', { wave: r.wave });
    GL.SaveManager.save();
    state = GL.Scene.RESULT;
  }

  function hit(r, x, y) { return U.inRect(x, y, r); }

  function onDown(x, y) {
    // 点击涟漪反馈：确认输入已被游戏接收（对儿童玩家尤其重要）
    GL.UI.lastTap = { x: x, y: y, life: 0.45 };
    var i, b;

    if (state === GL.Scene.MENU) {
      GL.UI.toastLocked = false;
      var menu = GL.UI.menuButtons();
      for (i = 0; i < menu.length; i++) {
        b = menu[i];
        if (!hit(b, x, y)) continue;
        GL.Audio.play('click');
        if (b.id === 'start') state = GL.Scene.LEVELS;
        else if (b.id === 'daily') state = GL.Scene.DAILY;
        else if (b.id === 'codex') state = GL.Scene.CODEX;
        else if (b.id === 'achievements') state = GL.Scene.ACHIEVEMENTS;
        else if (b.id === 'settings') state = GL.Scene.SETTINGS;
        else if (b.id === 'infinite') {
          if (GL.SaveManager.isInfiniteUnlocked()) startBattle(null, true);
          else GL.UI.toastLocked = true;
        } else if (b.id === 'reset') {
          GL.SaveManager.reset();
        }
        return;
      }
      return;
    }

    if (state === GL.Scene.LEVELS) {
      var levels = GL.UI.levelButtons();
      for (i = 0; i < levels.length; i++) {
        b = levels[i];
        if (!hit(b, x, y)) continue;
        if (b.id === 'back') state = GL.Scene.MENU;
        else startBattle('1-' + b.index, false);
        return;
      }
      return;
    }

    if (state === GL.Scene.CODEX) {
      GL.UI.codexButtons().forEach(function (b) { if (hit(b, x, y)) state = GL.Scene.MENU; });
      return;
    }

    if (state === GL.Scene.ACHIEVEMENTS) {
      GL.UI.achievementButtons().forEach(function (b) { if (hit(b, x, y)) state = GL.Scene.MENU; });
      return;
    }

    if (state === GL.Scene.DAILY) {
      var db = GL.UI.dailyButtons();
      for (i = 0; i < db.length; i++) {
        b = db[i];
        if (!hit(b, x, y)) continue;
        if (b.id === 'back') state = GL.Scene.MENU;
        else if (b.id === 'dailyStart' && !GL.DailyChallenge.isDoneToday()) startBattle('daily-' + GL.DailyChallenge.todayKey(), false);
        return;
      }
      return;
    }

    if (state === GL.Scene.SETTINGS) {
      var sb = GL.UI.settingsButtons();
      var st = GL.SaveManager.data.settings;
      for (i = 0; i < sb.length; i++) {
        b = sb[i];
        if (!hit(b, x, y)) continue;
        if (b.id === 'back') state = GL.Scene.MENU;
        else if (b.id === 'bgm') st.bgm = !st.bgm;
        else if (b.id === 'sfx') st.sfx = !st.sfx;
        else if (b.id === 'core') { GL.UI.coreHint = ''; state = GL.Scene.CORE; }
        else if (b.id === 'heroMode') st.heroMode = st.heroMode === 'manual' ? 'auto' : 'manual';
        GL.SaveManager.save();
        GL.Audio.play('click');
        return;
      }
      return;
    }

    if (state === GL.Scene.CORE) {
      var cb = GL.UI.coreButtons();
      for (i = 0; i < cb.length; i++) {
        b = cb[i];
        if (!hit(b, x, y)) continue;
        GL.Audio.play('click');
        if (b.id === 'back') { state = GL.Scene.SETTINGS; return; }
        if (b.id === 'preset') { GL.SaveManager.setCoreName(b.name); return; }
        if (b.id === 'clear') { GL.SaveManager.setCorePhoto(''); GL.UI.coreHint = '已恢复默认核心形象'; return; }
        if (b.id === 'upload') {
          if (!GL.Platform.canPickImage()) { GL.UI.coreHint = '当前环境不支持选图，请用预设名字'; return; }
          GL.Platform.pickImage(function (src) {
            if (!src) return;
            GL.Platform.makeAvatar(src, function (avatar) {
              GL.SaveManager.setCorePhoto(avatar);
              GL.UI.coreHint = '照片已设为你的核心形象';
              GL.Audio.play('achieve');
            });
          });
          return;
        }
        if (b.id === 'rename') {
          var ok = GL.Platform.promptText(GL.SaveManager.getCoreName(), function (text) {
            if (text === null || text === undefined) return;
            if (!GL.SaveManager.setCoreName(text)) GL.UI.coreHint = '名字不能为空';
            else GL.UI.coreHint = '名字已更新';
          });
          if (!ok) GL.UI.coreHint = '当前环境不支持输入，请选上面的名字';
          return;
        }
        return;
      }
      return;
    }

    if (state === GL.Scene.RESULT) {
      var resultBtns = GL.UI.resultButtons(battle);
      for (i = 0; i < resultBtns.length; i++) {
        b = resultBtns[i];
        if (!hit(b, x, y)) continue;
        if (b.id === 'again') startBattle(battle.levelId, battle.isInfinite);
        else if (b.id === 'nextLevel') {
          var no = parseInt(battle.levelId.split('-')[1], 10);
          startBattle('1-' + (no + 1), false);
        }
        else if (b.id === 'infinite') startBattle(null, true);
        else if (b.id === 'map') {
          state = battle.isInfinite ? GL.Scene.MENU : GL.Scene.LEVELS;
          GL.AdService.maybeShowInterstitial();
        }
        else if (b.id === 'double') {
          var rid = battle.result && battle.result.levelId;
          if (rid && GL.AdService.isDoubleUsed(rid)) {
            battle.result.doubled = true;
            return;
          }
          GL.AdService.showRewarded('rewardedDouble', function (ok) {
            if (!ok || !battle.result) return;
            if (!battle.result.infinite && battle.result.win) {
              var id = battle.result.levelId;
              GL.SaveManager.data.stars[id] = Math.min(3, (GL.SaveManager.data.stars[id] || 0) + 1);
              GL.SaveManager.save();
              GL.AdService.markDoubleUsed(id);
              battle.result.doubled = true;
            } else {
              battle.energy += 200;
            }
          });
        }
        return;
      }
      return;
    }

    if (state !== GL.Scene.BATTLE || !battle) return;

    if (battle.buildMenu) {
      var items = GL.UI.buildItems();
      for (i = 0; i < items.length; i++) {
        b = items[i];
        if (!hit(b, x, y)) continue;
        if (b.id === 'close') battle.buildMenu = null;
        else battle.buildPlant(battle.buildMenu, b.typeId);
        return;
      }
      battle.buildMenu = null;
      return;
    }

    if (battle.evolveMenu) {
      var evo = GL.UI.evolveItems();
      for (i = 0; i < evo.length; i++) {
        b = evo[i];
        if (!hit(b, x, y)) continue;
        if (b.id === 'evolve') battle.evolvePlant(battle.evolveMenu);
        else if (b.id === 'sell') battle.sellPlant(battle.evolveMenu);
        else battle.evolveMenu = null;
        return;
      }
      battle.evolveMenu = null;
      return;
    }

    var btns = GL.UI.battleButtons();
    for (i = 0; i < btns.length; i++) {
      b = btns[i];
      if (!hit(b, x, y)) continue;
      if (b.id === 'back') {
        state = battle.isInfinite ? GL.Scene.MENU : GL.Scene.LEVELS;
      } else if (b.id === 'skill') {
        battle.activateSkill(b.skillId);
      }
      return;
    }

    if (battle.armedSkill) {
      battle.useSkill(battle.armedSkill, x, y);
      return;
    }

    var slots = battle.path.slots;
    for (i = 0; i < slots.length; i++) {
      var s = slots[i];
      if (U.dist(x, y, s.x, s.y) > 48) continue;
      if (s.plant && !s.plant.dead) battle.evolveMenu = s.plant;
      else battle.buildMenu = s;
      return;
    }
  }

  var last = 0;
  function loop(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0);
    last = ts;

    if (state === GL.Scene.BATTLE && battle) {
      battle.update(dt);
      if (battle.result) settleBattle();
    }
    if (GL.UI.achievementToast && GL.UI.achievementToast.life > 0) {
      GL.UI.achievementToast.life -= dt;
    }

    ctx.clearRect(0, 0, GL.DESIGN.width, GL.DESIGN.height);
    if (GL.UI.lastTap && GL.UI.lastTap.life > 0) {
      GL.UI.lastTap.life -= dt;
      var t = GL.UI.lastTap;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 18 + (0.45 - t.life) * 60, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,' + Math.max(0, t.life / 0.45) + ')';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    if (state === GL.Scene.MENU) {
      GL.UI.drawMenu(ctx);
      if (GL.UI.toastLocked) {
        U.fillRound(ctx, 175, 860, 400, 64, 14, 'rgba(0,0,0,0.6)');
        U.text(ctx, '通关第 1 章或累计 15 星后解锁', 375, 892, 18, '#FAC775', 'center');
      }
    } else if (state === GL.Scene.LEVELS) {
      GL.UI.drawLevels(ctx);
    } else if (state === GL.Scene.CODEX) {
      GL.UI.drawCodex(ctx);
    } else if (state === GL.Scene.ACHIEVEMENTS) {
      GL.UI.drawAchievements(ctx);
    } else if (state === GL.Scene.DAILY) {
      GL.UI.drawDaily(ctx);
    } else if (state === GL.Scene.SETTINGS) {
      GL.UI.drawSettings(ctx);
    } else if (state === GL.Scene.CORE) {
      GL.UI.drawCore(ctx);
    } else if (state === GL.Scene.BATTLE && battle) {
      battle.drawWorld(ctx);
      GL.UI.drawBattleHUD(ctx, battle);
      if (battle.buildMenu) GL.UI.drawBuildMenu(ctx, battle);
      if (battle.evolveMenu) GL.UI.drawEvolveMenu(ctx, battle);
    } else if (state === GL.Scene.RESULT && battle) {
      battle.drawWorld(ctx);
      GL.UI.drawBattleHUD(ctx, battle);
      GL.UI.drawResult(ctx, battle);
    }

    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(loop);
  }

  GL.Main = {
    start: function () {
      GL.SaveManager.load();
      GL.AdService.load();
      GL.Audio.startBgm();
      resize();
      if (typeof window !== 'undefined') window.addEventListener('resize', resize);
      GL.Platform.bindInput({ down: onDown, move: function () {}, up: function () {} });
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(loop);
    },
    // 冒烟测试与开发调试用接口，不参与正常游戏逻辑
    debug: {
      click: onDown,
      state: function () { return state; },
      battle: function () { return battle; },
      tick: function (dt) { loop((last || 0) + dt * 1000); }
    }
  };
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
