// 广告频控测试：按文档 5.1 验证激励/插屏/每日上限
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
let fakeNow = 1000000;
const sandbox = { console, Math, Date, JSON, setTimeout,
  window: { innerWidth: 750, innerHeight: 1334, addEventListener: noop, requestAnimationFrame: noop },
  document: { getElementById: () => canvas },
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
  navigator: {}, requestAnimationFrame: noop };
sandbox.Date = class extends Date { static now() { return fakeNow; } };
vm.createContext(sandbox);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const srcs = [];
html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, s) => { srcs.push(s); return m; });
srcs.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f }));
vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox, { filename: 'inline' });
const GL = sandbox.window.GL;
const assert = (c, m) => { if (!c) throw new Error('断言失败: ' + m); };

GL.AdService.load();
const lim = GL.Config.ADS.limits;

// 1. 配置齐全
assert(GL.Config.ADS.unitIds.rewardedRevive && GL.Config.ADS.unitIds.banner, '广告位 ID 应已配置');
assert(lim.interstitialMinGapSec === 300 && lim.interstitialPerDay === 2, '插屏频控应符合文档');

// 2. 每日激励奖励上限
let shown = 0;
GL.Platform.showRewardedAd = function (slot, cb) { shown++; cb(true); };
GL.AdService.showRewarded('rewardedDaily', ok => assert(ok, '第 1 次每日激励应允许'));
GL.AdService.showRewarded('rewardedDaily', ok => assert(ok, '第 2 次每日激励应允许'));
GL.AdService.showRewarded('rewardedDaily', ok => assert(!ok, '第 3 次每日激励应被拒绝'));
assert(shown === 2, '实际只应展示 2 次激励视频');

// 3. 插屏间隔与每日上限
GL.Platform.showInterstitial = function () { sandbox.window.__inter = (sandbox.window.__inter || 0) + 1; };
assert(GL.AdService.maybeShowInterstitial(), '首次插屏应允许');
fakeNow += 60 * 1000;
assert(!GL.AdService.maybeShowInterstitial(), '5 分钟内的插屏应被拒绝');
fakeNow += 300 * 1000;
assert(GL.AdService.maybeShowInterstitial(), '5 分钟后插屏应允许');
assert(!GL.AdService.maybeShowInterstitial(), '单日第 3 次插屏应被拒绝');
assert(sandbox.window.__inter === 2, '插屏实际展示 2 次');

// 4. 关卡双倍奖励不可重复
assert(!GL.AdService.isDoubleUsed('1-1'), '初始未使用双倍');
GL.AdService.markDoubleUsed('1-1');
assert(GL.AdService.isDoubleUsed('1-1'), '双倍领取后应记录');

console.log('广告频控测试通过：激励每日上限、插屏间隔/每日上限、双倍不可重复均生效');
