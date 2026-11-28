// 输入链路测试：模拟真实浏览器 DOM 事件，验证点击能驱动状态切换
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const noop = () => {};
const listeners = {};
const ctxMock = new Proxy({}, {
  get(t, k) {
    if (k === 'measureText') return () => ({ width: 40 });
    if (typeof t[k] === 'undefined') return noop;
    return t[k];
  },
  set(t, k, v) { t[k] = v; return true; }
});
const canvas = {
  width: 750, height: 1334, style: {},
  getContext: () => ctxMock,
  getBoundingClientRect: () => ({ left: 100, top: 50, width: 375, height: 667 }), // 模拟 CSS 缩放到一半
  addEventListener: (name, fn) => { (listeners[name] || (listeners[name] = [])).push(fn); }
};
const store = {};
let fakeNow = 1000;
class FakeDate extends Date { static now() { return fakeNow; } }
const sandbox = {
  console, Math, Date: FakeDate, JSON, setTimeout,
  window: { innerWidth: 375, innerHeight: 667, addEventListener: noop, requestAnimationFrame: noop },
  document: { getElementById: () => canvas },
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
  navigator: {}, requestAnimationFrame: noop
};
vm.createContext(sandbox);

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const srcs = [];
html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, s) => { srcs.push(s); return m; });
srcs.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f }));
const inline = html.match(/<script>([\s\S]*?)<\/script>/);
vm.runInContext(inline[1], sandbox, { filename: 'inline' });

const GL = sandbox.window.GL;
const D = GL.Main.debug;
const assert = (c, m) => { if (!c) throw new Error('断言失败: ' + m); };

assert(GL.Platform.type === 'browser', '有 #game 元素时必须识别为 browser');
assert(listeners.pointerdown && listeners.mousedown && listeners.touchstart, '必须同时绑定三种点击事件');

// canvas CSS 缩放为一半、偏移 (100,50)：设计坐标 (375,608) 对应页面坐标 (100+187, 50+304)
function fire(type, designX, designY) {
  fakeNow += 200; // 模拟真实点击间隔，避开同一次点击的多事件去重
  const clientX = 100 + designX * 0.5;
  const clientY = 50 + designY * 0.5;
  (listeners[type] || []).forEach(fn => fn({ clientX, clientY }));
}

D.tick(0.016);
assert(D.state() === 'menu', '初始应为主菜单');

// 用 mousedown 点击「开始闯关」按钮中心（动态取坐标，避免布局调整影响）
const startBtn = GL.UI.menuButtons().find(x => x.id === 'start');
fire('mousedown', startBtn.x + startBtn.w / 2, startBtn.y + startBtn.h / 2);
assert(D.state() === 'levels', 'mousedown 点击开始闯关应进入关卡选择');
assert(!!GL.UI.lastTap, '应记录点击反馈');

// 清空点击反馈，用 touchstart 点击第 1 关卡片 (152, 302)
GL.UI.lastTap = null;
const lv1 = GL.UI.levelButtons().find(x => x.id === 'level' && x.index === 1);
fire('touchstart', lv1.x + lv1.w / 2, lv1.y + lv1.h / 2);
assert(D.state() === 'battle', 'touchstart 点击关卡应进入战斗');

// 用 pointerdown 点击空塔位 (280,205) 打开建造菜单
D.tick(0.016);
fire('pointerdown', 280, 205);
assert(D.battle().buildMenu, 'pointerdown 点击塔位应打开建造菜单');

console.log('输入链路测试通过：平台识别、三种事件绑定、CSS 缩放坐标映射、状态切换、点击反馈均正常');
