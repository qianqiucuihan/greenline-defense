// 关卡系统测试：波次密度、植物解锁、多套地图
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const noop = () => {};
const ctxMock = new Proxy({}, { get(t, k) {
  if (k === 'measureText') return () => ({ width: 40 });
  if (typeof t[k] === 'undefined') return noop;
  return t[k];
}, set(t, k, v) { t[k] = v; return true; } });
const canvas = { width: 750, height: 1334, style: {}, getContext: () => ctxMock,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 750, height: 1334 }), addEventListener: noop };
const store = {};
const sandbox = { console, Math, Date, JSON, setTimeout,
  window: { innerWidth: 750, innerHeight: 1334, addEventListener: noop, requestAnimationFrame: noop },
  document: { getElementById: () => canvas },
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
  navigator: {}, requestAnimationFrame: noop };
vm.createContext(sandbox);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const srcs = [];
html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, s) => { srcs.push(s); return m; });
srcs.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f }));
vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox, { filename: 'inline' });
const GL = sandbox.window.GL;
const assert = (c, m) => { if (!c) throw new Error('断言失败: ' + m); };

// 1. 波次调度：统一时间轴，波次重叠
{
  const lv = GL.Config.LEVELS['1-1'];
  const wm = new GL.WaveManager({ enemies: [], spawnEnemy: function () { this.enemies.push({}); }, onWaveStart: noop, onAllWavesCleared: noop }, lv.waves);
  wm.start();
  // 10 波应在 10 秒内全部开始生成（首波 delay 0，之后每波 4.5s，但事件重叠）
  for (let i = 0; i < 400; i++) wm.update(0.05); // 20 秒
  assert(wm.currentWave() >= 5, '20 秒内应推进到第 5 波以上，实际 ' + wm.currentWave);
  assert(wm.events.length >= 100, '第 1 关应有足量敌人事件');
}

// 2. 关卡时长与敌人量递增
{
  const count = n => GL.Config.LEVELS[n].waves.reduce((a, w) => a + w.groups.reduce((b, g) => b + g.count, 0), 0);
  assert(count('1-1') > 100, '第 1 关敌人应超过 100');
  assert(count('1-12') > count('1-1') * 3, '后期关卡敌人应显著更多');
  for (let i = 1; i <= 12; i++) {
    const lv = GL.Config.LEVELS['1-' + i];
    assert(lv.waves.length >= 10, '1-' + i + ' 波次数应 ≥10');
    assert(lv.waves[1].gap === undefined && lv.waves[1].delay === 4.5, '波次间隔应为 4.5 秒');
  }
}

// 3. 植物逐关解锁
{
  GL.SaveManager.reset();
  const init = GL.SaveManager.data.unlockedPlants.slice();
  assert(init.length === 2 && init.indexOf('beanflower') >= 0 && init.indexOf('hardnut') >= 0, '初始应只有 2 种植物');
  assert(!GL.SaveManager.isPlantUnlocked('frostmush'), '冰镇冬瓜初始应锁定');
  const g1 = GL.SaveManager.unlockPlantsForLevel(1);
  assert(g1.length === 0, '第 1 关通关无新解锁（开局已有）');
  const g2 = GL.SaveManager.unlockPlantsForLevel(2);
  assert(g2.length === 1 && GL.SaveManager.isPlantUnlocked('frostmush'), '通关 1-2 应解锁冰镇冬瓜');
  // v0.8：对空植物必须在飞行敌人出现前到手，因此排在 1-3
  const g3 = GL.SaveManager.unlockPlantsForLevel(3);
  assert(g3.length === 1 && GL.SaveManager.isPlantUnlocked('dandelion'), '通关 1-3 应解锁对空植物（大葱伞兵）');
  const g4 = GL.SaveManager.unlockPlantsForLevel(4);
  assert(g4.length === 1 && GL.SaveManager.isPlantUnlocked('flamecherry'), '通关 1-4 应解锁范围植物（番茄炸弹）');
  const g5 = GL.SaveManager.unlockPlantsForLevel(5);
  assert(g5.length === 1 && GL.SaveManager.isPlantUnlocked('chomper'), '通关 1-5 应解锁近战植物（大嘴西瓜）');
  const g6 = GL.SaveManager.unlockPlantsForLevel(6);
  assert(g6.length === 1 && GL.SaveManager.isPlantUnlocked('vine'), '通关 1-6 应解锁连锁植物（辣椒藤）');
  assert(GL.SaveManager.data.unlockedPlants.length === GL.Config.plantList.length, '通关 1-6 后应解锁全部 7 种植物');
  // 建造菜单拦截未解锁植物（用新存档，只有开局 2 种）
  GL.SaveManager.reset();
  const s = new GL.BattleScene('1-1', false);
  const slot = s.path.slots.find(x => x.type === 'tower');
  s.buildPlant(slot, 'vine');
  assert(!slot.plant, '未解锁的辣椒藤不应能种植');
  s.buildPlant(slot, 'beanflower');
  assert(slot.plant, '已解锁的花生射手应能种植');
}

// 4. 多套地图轮换
{
  assert(GL.MAPS.length === 4, '应有 4 套地图');
  const wp = GL.MAPS.map(m => m.waypoints.map(p => p.x + ',' + p.y).join('|'));
  assert(new Set(wp).size === 4, '4 套地图路径应各不相同');
  const p1 = new GL.PathController(0);
  const p2 = new GL.PathController(1);
  assert(p1.mapName !== p2.mapName && p1.map.grass !== p2.map.grass, '不同地图应有不同名称和色调');
  // 关卡轮换：1-1→地图0, 1-2→地图1, 1-5→地图0
  const b1 = new GL.BattleScene('1-1', false);
  const b2 = new GL.BattleScene('1-2', false);
  const b5 = new GL.BattleScene('1-5', false);
  assert(b1.path.mapName === GL.MAPS[0].name, '1-1 应使用地图 0');
  assert(b2.path.mapName === GL.MAPS[1].name, '1-2 应使用地图 1');
  assert(b5.path.mapName === GL.MAPS[0].name, '1-5 应轮换回地图 0');
}

GL.SaveManager.reset();
console.log('关卡系统测试通过：波次重叠、时长密度、逐关解锁、4 套地图轮换均正常');
