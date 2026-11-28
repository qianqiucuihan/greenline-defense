// 关卡设计校验：把"这关是否合理"变成可执行规则
// 核心原则：玩家进入某一关时手上能拿到的植物，必须足以应对这关所有敌人类型
// 1) 静态校验 validate()：供测试与开发期自检，设计出错会直接报错
// 2) 运行时兜底 sanitizeSpawn()：每日挑战/无限模式等动态关卡若出现"无解敌人"，自动降级为普通僵尸
(function (root) {
  'use strict';
  var GL = root.GL;

  var LevelDesign = {
    // 进入第 levelNo 关时已解锁的植物
    // 约定：PLANT_UNLOCK = 1 表示开局即拥有；n > 1 表示"通关第 n 关后解锁"
    plantsAvailableAt: function (levelNo) {
      var cfg = GL.Config;
      var list = [];
      for (var i = 0; i < cfg.plantList.length; i++) {
        var id = cfg.plantList[i];
        var unlock = cfg.PLANT_UNLOCK[id];
        if (unlock === undefined) unlock = 1;
        if (unlock === 1 || unlock < levelNo) list.push(id);
      }
      return list;
    },

    // 某植物能否打到某类敌人（够不够得着，不考虑射程）
    plantCanHit: function (plantId, enemyId) {
      var p = GL.Config.PLANTS[plantId];
      var e = GL.Config.ENEMIES[enemyId];
      if (!p || !e) return false;
      var fx = (GL.Config.EVOLUTION.ultimateFx || {})[plantId] || {};
      if (e.flying) return !!p.airOnly || !!fx.canHitFlying;
      if (e.stealth) return p.role === 'aoe' || p.role === 'chain' || !!fx.canHitStealth;
      return !p.airOnly;
    },

    _anyCan: function (enemyId, levelNo) {
      var ids = levelNo ? this.plantsAvailableAt(levelNo) : GL.SaveManager.data.unlockedPlants;
      for (var i = 0; i < ids.length; i++) {
        if (this.plantCanHit(ids[i], enemyId)) return true;
      }
      return false;
    },

    hasAntiAir: function (levelNo) { return this._anyCan('bat', levelNo || 0); },
    hasAntiStealth: function (levelNo) { return this._anyCan('stealth', levelNo || 0); },

    // 依据当前存档判断（用于战斗运行时）
    canHitFlyingNow: function () { return this._anyCan('bat', 0); },
    canHitStealthNow: function () { return this._anyCan('stealth', 0); },

    // 运行时兜底：玩家当前没有对策的敌人 → 降级为普通僵尸，避免出现"打不到又躲不开"的死局
    sanitizeSpawn: function (type) {
      var cfg = GL.Config.ENEMIES[type];
      if (!cfg) return type;
      if (cfg.flying && !this.canHitFlyingNow()) return 'zombie';
      if (cfg.stealth && !this.canHitStealthNow()) return 'zombie';
      return type;
    },

    totalCount: function (level) {
      var total = 0;
      (level.waves || []).forEach(function (w) {
        (w.groups || []).forEach(function (g) { total += g.count * (w.mods ? 1 : 1); });
      });
      return total;
    },

    // 敌人总有效血量，用于判断难度曲线是否递增
    totalHp: function (level) {
      var hp = 0;
      (level.waves || []).forEach(function (w) {
        (w.groups || []).forEach(function (g) {
          var ec = GL.Config.ENEMIES[g.enemy];
          if (!ec) return;
          var mul = (g.mods && g.mods.hpMul) || 1;
          hp += ec.hp * mul * g.count;
        });
      });
      return Math.round(hp);
    },

    // 单局时长估算：最后一波生成结束时间 + 最后一批敌人走完全程的时间
    estimateDuration: function (level) {
      var self = this;
      var cursor = 0;
      var spawnEnd = 0;
      (level.waves || []).forEach(function (w, i) {
        var gap = i === 0 ? (w.delay || 0) : (w.gap !== undefined ? w.gap : 4.5);
        cursor += gap;
        var span = 0;
        (w.groups || []).forEach(function (g) {
          span = Math.max(span, (g.count - 1) * (g.interval || 1));
        });
        spawnEnd = Math.max(spawnEnd, cursor + span);
      });
      var travel = self.travelTime(level);
      return { spawnEnd: Math.round(spawnEnd), travel: Math.round(travel), approx: Math.round(spawnEnd + travel) };
    },

    // 最慢敌人走完全程所需时间（用于判断单局长度）
    travelTime: function (level) {
      var len = 0;
      if (GL.MAPS && GL.MAPS[0]) {
        var wps = GL.MAPS[0].waypoints;
        for (var i = 0; i < wps.length - 1; i++) len += GL.Utils.dist(wps[i].x, wps[i].y, wps[i + 1].x, wps[i + 1].y);
      }
      var slowest = 35;
      (level.waves || []).forEach(function (w) {
        (w.groups || []).forEach(function (g) {
          var ec = GL.Config.ENEMIES[g.enemy];
          if (ec && ec.speed && ec.speed < slowest) slowest = ec.speed;
        });
      });
      return len / Math.max(1, slowest);
    },

    // 单关静态校验，返回问题列表（severity: error 会阻断测试，warn 仅提示）
    validate: function (level, mapIndex) {
      var self = this;
      var issues = [];
      function err(code, msg, severity) {
        issues.push({ level: level.id, code: code, msg: msg, severity: severity || 'error' });
      }

      var m = /^1-(\d+)$/.exec(level.id || '');
      var n = m ? parseInt(m[1], 10) : 0;
      if (!level.waves || !level.waves.length) { err('no_waves', '没有任何波次'); return issues; }

      // ① 节奏：波数与波间隔
      if (level.waves.length < 8) err('waves_low', '波次仅 ' + level.waves.length + ' 波，节奏过短');
      if (level.waves.length > 22) err('waves_high', '波次达 ' + level.waves.length + ' 波，单局过长');
      level.waves.forEach(function (w, i) {
        var gap = i === 0 ? (w.delay || 0) : (w.gap !== undefined ? w.gap : 4.5);
        if (i === 0 && gap > 25) err('prep_high', '首波等待 ' + gap + 's 过长');
        if (i > 0 && gap > 6) err('gap_high', '第 ' + w.id + ' 波间隔 ' + gap + 's 过长，会打成一波');
        if (i > 0 && gap < 2) err('gap_low', '第 ' + w.id + ' 波间隔 ' + gap + 's 过短，敌人会堆叠');
        if (!w.groups || !w.groups.length) err('empty_wave', '第 ' + w.id + ' 波没有敌人');
      });

      // ② 能力匹配：飞行/隐身敌人出现时，玩家必须已经有对策
      var firstFlying = null, firstStealth = null;
      level.waves.forEach(function (w) {
        (w.groups || []).forEach(function (g) {
          var ec = GL.Config.ENEMIES[g.enemy];
          if (!ec) { err('unknown_enemy', '未知敌人类型 ' + g.enemy); return; }
          if (ec.flying && firstFlying === null) firstFlying = w.id;
          if (ec.stealth && firstStealth === null) firstStealth = w.id;
        });
      });
      if (firstFlying !== null && n) {
        if (!this.hasAntiAir(n)) {
          err('no_antiair', '第 ' + firstFlying + ' 波出现飞行敌人，但进入本关时还没有对空植物');
        }
      }
      if (firstStealth !== null && n) {
        if (!this.hasAntiStealth(n)) {
          err('no_antistealth', '第 ' + firstStealth + ' 波出现隐身敌人，但进入本关时没有能破隐的植物');
        }
      }

      // ③ Boss 结构：末波大 Boss + 中段小 Boss
      var lastWave = level.waves[level.waves.length - 1];
      var hasBoss = (lastWave.groups || []).some(function (g) {
        var ec = GL.Config.ENEMIES[g.enemy];
        return ec && ec.boss;
      });
      if (!hasBoss) err('no_boss', '末波缺少大 Boss，结尾缺少高潮');
      var hasMini = level.waves.some(function (w) {
        return (w.groups || []).some(function (g) { return g.mods && g.mods.miniBoss; });
      });
      if (!hasMini) err('no_miniboss', '缺少小 Boss，中段缺少节奏点');

      // ④ 地图够不够用
      var map = GL.MAPS ? GL.MAPS[mapIndex % GL.MAPS.length] : null;
      if (map) {
        if (map.towers.length < 8) err('few_towers', '塔位仅 ' + map.towers.length + ' 个，铺不开防线');
        if (map.blocks.length < 2) err('few_blocks', '阻挡位仅 ' + map.blocks.length + ' 个，硬壳果无处安放');
        var uniq = {};
        map.towers.concat(map.blocks).forEach(function (s) {
          var key = Math.round(s.x / 20) + '_' + Math.round(s.y / 20);
          if (uniq[key]) err('slot_overlap', '地图「' + map.name + '」有重叠的塔位/阻挡位');
          uniq[key] = true;
        });
      }

      // ⑤ 经济与时长
      var cheapest = 999;
      var ids = n ? this.plantsAvailableAt(n) : GL.Config.plantList;
      ids.forEach(function (id) {
        cheapest = Math.min(cheapest, GL.Config.PLANTS[id].cost);
      });
      if (level.startEnergy < cheapest * 2) {
        err('energy_low', '起始绿能 ' + level.startEnergy + '，不足开局种 2 株（最便宜 ' + cheapest + '）');
      }
      var dur = this.estimateDuration(level);
      if (dur.approx < 90) err('short', '估算时长 ' + dur.approx + 's，太短');
      if (dur.approx > 360) err('long', '估算时长 ' + dur.approx + 's，太长');

      return issues;
    },

    // 12 关全量校验 + 难度曲线
    validateAll: function () {
      var all = [];
      var curve = [];
      for (var n = 1; n <= 12; n++) {
        var lv = GL.Config.LEVELS['1-' + n];
        if (!lv) continue;
        var mapIndex = (n - 1) % (GL.MAPS ? GL.MAPS.length : 1);
        all = all.concat(this.validate(lv, mapIndex));
        curve.push({
          level: lv.id,
          waves: lv.waves.length,
          enemies: this.totalCount(lv),
          hp: this.totalHp(lv),
          duration: this.estimateDuration(lv).approx,
          map: GL.MAPS && GL.MAPS[mapIndex] ? GL.MAPS[mapIndex].name : ''
        });
      }
      for (var i = 1; i < curve.length; i++) {
        if (curve[i].hp < curve[i - 1].hp) {
          all.push({ level: curve[i].level, code: 'curve_down', severity: 'error', msg: '敌人总血量低于上一关，难度出现倒挂' });
        }
        if (curve[i].duration < curve[i - 1].duration - 30) {
          all.push({ level: curve[i].level, code: 'curve_short', severity: 'warn', msg: '单局时长明显短于上一关' });
        }
      }
      return { issues: all, curve: curve };
    }
  };

  GL.LevelDesign = LevelDesign;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
