// 生成自包含的美术预览页：把 Global / Config / ArtRenderer 直接内联进 HTML，
// 这样在预览面板里单文件打开也能渲染（不依赖相对路径的 src）。
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const target = path.join(root, 'docs/形态预览.html');
const sources = ['src/core/Global.js', 'src/config/Config.js', 'src/game/ArtRenderer.js'];

const html = fs.readFileSync(target, 'utf8');
const open = '<!-- INLINE:SCRIPTS -->';
const close = '<!-- /INLINE:SCRIPTS -->';
const start = html.indexOf(open);
const end = html.indexOf(close);
if (start < 0 || end < 0) throw new Error('预览页缺少 INLINE 标记');

const inlined = sources.map(f => {
  const code = fs.readFileSync(path.join(root, f), 'utf8');
  return '<script>\n/* ' + f + ' */\n' + code + '\n</script>';
}).join('\n');

const out = html.slice(0, start + open.length) + '\n' + inlined + '\n' + html.slice(end);
fs.writeFileSync(target, out, 'utf8');
console.log('已内联 ' + sources.length + ' 个脚本 → docs/形态预览.html（' + Math.round(out.length / 1024) + ' KB）');
