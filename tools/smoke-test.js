// Node 环境冒烟测试：用最小 Canvas mock 跑通菜单→关卡→战斗→进化→无限模式
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const noop = () => {};
let drawCalls = 0;
const ctxMock = new Proxy({}, {
  get(t, k) {
    if (k === 'measureText') return () => ({ width: 40 });
    if (k === 'canvas') return canvas;
    if (typeof t[k] === 'undefined') return function () { drawCalls++; };
    return t[k];
  },
  set(t, k, v) { t[k] = v; return true; }
});
const canvas = {
  width: 750, height: 1334,
  style: {},
  getContext: () => ctxMock,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 750, height: 1334 }),
  addEventListener: noop
};
const store = {};
const sandbox = {
  console,
  Math, Date, JSON,
  setTimeout,
  window: {
    innerWidth: 750, innerHeight: 1334,
    addEventListener: noop,
    requestAnimationFrame: noop
  },
  document: { getElementById: () => canvas },
  localStorage: {
    getItem: (k) => store[k] || null,
    setItem: (k, v) => { store[k] = v; }
  },
  navigator: {},
  requestAnimationFrame: noop
};
sandbox.window.GL = undefined;
vm.createContext(sandbox);

const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); };

// 直接按 index.html 的真实加载顺序执行，包含其中的 inline 启动脚本
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [];
html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, src) => { files.push(src); return m; });
assert(files.length > 0, 'index.html 应包含脚本引用');
files.forEach(f => {
  const code = fs.readFileSync(path.join(root, f), 'utf8');
  vm.runInContext(code, sandbox, { filename: f });
});
const inline = html.match(/<script>([\s\S]*?)<\/script>/);
assert(inline && /window\.GL\.Main\.start\(\)/.test(inline[1]), 'index.html 必须调用 window.GL.Main.start()');
vm.runInContext(inline[1], sandbox, { filename: 'index.html:inline' });

const GL = sandbox.window.GL;
const D = GL.Main.debug;
function clickBtn(list, id) {
  const b = list.find(x => x.id === id);
  assert(b, '按钮应存在: ' + id);
  D.click(b.x + b.w / 2, b.y + b.h / 2);
}

// 验证首帧确实被绘制（防止只有绿色底色没有内容）
D.tick(0.016);
assert(drawCalls > 0, '首帧应有 Canvas 绘制调用');
console.log('渲染检查：首帧绘制调用 ' + drawCalls + ' 次，状态 ' + D.state());

// 1. 主菜单 → 关卡选择
assert(D.state() === 'menu', '初始状态应为主菜单');
clickBtn(GL.UI.menuButtons(), 'start');
assert(D.state() === 'levels', '点击开始闯关应进入关卡选择');

// 2. 进入第 1 关
D.click(150, 300);
assert(D.state() === 'battle', '点击关卡应进入战斗');
let b = D.battle();
assert(b && b.energy === 400, '第一关初始绿能应为 400');

// 3. 种下花生射手（塔位 t0 = 280,205）
D.click(280, 205);
assert(b.buildMenu, '点击空塔位应打开建造菜单');
D.click(100 + 20, 430 + 20);
assert(b.buildMenu === null && b.plants.length === 1, '应成功建造一株植物');
assert(Math.abs(b.energy - 300) < 0.01, '建造后绿能应扣除 100');

// 4. 模拟 40 秒战斗，验证击杀掉落绿能与波次推进
const energyBefore = b.energy;
for (let i = 0; i < 800; i++) D.tick(0.05);
assert(b.kills > 0, '模拟战斗应产生击杀');
assert(b.energy > energyBefore, '击杀应带来绿能收入');
console.log('战斗 40s：初始绿能 ' + energyBefore + ' → ' + Math.floor(b.energy) + '，击杀 ' + b.kills + '，准备期 ' + b.level.prepTime + 's');

// 5. 升级植物
D.click(280, 205);
assert(b.evolveMenu, '点击已种植物应打开进化菜单');
GL.SaveManager.data.stars['1-1'] = 3;
D.click(125 + 20, 745 + 20);
assert(b.plants[0].level === 2, '植物应升级到 Lv2');
assert(b.plants[0].name === GL.Config.EVOLUTION.names.beanflower[1], 'Lv2 名称应来自配置表');

// 6. 直接验证究极形态名称
const p = b.plants[0];
p.level = 4; p.applyStats(); p.evolve();
assert(p.name === GL.Config.EVOLUTION.names.beanflower[4], 'Lv5 名称应来自配置表');

