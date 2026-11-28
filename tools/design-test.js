// 关卡设计合理性测试：把"玩家拿得到的植物能否应对这关的敌人"变成硬断言
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const noop = () => {};
const ctxMock = new Proxy({}, {
  get(t, k) {
    if (k === 'measureText') return () => ({ width: 40 });
    if (k === 'canvas') return canvas;
    if (typeof t[k] === 'undefined') return noop;
    return t[k];
  },
  set(t, k, v) { t[k] = v; return true; }
});
const canvas = {
  width: 750, height: 1334, style: {},
  getContext: () => ctxMock,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 750, height: 1334 }),
  addEventListener: noop
};
const store = {};
const sandbox = {
  console, Math, Date, JSON, setTimeout,
  window: { innerWidth: 375, innerHeight: 667, addEventListener: noop, requestAnimationFrame: noop },
  document: { getElementById: () => canvas },
  localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } },
  navigator: {}, requestAnimationFrame: noop
};
vm.createContext(sandbox);

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [];
html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, s) => { files.push(s); return m; });
files.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f }));
const inline = html.match(/<script>([\s\S]*?)<\/script>/);
vm.runInContext(inline[1], sandbox, { filename: 'inline' });

const GL = sandbox.window.GL;
const assert = (c, m) => { if (!c) throw new Error('断言失败: ' + m); };
GL.SaveManager.load();

// ---------- 1. 静态校验：12 关全部合规 ----------
const report = GL.LevelDesign.validateAll();
console.log('关卡曲线（关卡 / 波次 / 敌人 / 总血量 / 估算时长 / 地图）');
report.curve.forEach(c => {
  console.log('  ' + [c.level, c.waves + '波', c.enemies + '敌', c.hp + 'HP', c.duration + 's', c.map].join('  '));
});
const errors = report.issues.filter(i => i.severity === 'error');
if (errors.length) {
  errors.forEach(e => console.log('  [ERROR] ' + e.level + ' ' + e.code + ' ' + e.msg));
}
assert(errors.length === 0, '12 关静态校验不应有 error，实际 ' + errors.length + ' 条');
console.log('静态校验通过：' + report.issues.length + ' 条提示，0 条错误');

// ---------- 2. 对空能力与飞行敌人必须匹配 ----------
for (let n = 1; n <= 12; n++) {
  const lv = GL.Config.LEVELS['1-' + n];
  const hasFlying = lv.waves.some(w => w.groups.some(g => GL.Config.ENEMIES[g.enemy].flying));
  const canAir = GL.LevelDesign.hasAntiAir(n);
  if (hasFlying) {
    assert(canAir, '1-' + n + ' 有飞行敌人，但进入本关时还没有对空植物');
  }
  // 第一关到第四关不应出现飞行敌人（此时尚未解锁对空）
  if (n <= 4) assert(!hasFlying, '1-' + n + ' 不应出现飞行敌人（对空植物未解锁）');
}
console.log('对空匹配通过：飞行敌人从 ' +
  (() => { for (let n = 1; n <= 12; n++) { const lv = GL.Config.LEVELS['1-' + n]; if (lv.waves.some(w => w.groups.some(g => GL.Config.ENEMIES[g.enemy].flying))) return '1-' + n; } return '无'; })() +
  ' 开始，对空植物在 1-3 通关后到手');

// ---------- 3. 隐身敌人同样要有破隐手段 ----------
for (let n = 1; n <= 12; n++) {
  const lv = GL.Config.LEVELS['1-' + n];
  const hasStealth = lv.waves.some(w => w.groups.some(g => GL.Config.ENEMIES[g.enemy].stealth));
  if (hasStealth) assert(GL.LevelDesign.hasAntiStealth(n), '1-' + n + ' 有隐身敌人但无破隐手段');
}
console.log('破隐匹配通过');

// ---------- 4. 运行时兜底：新玩家遇到飞行敌人自动降级 ----------
const s = new GL.BattleScene('1-5', false);
s.start();
assert(!GL.SaveManager.isPlantUnlocked('dandelion'), '默认存档还未解锁对空植物');
s.spawnEnemy('bat', {});
assert(s.enemies[0].type === 'zombie', '无对空植物时，飞行敌人应降级为普通僵尸');
assert(s.toasts.some(t => t.msg.indexOf('对空') >= 0), '降级时应给出提示');

// 解锁后不再降级
GL.SaveManager.data.unlockedPlants.push('dandelion');
s.enemies.length = 0;
s.spawnEnemy('bat', {});
assert(s.enemies[0].type === 'bat', '解锁对空植物后，飞行敌人应保持原样');
console.log('运行时兜底通过');

