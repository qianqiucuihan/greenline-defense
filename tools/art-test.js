// 美术测试：35 个形态全部可渲染，且等级间确有绘制差异
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const noop = () => {};
let calls = 0;
const ctxMock = new Proxy({}, { get(t, k) {
  if (k === 'measureText') return () => ({ width: 40 });
  if (typeof t[k] === 'undefined') return function () { calls++; };
  return t[k];
}, set(t, k, v) { t[k] = v; return true; } });
const canvas = { width: 750, height: 1334, style: {}, getContext: () => ctxMock,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 750, height: 1334 }),
  addEventListener: noop };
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

const counts = [];
GL.Config.plantList.forEach(pid => {
  const slot = { x: 100, y: 100, type: 'tower', plant: null };
  const plant = new GL.Plant(slot, pid);
  const before = calls;
  GL.ArtRenderer.drawPlant(ctxMock, plant);
  const lv1 = calls - before;
  const levelCounts = [lv1];
  for (let lv = 2; lv <= 5; lv++) {
    plant.evolve();
    const b = calls;
    GL.ArtRenderer.drawPlant(ctxMock, plant);
    levelCounts.push(calls - b);
  }
  assert(plant.level === 5 && plant.name.indexOf('究极') < 0 || plant.level === 5,
    pid + ' 应可进化到 Lv5');
  assert(levelCounts.every(c => c > 0), pid + ' 每级都应有绘制调用');
  assert(levelCounts[4] > levelCounts[0], pid + ' 究极形态绘制应比 Lv1 更复杂');
  counts.push(pid + ': ' + levelCounts.join('/'));
});

assert(counts.length === 35 / 5, '应覆盖 7 种植物共 35 个形态');
console.log('美术测试通过：35 个形态全部可渲染，究极形态复杂度高于初始形态');
console.log('各级绘制调用数 → ' + counts.join(' | '));