// 7. 无限模式解锁与运行
GL.SaveManager.data.stars['1-12'] = 3;
assert(GL.SaveManager.isInfiniteUnlocked(), '通关 1-12 应解锁无限模式');
D.click(50, 50);   // 战斗内点击返回 → 关卡选择
assert(D.state() === 'levels', '战斗返回应进入关卡选择');
D.click(75, 60);   // 关卡选择点击返回 → 主菜单
assert(D.state() === 'menu', '关卡返回应进入主菜单');
clickBtn(GL.UI.menuButtons(), 'infinite'); // 点击无限僵尸模式
assert(D.state() === 'battle' && D.battle().isInfinite, '应进入无限模式');

// 8. 自动通关检查：合理布阵下第 1 关应能通关
const s = new GL.BattleScene('1-1', false);
s.start();
// 第 1 关只解锁 beanflower / hardnut；模拟玩家持续补种与升级
s.buildPlant(s.path.slots[0], 'beanflower');
for (let i = 0; i < 5000 && !s.result; i++) {
  s.update(0.05);
  if (i % 40 === 0) {
    // 有钱就补种花生射手（最多 8 株），再升级
    if (s.energy >= 100 && s.plants.length < 8) {
      const empty = s.path.slots.find(x => x.type === 'tower' && (!x.plant || x.plant.dead));
      if (empty) s.buildPlant(empty, 'beanflower');
    }
    const target = s.plants.find(p => p.level < 3);
    if (target && s.energy > 300) s.evolvePlant(target);
  }
}
assert(s.result && s.result.win, '第 1 关合理布阵应可通关');
console.log('平衡检查：第 1 关 ' + (s.result.win ? '通关' : '失败') + '，星级 ' + s.result.stars + '，击杀 ' + s.result.kills + '，剩余核心 ' + s.coreHp);

// 9. 双 Boss 配置检查：每关都有小 Boss（放大版）与大 Boss（铁桶王）
for (let n = 1; n <= 12; n++) {
  const lv = GL.Config.LEVELS['1-' + n];
  const mini = lv.waves.some(w => w.groups.some(g => g.mods && g.mods.miniBoss));
  const big = lv.waves.some(w => w.groups.some(g => g.enemy === 'bucketking'));
  assert(mini, '1-' + n + ' 应包含小 Boss');
  assert(big, '1-' + n + ' 应包含大 Boss 铁桶王');
  assert(lv.waves.length >= 7, '1-' + n + ' 波次数应不少于 7');
}
const kcfg = GL.Config.ENEMIES.bucketking;
assert(kcfg.slowResist === 0.5 && kcfg.summonEvery === 7, '铁桶王应具备减速抗性与召唤能力');

// 10. 铁桶王召唤验证
const bs = new GL.BattleScene('1-12', false);
bs.start();
bs.spawnEnemy('bucketking', {});
const king = bs.enemies[0];
assert(king.coreDamage === 8, '铁桶王漏怪应扣 8 点核心生命');
king.applySlow(0.6, 3);
assert(Math.abs(king.slowRate - 0.3) < 0.001, '铁桶王减速抗性应使 60% 减速降为 30%');
king.summonTimer = 0.01;
king.update(0.05, bs);
assert(bs.enemies.length >= 3, '铁桶王应召唤出小弟');

// 11. 结算按钮引导验证
const fakeBattle = {
  result: { win: true, infinite: false, levelId: '1-3', stars: 3, kills: 10, leaked: 0 },
  levelId: '1-3', isInfinite: false
};
const btns = GL.UI.resultButtons(fakeBattle);
const primary = btns.find(x => x.role === 'primary');
assert(primary && primary.id === 'nextLevel' && primary.h > 100, '通关非末关应以大号「下一关」为主按钮');
assert(btns.some(x => x.id === 'infinite'), '解锁无限模式后结算页应显示引导按钮');
fakeBattle.result.levelId = '1-12';
const lastBtns = GL.UI.resultButtons(fakeBattle);
assert(lastBtns.find(x => x.role === 'primary').id === 'infinite', '通关第12关应以无限模式为主按钮');

GL.SaveManager.save();
console.log('冒烟测试通过：菜单/关卡/建造/战斗/击杀/进化/究极/无限模式/双Boss/结算引导均正常');
console.log('统计：击杀 ' + b.kills + '，绿能 ' + Math.floor(b.energy) + '，波次 ' + b.waves.currentWave());
console.log('诊断：战斗时长 ' + b.time.toFixed(1) + 's，核心 ' + b.coreHp + '/' + b.maxCoreHp + '，状态 ' + D.state() + '，敌人 ' + b.enemies.length + '，植物 ' + b.plants.length);