// ---------- 5. 每日挑战同样受兜底保护 ----------
GL.SaveManager.reset();
const d = new GL.BattleScene('daily-' + GL.DailyChallenge.todayKey(), false);
d.start();
const batSpawn = d.waves.events.find(e => e.type === 'bat');
assert(batSpawn, '每日挑战应包含飞行敌人');
d.spawnEnemy('bat', {});
assert(d.enemies[0].type === 'zombie', '每日挑战里新玩家遇到的飞行敌人也应降级');
console.log('每日挑战兜底通过');

// ---------- 6. 地图检查：4 套地图的塔位都在可玩区域内 ----------
assert(GL.MAPS.length === 4, '应有 4 套地图');
GL.MAPS.forEach((m, i) => {
  const all = m.towers.concat(m.blocks);
  assert(m.towers.length >= 8, '地图「' + m.name + '」塔位不足 8 个');
  assert(m.blocks.length >= 2, '地图「' + m.name + '」阻挡位不足 2 个');
  all.forEach(sl => {
    assert(sl.x > 30 && sl.x < 720, '地图「' + m.name + '」有超出边界的塔位 x=' + sl.x);
    assert(sl.y > GL.DESIGN.fieldTop + 20 && sl.y < GL.DESIGN.fieldBottom - 20, '地图「' + m.name + '」有超出战场的塔位 y=' + sl.y);
  });
  // 路径首尾必须落在战场内
  const wps = m.waypoints;
  assert(wps[0].y <= 130, '地图「' + m.name + '」入口应在顶部');
  assert(wps[wps.length - 1].y >= 1150, '地图「' + m.name + '」终点应接近核心');
});
const lens = GL.MAPS.map((m) => {
  let len = 0;
  for (let i = 0; i < m.waypoints.length - 1; i++) {
    len += GL.Utils.dist(m.waypoints[i].x, m.waypoints[i].y, m.waypoints[i + 1].x, m.waypoints[i + 1].y);
  }
  return Math.round(len);
});
console.log('地图检查通过：路径长度 ' + lens.join(' / ') + ' px');
assert(new Set(lens).size >= 3, '4 套地图的路径长度应有多样性');

// ---------- 7. 核心命名与照片（本机存储） ----------
GL.SaveManager.reset();
assert(GL.SaveManager.getCoreName() === '绿野核心', '默认核心名应为「绿野核心」');
assert(GL.SaveManager.setCoreName('  我的 小南瓜  ') === true, '应能设置核心名');
assert(GL.SaveManager.getCoreName() === '我的小南瓜', '核心名应去掉空白');
assert(GL.SaveManager.setCoreName('这个名字实在是太长了') === true, '超长名字应被截断而不是报错');
assert(GL.SaveManager.getCoreName().length === 6, '核心名应截断到 6 个字，实际 ' + GL.SaveManager.getCoreName());
assert(GL.SaveManager.setCoreName('   ') === false, '空名字应被拒绝');
GL.SaveManager.setCorePhoto('data:image/jpeg;base64,TEST');
assert(GL.SaveManager.getCorePhoto() === 'data:image/jpeg;base64,TEST', '照片应能从本机存储读回');
GL.SaveManager.reset();
assert(GL.SaveManager.getCorePhoto() === '', '重置存档应清除照片');

// 核心绘制不应报错（ctx mock 无 drawImage 也能走默认分支）
const map = new GL.PathController(0);
map.draw(ctxMock);
console.log('核心命名/照片存储通过');

// ---------- 8. 核心自定义界面的真实导航 ----------
{
  const D = GL.Main.debug;
  const clickBtn = (list, id, filter) => {
    const b = list.find(x => x.id === id && (!filter || filter(x)));
    assert(b, '按钮应存在: ' + id);
    D.click(b.x + b.w / 2, b.y + b.h / 2);
    return b;
  };
  assert(D.state() === 'menu', '当前应在主菜单，实际 ' + D.state());
  clickBtn(GL.UI.menuButtons(), 'settings');
  assert(D.state() === 'settings', '点击设置应进入设置页');
  clickBtn(GL.UI.settingsButtons(), 'core');
  assert(D.state() === 'core', '设置页应有「核心形象」入口');
  const target = GL.UI.coreButtons().find(b => b.id === 'preset' && b.name === '小南瓜');
  assert(target, '应有「小南瓜」预设名字');
  D.click(target.x + target.w / 2, target.y + target.h / 2);
  assert(GL.SaveManager.getCoreName() === '小南瓜', '点预设名字应更新核心名');
  clickBtn(GL.UI.coreButtons(), 'back');
  assert(D.state() === 'settings', '核心页返回应回到设置');
  clickBtn(GL.UI.settingsButtons(), 'back');
  assert(D.state() === 'menu', '设置返回应回到主菜单');
  console.log('核心自定义界面导航通过');
}

console.log('关卡设计测试全部通过');
