// 全部数值集中在配置表，对应文档第 2 章与 11.4 待办清单（灰盒初值）
(function (root) {
  'use strict';
  var GL = root.GL;

  // tag 用于建造菜单的能力标签，帮助玩家（尤其儿童）快速理解职能
  // v0.9：改名为「水果特攻队」——家庭常见水果 + 职能，名字即功能
  var PLANTS = {
    beanflower:  { id: 'beanflower',  name: '葡萄射手',   tag: '单体', role: 'ranged',  cost: 100, cd: 3,  hp: 120, damage: 10, interval: 0.8, range: 260, color: '#8E5BB8', dark: '#4E2C71' },
    hardnut:     { id: 'hardnut',     name: '椰子盾卫',   tag: '阻挡', role: 'block',   cost: 50,  cd: 8,  hp: 500, damage: 0,  interval: 0,   range: 0,   color: '#A9764A', dark: '#5E3C1C' },
    frostmush:   { id: 'frostmush',   name: '冰霜雪梨',   tag: '减速', role: 'slow',    cost: 150, cd: 10, hp: 130, damage: 8,  interval: 1.2, range: 180, color: '#86CFE0', dark: '#2E7A93', slow: 0.4, slowTime: 2 },
    flamecherry: { id: 'flamecherry', name: '火龙果炮',   tag: '范围', role: 'aoe',     cost: 150, cd: 18, hp: 80,  damage: 180, interval: 0,   range: 120, color: '#E85A8A', dark: '#9B1E4A', oneShot: true },
    chomper:     { id: 'chomper',     name: '大嘴榴莲',   tag: '啃咬', role: 'melee',   cost: 150, cd: 10, hp: 180, damage: 130, interval: 4.0, range: 95,  color: '#C9A227', dark: '#6E5A12' },
    vine:        { id: 'vine',        name: '荔枝电网',   tag: '连锁', role: 'chain',   cost: 200, cd: 14, hp: 140, damage: 24, interval: 1.1, range: 230, color: '#C23B33', dark: '#701C16', chain: 3 },
    dandelion:   { id: 'dandelion',   name: '杨桃飞镖',   tag: '对空', role: 'air',     cost: 150, cd: 12, hp: 120, damage: 35, interval: 1.0, range: 300, color: '#E8D44D', dark: '#8A7A12', airOnly: true }
  };

  // v0.8：解锁顺序按"能力需求"排——对空植物必须早于第一批飞行敌人
  // 通关第 n 关后解锁对应植物；第 1 关开局已有 beanflower/hardnut
  var PLANT_UNLOCK = {
    beanflower: 1, hardnut: 1, frostmush: 2, dandelion: 3,
    flamecherry: 4, chomper: 5, vine: 6
  };

  var EVOLUTION = {
    names: {
      beanflower:  ['葡萄射手', '双串葡萄', '三连葡萄', '葡萄机枪手', '星域葡萄王'],
      hardnut:     ['椰子盾卫', '铁皮椰子', '冰甲椰子', '熔岩椰子', '双界椰子王'],
      frostmush:   ['冰霜雪梨', '双心雪梨', '冰晶雪梨', '极寒雪梨', '永冻雪梨皇'],
      flamecherry: ['火龙果炮', '双心火龙果', '烈焰火龙果', '熔心火龙果', '炎爆火龙神'],
      chomper:     ['大嘴榴莲', '大口榴莲', '铁齿榴莲', '巨口榴莲', '吞天榴莲王'],
      vine:        ['荔枝电网', '双枝荔枝', '雷枝荔枝', '雷暴荔枝', '天罚荔枝王'],
      dandelion:   ['杨桃飞镖', '双星杨桃', '飞羽杨桃', '旋风杨桃', '风神杨桃王']
    },
    cost: [0, 100, 200, 350, 600],
    damageMul: [1, 1.6, 2.4, 3.5, 5.5],
    hpMul: [1, 1.5, 2.2, 3.0, 4.0],
    sizeAdd: [0, 0.15, 0.30, 0.45, 0.60],
    unlockAt: [0, 0, 3, 8, 12],
    ultimate: {
      beanflower: '子弹贯穿 3 个目标',
      hardnut: '被摧毁时对周围造成 200 伤害并冰冻 2 秒',
      frostmush: '减速提升至 70% 并周期造成冰晶伤害',
      flamecherry: '爆炸范围 +50% 且留下灼烧区域',
      chomper: '咀嚼时间减半且击杀返还 30 绿能',
      vine: '弹射目标 +3 个',
      dandelion: '可攻击隐身敌人且伤害翻倍'
    },
    // v0.6：究极技能参数化，供战斗层统一读取
    ultimateFx: {
      beanflower:  { pierce: 3 },
      hardnut:     { deathDamage: 200, deathRadius: 160, freeze: 2 },
      frostmush:   { slow: 0.7, shardDamage: 12, shardInterval: 2 },
      flamecherry: { radiusMul: 1.5, burnDamage: 30, burnDuration: 3 },
      chomper:     { chewMul: 0.5, killRefund: 30 },
      vine:        { chainBonus: 3 },
      dandelion:   { canHitStealth: true }
    }
  };

  var ENEMIES = {
    zombie:     { id: 'zombie',     name: '普通僵尸', hp: 60,   speed: 35, armor: 0,    reward: 20,  color: '#8C9C6E', radius: 18 },
    cone:       { id: 'cone',       name: '路障僵尸', hp: 130,  speed: 35, armor: 0.15, reward: 26,  color: '#C88B4A', radius: 19 },
    bucket:     { id: 'bucket',     name: '铁桶僵尸', hp: 260,  speed: 28, armor: 0.30, reward: 34,  color: '#93A3B4', radius: 20 },
    runner:     { id: 'runner',     name: '疾行僵尸', hp: 55,   speed: 75, armor: 0,    reward: 24,  color: '#D67A5B', radius: 16 },
    bat:        { id: 'bat',        name: '飞行蝠',   hp: 80,   speed: 60, armor: 0,    reward: 28,  color: '#7B6BB0', radius: 16, flying: true },
    stealth:    { id: 'stealth',    name: '隐身刺客', hp: 110,  speed: 50, armor: 0.1,  reward: 36,  color: '#5C6478', radius: 18, stealth: true },
    healer:     { id: 'healer',     name: '治疗师',   hp: 100,  speed: 30, armor: 0,    reward: 40,  color: '#57A87E', radius: 18, healer: true },
    boss:       { id: 'boss',       name: '机械巨兽', hp: 1500, speed: 18, armor: 0.25, reward: 200, color: '#6E4B8C', radius: 34, boss: true },
    // 大 Boss「铁桶王」：铁桶僵尸的王者形态，几何图形绘制，零额外美术成本
    // 特性：高护甲、50% 减速抗性、每 7 秒召唤 2 只普通僵尸、漏怪扣 8 点核心生命
    bucketking: { id: 'bucketking', name: '铁桶王', hp: 3000, speed: 20, armor: 0.35, reward: 300, color: '#8FA3B8', radius: 44, boss: true, slowResist: 0.5, summonEvery: 7, summonType: 'zombie', summonCount: 2, coreDamage: 8 }
  };

  // 关卡：1 章 12 关。每关 8~14 波，中部 1 个小 Boss，末波 1 个大 Boss。
  // 小 Boss = 路障僵尸放大版（复用美术）；大 Boss = 铁桶王（几何绘制）。
  function makeLevel(n) {
    var waves = [];
    var count = 10 + Math.floor(n / 2);         // 第1关 10 波，第12关 16 波
    var miniWave = Math.ceil(count * 0.6);      // 小 Boss 出现在约 60% 处
    for (var w = 1; w <= count; w++) {
      var groups = [];
      // v0.7：第 1-2 关保持新手宽松，第 3 关起明显加量
      var density = n <= 2 ? 1 : (n <= 6 ? 1.5 : 2.2);
      var base = Math.round((5 + w * 2 + n) * density);
      groups.push({ enemy: 'zombie', count: base, interval: Math.max(0.5, 1.0 - n * 0.02) });
      if (n >= 2 && w >= 2) groups.push({ enemy: 'runner', count: Math.floor(w * 1.2), interval: 0.8 });
      // 飞行敌人从第 5 关起：此时玩家已通过第 3 关解锁对空植物，避免"打不到又躲不开"
      if (n >= 5 && w >= 3) groups.push({ enemy: 'bat', count: Math.floor(w), interval: 0.9 });
      if (n >= 5 && w >= 4) groups.push({ enemy: 'cone', count: Math.floor(w * 0.9), interval: 1.0 });
      // 隐身敌人从第 8 关起：此时范围/连锁植物均已解锁，可破隐
      if (n >= 8 && w >= 5) groups.push({ enemy: 'stealth', count: Math.floor(w * 0.6), interval: 1.2 });

      // 小 Boss：路障僵尸放大 1.7 倍、3 倍血量（第 1 关也出现，提前建立 Boss 预期）
      if (w === miniWave) {
        groups.push({ enemy: 'cone', count: 1, interval: 1, mods: { hpMul: 3, scale: 1.7, rewardMul: 4, miniBoss: true } });
      }
      // 大 Boss：每关末波必有；血量随关卡成长，第 1 关为削弱版以便新手过关
      if (w === count) {
        groups.push({ enemy: 'bucketking', count: 1, interval: 1,
          mods: { hpMul: n === 1 ? 0.45 : 0.8 + n * 0.06 } });
      }
      // v0.7：波次间隔 4.5 秒，重叠生成，节奏明显加快
      waves.push({ id: w, delay: w === 1 ? 0 : 4.5, groups: groups });
    }
    return {
      id: '1-' + n,
      name: '第 1 章 · 第 ' + n + ' 关',
      prepTime: n === 1 ? 20 : 14,
      startEnergy: n === 1 ? 400 : 300 + n * 10,
      energyPerSec: 8,
      waveBonus: 80,
      coreHp: n === 1 ? 20 : 15,
      waves: waves
    };
  }

  var LEVELS = {};
  for (var i = 1; i <= 12; i++) LEVELS['1-' + i] = makeLevel(i);

  var INFINITE = {
    unlockStars: 15,
    hpGrowth: 0.06,
    speedGrowth: 0.008,
    speedCap: 1.6,
    dropGrowth: 0.02,
    eliteEvery: 5,
    bossEvery: 10,
    supplyEvery: 10,
    maxAlive: 60,
    startEnergy: 400,
    coreHp: 20
  };

  var SKILLS = {
    meteor:     { id: 'meteor',     name: '流星雨',   damage: 220, radius: 150, cd: 60, uses: 2, needStars: 0,  target: true },
    reinforce:  { id: 'reinforce',  name: '援军召唤', duration: 15, cd: 45, uses: 2, needStars: 6,  target: false },
    tide:       { id: 'tide',       name: '绿能潮汐', energy: 180, cd: 90, uses: 1, needStars: 12, target: false }
  };

  var ACHIEVEMENTS = [
    { id: 'first_win',    name: '初战告捷',   desc: '通关任意一关',                 check: 'winAny' },
    { id: 'three_star',   name: '完美防守',   desc: '任意关卡获得 3 星',           check: 'threeStar' },
    { id: 'first_ultimate', name: '究极之力', desc: '培育出第一株究极植物',        check: 'ultimate' },
    { id: 'chapter1',     name: '绿野守护者', desc: '通关第 1 章全部 12 关',        check: 'chapter1' },
    { id: 'infinite10',   name: '不屈防线',   desc: '无限模式坚持到第 10 波',       check: 'infinite10' },
    { id: 'infinite30',   name: '钢铁长城',   desc: '无限模式坚持到第 30 波',       check: 'infinite30' },
    { id: 'boss_slayer',  name: '铁桶克星',   desc: '击败大 Boss 铁桶王',           check: 'bossKill' },
    { id: 'collector',    name: '植物收藏家', desc: '解锁全部 7 种植物',            check: 'allPlants' }
  ];

  var DAILY = {
    // 每日挑战：固定种子生成，每天一关，胜利奖励绿能与星星进度
    energyBonus: 200,
    starBonus: 0,
    waves: 8,
    startEnergy: 400,
    coreHp: 15
  };

  // v0.6：广告位与频次配置（对应文档 5.1，儿童向已收紧）
  // adUnitId 为占位值，提审前替换为微信/抖音后台申请的真实广告位 ID
  var ADS = {
    enabled: true,
    unitIds: {
      rewardedRevive:  'adunit-placeholder-revive',
      rewardedDouble:  'adunit-placeholder-double',
      rewardedDaily:   'adunit-placeholder-daily',
      interstitial:    'adunit-placeholder-interstitial',
      banner:          'adunit-placeholder-banner'
    },
    limits: {
      revivePerRun: 1,
      doublePerLevel: 1,
      dailyPerDay: 2,
      interstitialMinGapSec: 300,
      interstitialPerDay: 2
    }
  };

  var HERO = {
    // 英雄队长：默认全自动，儿童无需操作
    damage: 16,
    interval: 0.9,
    range: 190,
    hp: 300
  };

  // v0.8：玩家核心的自定义（命名 + 本机照片），照片只存本机、不上传
  var CORE = {
    defaultName: '绿野核心',
    names: ['绿野核心', '萝卜队长', '小南瓜', '能量花苞', '星星堡垒', '西瓜小屋'],
    maxNameLen: 6,
    photoSize: 256
  };

  GL.Config = {
    PLANTS: PLANTS,
    EVOLUTION: EVOLUTION,
    ENEMIES: ENEMIES,
    LEVELS: LEVELS,
    INFINITE: INFINITE,
    SKILLS: SKILLS,
    ACHIEVEMENTS: ACHIEVEMENTS,
    DAILY: DAILY,
    ADS: ADS,
    PLANT_UNLOCK: PLANT_UNLOCK,
    HERO: HERO,
    CORE: CORE,
    plantList: ['beanflower', 'hardnut', 'frostmush', 'flamecherry', 'chomper', 'vine', 'dandelion']
  };
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
