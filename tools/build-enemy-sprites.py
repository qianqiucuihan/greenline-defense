# 把敌人阵容图切成单个精灵图：去白底 → 只留主体 → 统一尺寸 → 底部对齐
# 用法：python tools/build-enemy-sprites.py <lineupPath>
import importlib.util
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT_DIR = os.path.join(ROOT, 'assets', 'enemies')
TMP_DIR = os.path.join(ROOT, 'tools', '_tmp')
CANVAS = 128
BOTTOM_MARGIN = 2

# 阵容图从左到右的顺序，与出图 prompt 一致
IDS = ['zombie', 'cone', 'bucket', 'runner', 'bat', 'stealth', 'bucketking']
# 各敌人目标高度：Boss 明显更大，飞行单位略小
TARGET_H = [92, 96, 96, 88, 80, 92, 126]


def load_lib():
    spec = importlib.util.spec_from_file_location('plant_builder', os.path.join(HERE, 'build-plant-sprites.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def build(sheet_path):
    lib = load_lib()
    sheet = Image.open(sheet_path).convert('RGB')
    w, h = sheet.size
    # 右下角水印
    sheet.paste((255, 255, 255), (int(w * 0.72), int(h * 0.9), w, h))

    alpha = lib.cut_background(sheet)
    rgba = sheet.convert('RGBA')
    rgba.putalpha(alpha)

    # 敌人一角色一块，直接用大连通块的中点切分，最稳
    blobs = lib.big_blobs(alpha, min_area=1800)
    blobs = [b for b in blobs if b[2] >= 1800]
    if len(blobs) == len(IDS):
        cuts = [int((blobs[i][1] + blobs[i + 1][0]) / 2) for i in range(len(blobs) - 1)]
        segs, prev = [], 0
        for c in cuts:
            segs.append((prev, c))
            prev = c
        segs.append((prev, w - 1))
        print('  按连通块切分：%s' % cuts)
    else:
        segs = lib.cluster_segments(alpha, len(IDS))
        if segs is None:
            pts = lib.split_points(alpha, expect=len(IDS))
            segs = [(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
        print('  [回退] 连通块 %d 个，改用聚类/等分' % len(blobs))

    pad = 6
    os.makedirs(OUT_DIR, exist_ok=True)
    out = []
    for i, eid in enumerate(IDS):
        x0, x1 = segs[i]
        cell = rgba.crop((max(0, x0 - pad), 0, min(w, x1 + pad), h))
        bbox = cell.getbbox()
        if not bbox:
            raise RuntimeError('%s 未切到内容' % eid)
        sprite = lib.strip_top_halo(lib.isolate_main(cell.crop(bbox)))
        bb2 = sprite.getbbox()
        if bb2:
            sprite = sprite.crop(bb2)

        th = TARGET_H[i] if i < len(TARGET_H) else 96
        scale = min(th / float(sprite.size[1]), (CANVAS - 4) / float(sprite.size[0]))
        nw = max(1, int(round(sprite.size[0] * scale)))
        nh = max(1, int(round(sprite.size[1] * scale)))
        resized = sprite.resize((nw, nh), Image.LANCZOS)

        canvas = Image.new('RGBA', (CANVAS, CANVAS), (0, 0, 0, 0))
        canvas.paste(resized, ((CANVAS - nw) // 2, max(0, CANVAS - BOTTOM_MARGIN - nh)), resized)
        path = os.path.join(OUT_DIR, '%s.png' % eid)
        canvas.save(path)
        out.append((eid, nw, nh, os.path.getsize(path)))
        print('  %-11s %3dx%-3d  %5.1fKB' % (eid, nw, nh, os.path.getsize(path) / 1024.0))

    # 质检拼图
    preview = Image.new('RGBA', (CANVAS * len(IDS), CANVAS), (147, 207, 99, 255))
    for i, eid in enumerate(IDS):
        p = Image.open(os.path.join(OUT_DIR, '%s.png' % eid))
        preview.paste(p, (i * CANVAS, 0), p)
    os.makedirs(TMP_DIR, exist_ok=True)
    preview.resize((CANVAS * len(IDS) * 2, CANVAS * 2), Image.LANCZOS).save(os.path.join(TMP_DIR, 'preview_enemies.png'))
    print('敌人素材完成：%d 个' % len(IDS))


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print('用法: python tools/build-enemy-sprites.py <lineupPath>')
        sys.exit(1)
    p = sys.argv[1]
    if not os.path.isabs(p):
        p = os.path.join(ROOT, p)
    build(p)
