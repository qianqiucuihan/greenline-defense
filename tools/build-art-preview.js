// 生成"美术预览"页：把 35 张植物精灵图与 7 张敌人精灵图内联成自包含 HTML，
// 这样预览面板单文件打开也能看到真实素材（不依赖相对路径的 src / assets）。
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');

// 1) 从配置取名字与职能
const sandbox = { console, Math, Date, JSON, window: {} };
vm.createContext(sandbox);
['src/core/Global.js', 'src/config/Config.js'].forEach(f => {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
});
const CFG = sandbox.window.GL.Config;

// 2) 读图转 dataURL
function dataUrl(rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error('缺图: ' + rel);
  return 'data:image/png;base64,' + fs.readFileSync(p).toString('base64');
}

const plants = CFG.plantList.map(pid => {
  const cfg = CFG.PLANTS[pid];
  return {
    id: pid,
    name: cfg.name,
    tag: cfg.tag,
    names: CFG.EVOLUTION.names[pid],
    sprites: [1, 2, 3, 4, 5].map(lv => dataUrl('assets/plants/' + pid + '_lv' + lv + '.png'))
  };
});

const ENEMY_LABEL = {
  zombie: '普通僵尸', cone: '路障僵尸', bucket: '铁桶僵尸', runner: '疾行僵尸',
  bat: '飞行蝠', stealth: '隐身刺客', bucketking: '铁桶王（大 Boss）'
};
const enemies = Object.keys(ENEMY_LABEL).map(id => ({
  id, name: ENEMY_LABEL[id], sprite: dataUrl('assets/enemies/' + id + '.png')
}));

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>绿野防线 · 美术预览（手绘卡通）</title>
<style>
  :root{--ink:#1f2a1b;--ink2:#4a5544;--muted:#8b9486;--paper:#f6f2e6;--card:#fffdf7;--line:#e2dcc9;--gold:#c98a12;}
  *{margin:0;padding:0;box-sizing:border-box;}
  body{background:radial-gradient(1200px 600px at 12% -10%,#eef6e2 0%,transparent 60%),var(--paper);
    color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;
    padding:30px 22px 60px;}
  header{max-width:1180px;margin:0 auto 18px;}
  .eyebrow{font-size:12px;letter-spacing:.22em;color:var(--gold);font-weight:700;}
  h1{font-size:27px;margin:8px 0;}
  .sub{color:var(--ink2);font-size:14px;max-width:860px;line-height:1.65;}
  .tools{margin-top:14px;display:flex;flex-wrap:wrap;align-items:center;gap:12px;font-size:13px;color:var(--ink2);}
  .tools label{display:flex;align-items:center;gap:6px;cursor:pointer;background:#fff;border:1px solid var(--line);
    padding:7px 12px;border-radius:999px;}
  .hint{color:var(--muted);font-size:12px;}
  .board{max-width:1180px;margin:16px auto 0;background:var(--card);border:1px solid var(--line);
    border-radius:18px;padding:16px 14px;box-shadow:0 12px 30px rgba(60,70,40,.07);}
  .row{display:grid;grid-template-columns:118px repeat(5,1fr);gap:8px;align-items:center;
    border-top:1px dashed var(--line);padding:10px 0;}
  .row:first-child{border-top:none;}
  .pname{font-size:13px;font-weight:600;color:#2c4a12;display:flex;flex-direction:column;gap:3px;}
  .pname .role{font-size:10.5px;color:#fff;background:#8b9486;border-radius:5px;padding:1px 6px;align-self:flex-start;}
  .pname .role.air{background:var(--gold);}
  .cell{display:flex;flex-direction:column;align-items:center;gap:4px;}
  .cell .box{width:100%;max-width:168px;aspect-ratio:1/1;border-radius:14px;display:flex;align-items:flex-end;justify-content:center;
    background:radial-gradient(circle at 50% 40%,#a9dc7d 0%,#93cf63 62%,#86c257 100%);overflow:hidden;}
  .cell img{width:88%;height:88%;object-fit:contain;object-position:bottom;}
  .cell .lb{font-size:11px;color:var(--ink2);text-align:center;line-height:1.25;}
  .cell .lb b{color:var(--gold);}
  body.silo .cell img{filter:brightness(0) saturate(0);}
  h2.sec{max-width:1180px;margin:26px auto 6px;font-size:18px;}
  .enemies{max-width:1180px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:18px;
    padding:16px;display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;}
  .ecell{display:flex;flex-direction:column;align-items:center;gap:6px;}
  .ecell .box{width:100%;aspect-ratio:1/1;border-radius:14px;display:flex;align-items:flex-end;justify-content:center;
    background:radial-gradient(circle at 50% 40%,#bfe08f 0%,#a5d273 62%,#93c95f 100%);overflow:hidden;}
  .ecell img{width:88%;height:88%;object-fit:contain;object-position:bottom;}
  .ecell .lb{font-size:11.5px;color:var(--ink2);}
  footer{max-width:1180px;margin:22px auto 0;font-size:12.5px;color:var(--muted);}
  .note{background:#fff8e6;border:1px solid #f0e0b0;border-radius:12px;padding:12px 14px;color:#6b5417;font-size:12.5px;}
  @media (max-width:820px){ .row{grid-template-columns:64px repeat(5,1fr);} .cell .box{max-width:100%;} }
</style>
</head>
<body>
<header>
  <div class="eyebrow">GREEN LINE DEFENSE · ART PREVIEW</div>
  <h1>美术预览 · 手绘 2D 塔防风格</h1>
  <p class="sub">7 种植物 × 5 段进化 + 7 种敌人，全部为手绘卡通精灵图（128px 透明 PNG，游戏内按等级放大绘制）。命名采用「家常菜园」方案：花生射手、土豆卫士、冰镇冬瓜、番茄炸弹、大嘴西瓜、辣椒藤、大葱伞兵。</p>
  <div class="tools">
    <label><input type="checkbox" id="silo" /> 只看剪影</label>
    <span class="hint">剪影下分不清的两株，说明造型差异还不够，需要再调</span>
  </div>
</header>

<div class="board" id="board"></div>

<h2 class="sec">敌人阵营</h2>
<div class="enemies" id="enemies"></div>

<footer>
  <div class="note">
    <b>验收要点：</b>① Lv1→究极能否一眼看出"变强了"；② 不看名字能否认出是哪种蔬菜；③ 缩到手机上（约指甲盖大小）是否还清晰；④ 敌人是否够可爱、不吓人（儿童向红线）。
  </div>
</footer>

<script>
const DATA = {plants: __PLANTS__, enemies: __ENEMIES__};
(function () {
  const board = document.getElementById('board');
  DATA.plants.forEach(p => {
    const row = document.createElement('div');
    row.className = 'row';
    const name = document.createElement('div');
    name.className = 'pname';
    name.innerHTML = p.name + '<span class="role' + (p.tag === '对空' ? ' air' : '') + '">' + p.tag + '</span>';
    row.appendChild(name);
    p.sprites.forEach((src, i) => {
      const cell = document.createElement('div');
      cell.className = 'cell';
      const box = document.createElement('div');
      box.className = 'box';
      const img = document.createElement('img');
      img.src = src;
      img.alt = p.names[i];
      box.appendChild(img);
      const lb = document.createElement('div');
      lb.className = 'lb';
      lb.innerHTML = i === 4 ? '<b>' + p.names[i] + '</b>' : p.names[i];
      cell.appendChild(box);
      cell.appendChild(lb);
      row.appendChild(cell);
    });
    board.appendChild(row);
  });

  const wrap = document.getElementById('enemies');
  DATA.enemies.forEach(e => {
    const cell = document.createElement('div');
    cell.className = 'ecell';
    const box = document.createElement('div');
    box.className = 'box';
    const img = document.createElement('img');
    img.src = e.sprite;
    img.alt = e.name;
    box.appendChild(img);
    const lb = document.createElement('div');
    lb.className = 'lb';
    lb.textContent = e.name;
    cell.appendChild(box);
    cell.appendChild(lb);
    wrap.appendChild(cell);
  });

  document.getElementById('silo').addEventListener('change', function (e) {
    document.body.classList.toggle('silo', e.target.checked);
  });
})();
</script>
</body>
</html>
`;

const out = html
  .replace('__PLANTS__', JSON.stringify(plants))
  .replace('__ENEMIES__', JSON.stringify(enemies));
const target = path.join(root, 'docs/形态预览.html');
fs.writeFileSync(target, out, 'utf8');
console.log('已生成 docs/形态预览.html（' + Math.round(out.length / 1024) + ' KB，内联 42 张精灵图）');
