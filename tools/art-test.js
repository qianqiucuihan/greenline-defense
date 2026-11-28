// 美术资源测试：
// 1) 35 张植物 × 5 形态 + 7 张敌人的精灵图路径与文件真实存在
// 2) 精灵图未加载时走占位绘制，不会白屏
// 3) 精灵图就绪后确实用 drawImage 绘制，且尺寸随等级放大
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const noop = () => {};
let calls = 0;
let drawImageCalls = 0;
let lastImage = null;
const ctxMock = new Proxy({}, {
  get(t, k) {
    if (k === 'measureText') return () => ({ width: 40 });
    if (k === 'drawImage') return function () { drawImageCalls++; lastImage = arguments; };
    if (typeof t[k] === 'undefined') return function () { calls++; };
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
const sandbox = {
  console, Math, Date, JSON, setTimeout,
  window: { innerWidth: 750, innerHeight: 1334, addEventListener: noop, requestAnimationFrame: noop },
  document: { getElementById: () => canvas },
  localStorage: { getItem: () => null, setItem: noop },
  navigator: {}, requestAnimationFrame: noop
};
vm.createContext(sandbox);

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [];
html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, s) => { files.push(s); return m; });
files.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f }));
vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox, { filename: 'inline' });

const GL = sandbox.window.GL;
const assert = (c, m) => { if (!c) throw new Error('断言失败: ' + m); };
GL.SaveManager.load();

// ---------- 1. 素材文件齐全 ----------
const missing = [];
GL.Config.plantList.forEach(pid => {
  for (let lv = 1; lv <= 5; lv++) {
    const p = path.join(root, 'assets/plants', pid + '_lv' + lv + '.png');
    if (!fs.existsSync(p)) missing.push('assets/plants/' + pid + '_lv' + lv + '.png');
    else if (fs.statSync(p).size < 800) missing.push('assets/plants/' + pid + '_lv' + lv + '.png 过小');
  }
});
['zombie', 'cone', 'bucket', 'runner', 'bat', 'stealth', 'bucketking'].forEach(eid => {
  const p = path.join(root, 'assets/enemies', eid + '.png');
  if (!fs.existsSync(p)) missing.push('assets/enemies/' + eid + '.png');
});
assert(missing.length === 0, '素材缺失: ' + missing.join(', '));
console.log('素材检查：植物 35 张 + 敌人 7 张，文件齐全');

GL.Config.plantList.forEach(pid => {
  for (let lv = 1; lv <= 5; lv++) {
    const url = GL.SpriteCache.plantPath(pid, lv);
    assert(fs.existsSync(path.join(root, url)), 'SpriteCache 路径与文件不符: ' + url);
  }
});
console.log('SpriteCache 路径校验通过');

// ---------- 2. 未加载时走占位 ----------
GL.SpriteCache.reset();
const slot = { x: 280, y: 205, type: 'tower', plant: null };
const plant = new GL.Plant(slot, 'beanflower');
let before = calls;
GL.ArtRenderer.drawPlant(ctxMock, plant);
assert(calls - before > 5, '没有精灵图时应绘制占位图形');
assert(drawImageCalls === 0, '没有精灵图时不应调用 drawImage');
console.log('占位回退正常（绘制调用 ' + (calls - before) + ' 次）');

// ---------- 3. 精灵图就绪后按等级放大绘制 ----------
const fakeImg = { width: 100, height: 124 };
const heights = [];
for (let lv = 1; lv <= 5; lv++) {
  plant.level = lv;
  plant.applyStats();
  GL.SpriteCache.inject('p_beanflower_' + lv, fakeImg);
  drawImageCalls = 0;
  GL.ArtRenderer.drawPlant(ctxMock, plant);
  assert(drawImageCalls >= 1, 'lv' + lv + ' 应使用 drawImage 绘制精灵图');
  heights.push(Math.round(lastImage[4])); // drawImage(img, x, y, w, h) 的 h
}
for (let i = 1; i < heights.length; i++) {
  assert(heights[i] > heights[i - 1], '等级越高绘制尺寸应越大：' + heights.join('/'));
}
console.log('精灵图绘制通过：各等级绘制高度 ' + heights.join('/'));

// ---------- 4. 敌人精灵图绘制 ----------
GL.SpriteCache.inject('e_zombie', { width: 54, height: 92 });
const enemy = new GL.Enemy('zombie', {});
drawImageCalls = 0;
enemy.draw(ctxMock);
assert(drawImageCalls >= 1, '敌人应使用精灵图绘制');
console.log('敌人精灵图绘制通过');

console.log('美术测试通过：素材齐全、占位回退、精灵图按等级放大');
