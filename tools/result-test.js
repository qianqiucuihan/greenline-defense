// 结算引导交互测试：验证「下一关」「无限模式引导」按钮点击后的真实跳转
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const noop = () => {};
const listeners = {};
const ctxMock = new Proxy({}, { get(t, k) {
  if (k === 'measureText') return () => ({ width: 40 });
  if (typeof t[k] === 'undefined') return noop;
  return t[k];
}, set(t, k, v) { t[k] = v; return true; } });
const canvas = {
  width: 750, height: 1334, style: {},
  getContext: () => ctxMock,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 750, height: 1334 }),
  addEventListener: (n, f) => { (listeners[n] || (listeners[n] = [])).push(f); }
};
const store = {};
let fakeNow = 1000;
class FakeDate extends Date { static now() { return fakeNow; } }
const sandbox = {
  console, Math, Date: FakeDate, JSON, setTimeout,
  window: { innerWidth: 750, innerHeight: 1334, addEventListener: noop, requestAnimationFrame: noop },
  document: { getElementById: () => canvas },
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
  navigator: {}, requestAnimationFrame: noop
};
vm.createContext(sandbox);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const srcs = [];
html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, s) => { srcs.push(s); return m; });
srcs.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f }));
vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox, { filename: 'inline' });

const GL = sandbox.window.GL;
const D = GL.Main.debug;
const assert = (c, m) => { if (!c) throw new Error('断言失败: ' + m); };
function fire(x, y) {
  fakeNow += 200;
  (listeners.mousedown || []).forEach(fn => fn({ clientX: x, clientY: y }));
}

// 通关 1-3：结算页应出现「下一关」，点击后进入 1-4
GL.SaveManager.data.stars['1-1'] = 3;
GL.SaveManager.data.stars['1-2'] = 3;
const b = new GL.BattleScene('1-3', false);
b.start();
b.result = { win: true, stars: 3, kills: 5, leaked: 0, levelId: '1-3', infinite: false };
// 借助 debug 注入 battle 与 state：通过正常流程进入战斗再替换 result
const startBtn = GL.UI.menuButtons().find(x => x.id === 'start');
D.click(startBtn.x + startBtn.w / 2, startBtn.y + startBtn.h / 2); // menu -> levels
D.click(150, 300); // levels -> battle 1-1
const realBattle = D.battle();
realBattle.levelId = '1-3';
realBattle.result = b.result;
GL.Main.debug.tick(0.016); // loop 内 settle -> state=RESULT
assert(D.state() === 'result', '有 result 时应进入结算状态');
const btns = GL.UI.resultButtons(D.battle());
const next = btns.find(x => x.id === 'nextLevel');
assert(next, '结算页应出现下一关按钮');
fire(next.x + next.w / 2, next.y + next.h / 2);
assert(D.state() === 'battle' && D.battle().levelId === '1-4', '点击下一关应进入 1-4');

// 通关 1-12：主按钮为无限模式，点击后进入无限战斗
const rb = D.battle();
rb.levelId = '1-12';
rb.result = { win: true, stars: 3, kills: 5, leaked: 0, levelId: '1-12', infinite: false };
GL.SaveManager.data.stars['1-12'] = 3;
GL.Main.debug.tick(0.016);
const btns2 = GL.UI.resultButtons(rb);
const inf = btns2.find(x => x.role === 'primary' && x.id === 'infinite');
assert(inf, '通关末关主按钮应为无限模式');
fire(inf.x + inf.w / 2, inf.y + inf.h / 2);
assert(D.state() === 'battle' && D.battle().isInfinite, '点击无限模式主按钮应进入无限战斗');

console.log('结算引导交互测试通过：下一关跳转、末关无限模式引导均正常');
