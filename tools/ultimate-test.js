// 究极技能测试：7 种植物的究极专属能力全部生效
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
const sandbox = { console, Math, Date, JSON, setTimeout,
  window: { innerWidth: 750, innerHeight: 1334, addEventListener: noop, requestAnimationFrame: noop },
  document: { getElementById: () => canvas }, localStorage: { getItem: () => null, setItem: noop },
  navigator: {}, requestAnimationFrame: noop };
vm.createContext(sandbox);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const srcs = [];
html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, s) => { srcs.push(s); return m; });
srcs.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f }));
vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox, { filename: 'inline' });
const GL = sandbox.window.GL;
const assert = (c, m) => { if (!c) throw new Error('断言失败: ' + m); };

function makeUltimate(type) {
  const scene = new GL.BattleScene('1-1', false);
  scene.phase = 'battle';
  const slot = { x: 375, y: 600, type: 'tower', plant: null };
  const plant = new GL.Plant(slot, type);
  plant.level = 5; plant.applyStats();
  slot.plant = plant; scene.plants.push(plant);
  return { scene, plant };
}
function enemyAt(scene, x, y) {
  scene.spawnEnemy('zombie', {});
  const e = scene.enemies[scene.enemies.length - 1];
  e.x = x; e.y = y; e.dist = 100;
  return e;
}

// 1. 豆弹花：贯穿 3 个目标
{
  const { scene, plant } = makeUltimate('beanflower');
  const ov = GL.EvolutionSystem.attackOverride(plant);
  assert(ov.chain === 3, '究极豆弹花应贯穿 3 个目标');
  scene.spawnProjectile(plant, enemyAt(scene, 400, 600), plant.damage);
  assert(scene.projectiles[0].chain === 3, '投射物应带贯穿参数');
}

// 2. 硬壳果：死亡爆炸 + 冰冻
{
  const { scene, plant } = makeUltimate('hardnut');
  const e = enemyAt(scene, plant.x + 30, plant.y);
  plant.dead = true;
  GL.EvolutionSystem.applyUltimatePassive(plant, scene);
  assert(e.dead || e.hp < e.maxHp, '硬壳果死亡应炸伤周围敌人');
  assert(e.slowRate > 0, '硬壳果死亡应冰冻周围敌人');
}

// 3. 霜绒菇：强减速 + 周期冰晶伤害
{
  const { scene, plant } = makeUltimate('frostmush');
  const e = enemyAt(scene, plant.x + 40, plant.y);
  const hp0 = e.hp;
  GL.EvolutionSystem.tick(plant, 3, scene);
  assert(e.hp < hp0, '究极霜绒菇应造成周期冰晶伤害');
  assert(e.slowRate >= 0.65, '究极霜绒菇减速应达到 70%');
}

// 4. 焰樱桃：爆炸范围 +50% 并留下灼烧区
{
  const { scene, plant } = makeUltimate('flamecherry');
  const e = enemyAt(scene, plant.x + 100, plant.y);
  const hp0 = e.hp;
  const mul = GL.EvolutionSystem.onExplode(plant, scene);
  assert(mul === 1.5, '究极焰樱桃爆炸范围应 ×1.5');
  assert(scene.burnZones && scene.burnZones.length === 1, '应生成灼烧区');
  scene.update(0.6);
  assert(e.hp < hp0, '灼烧区应持续造成伤害');
}

// 5. 咬咬花：咀嚼减半 + 击杀返能
{
  const { plant } = makeUltimate('chomper');
  assert(GL.EvolutionSystem.chewTime(plant) === plant.cfg.interval * 0.5, '究极咬咬花咀嚼时间应减半');
  assert(GL.EvolutionSystem.killRefund(plant) === 30, '究极咬咬花击杀应返还 30 绿能');
}

// 6. 电藤蔓：弹射 +3
{
  const { plant } = makeUltimate('vine');
  const ov = GL.EvolutionSystem.attackOverride(plant);
  assert(ov.chain === plant.cfg.chain + 3, '究极电藤蔓弹射目标应 +3');
}

// 7. 飞羽蒲公英：可攻击隐身敌人
{
  const { scene, plant } = makeUltimate('dandelion');
  const e = enemyAt(scene, plant.x + 50, plant.y);
  e.stealth = true; e.stealthActive = true;
  const ov = GL.EvolutionSystem.attackOverride(plant);
  assert(ov.canHitStealth === true, '究极蒲公英应可锁定隐身敌人');
  plant.timer = 0;
  plant.update(0.016, scene);
  assert(scene.projectiles.length > 0, '究极蒲公英应对隐身敌人开火');
}

console.log('究极技能测试通过：7 种植物专属能力全部生效');
