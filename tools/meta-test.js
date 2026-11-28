// 元系统测试：三技能、英雄、图鉴、成就、每日挑战、设置、音效
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const noop = () => {};
const drawCounts = { n: 0 };
const ctxMock = new Proxy({}, { get(t, k) {
  if (k === 'measureText') return () => ({ width: 40 });
  if (typeof t[k] === 'undefined') return function () { drawCounts.n++; };
  return t[k];
}, set(t, k, v) { t[k] = v; return true; } });
const listeners = {};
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
function fire(x, y) { fakeNow += 200; (listeners.mousedown || []).forEach(fn => fn({ clientX: x, clientY: y })); }
function clickBtn(list, id) { const b = list.find(x => x.id === id); assert(b, '按钮存在:' + id); fire(b.x + b.w / 2, b.y + b.h / 2); }

D.tick(0.016);
assert(GL.Audio && GL.Achievements && GL.DailyChallenge && GL.Hero, '新模块应全部加载');

// 1. 菜单进入图鉴/成就/每日/设置并返回
['codex', 'achievements', 'daily', 'settings'].forEach(id => {
  clickBtn(GL.UI.menuButtons(), 'start');
  assert(D.state() === 'levels', id + ' 前置应进入关卡');
  clickBtn(GL.UI.levelButtons(), 'back');
  clickBtn(GL.UI.menuButtons(), id);
  assert(D.state() === id, '点击 ' + id + ' 应进入对应场景');
  const backList = id === 'codex' ? GL.UI.codexButtons()
    : id === 'achievements' ? GL.UI.achievementButtons()
    : id === 'daily' ? GL.UI.dailyButtons() : GL.UI.settingsButtons();
  clickBtn(backList, 'back');
  assert(D.state() === 'menu', id + ' 返回应回到菜单');
});

// 2. 成就：首胜、三星、究极
GL.SaveManager.reset();
GL.Achievements.check('level_end', { win: true, stars: 3 });
assert(GL.Achievements.isUnlocked('first_win'), '首胜应解锁成就');
assert(GL.Achievements.isUnlocked('three_star'), '三星应解锁成就');
assert(GL.Achievements.progress().got >= 2, '成就进度应更新');

// 3. 每日挑战：确定性关卡 + 完成记录
const l1 = GL.DailyChallenge.makeLevel();
const l2 = GL.DailyChallenge.makeLevel();
assert(l1.id === l2.id && l1.waves.length === 8, '每日关卡应确定且有 8 波');
assert(l1.waves[l1.waves.length - 1].groups.some(g => g.enemy === 'bucketking'), '每日挑战末波应有大 Boss');
clickBtn(GL.UI.menuButtons(), 'daily');
clickBtn(GL.UI.dailyButtons(), 'dailyStart');
assert(D.state() === 'battle' && D.battle().isDaily, '应进入每日挑战战斗');
GL.DailyChallenge.claim();
assert(GL.DailyChallenge.isDoneToday(), '领取后今日应标记完成');

// 4. 设置切换
clickBtn(GL.UI.battleButtons(), 'back'); // 每日战斗 → 关卡选择
assert(D.state() === 'levels', '每日战斗返回应到关卡选择');
clickBtn(GL.UI.levelButtons(), 'back'); // 关卡选择 → 主菜单
assert(D.state() === 'menu', '应回到主菜单');
clickBtn(GL.UI.menuButtons(), 'settings');
const sfxBefore = GL.SaveManager.data.settings.sfx;
clickBtn(GL.UI.settingsButtons(), 'sfx');
assert(GL.SaveManager.data.settings.sfx !== sfxBefore, '音效开关应可切换');
clickBtn(GL.UI.settingsButtons(), 'heroMode');
assert(GL.SaveManager.data.settings.heroMode === 'manual', '队长模式应可切换');

// 5. 三技能：解锁门槛与效果
GL.SaveManager.data.stars = { '1-1': 3, '1-2': 3 }; // 6 星
GL.SaveManager.save();
const s = new GL.BattleScene('1-1', false);
assert(s.skills.meteor.unlocked, '流星雨应默认解锁');
assert(s.skills.reinforce.unlocked, '6 星应解锁援军召唤');
assert(!s.skills.tide.unlocked, '12 星以下不应解锁绿能潮汐');
assert(s.armedSkill === null, '初始不应有瞄准技能');
s.activateSkill('meteor');
assert(s.armedSkill === 'meteor', '流星雨应进入瞄准态');
s.useSkill('meteor', 300, 500);
assert(s.skills.meteor.uses === 1 && s.skills.meteor.cd > 0, '流星雨应消耗次数并进入冷却');
const energyBefore = s.energy;
s.activateSkill('tide'); // 未解锁，不应生效
assert(s.energy === energyBefore, '未解锁技能不应生效');
GL.SaveManager.data.stars = { '1-1': 3, '1-2': 3, '1-3': 3, '1-4': 3 }; // 12 星
s.skills.tide.unlocked = true;
s.activateSkill('tide');
assert(s.energy > energyBefore, '绿能潮汐应增加绿能');
const blocksBefore = s.path.slots.filter(x => x.type === 'block' && x.plant && !x.plant.dead).length;
s.activateSkill('reinforce');
assert(s.path.slots.filter(x => x.type === 'block' && x.plant && !x.plant.dead).length === blocksBefore + 1, '援军召唤应放置临时土豆卫士');

// 6. 英雄自动攻击
const hs = new GL.BattleScene('1-1', false);
hs.phase = 'battle';
hs.spawnEnemy('zombie', {});
hs.enemies[0].x = hs.hero.x + 60; // 放在英雄射程内
hs.enemies[0].y = hs.hero.y;
hs.enemies[0].dist = 1000;
const hpBefore = hs.enemies[0].hp;
hs.hero.timer = 0;
hs.hero.update(0.1);
assert(hs.enemies[0].hp < hpBefore, '英雄应自动攻击附近敌人');

GL.SaveManager.save();
console.log('元系统测试通过：图鉴/成就/每日挑战/设置/三技能/英雄/音效均正常');
