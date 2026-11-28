# 把模型出的 5 形态设定图切成 5 张独立精灵图：
# 连通白底抠图（保留眼睛高光等内部白色）→ 按列自动分栏（避免等分切到角色）→ 统一缩放 → 底部对齐
# 用法：python tools/build-plant-sprites.py <plantId> <sheetPath> [...可批量]
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'assets', 'plants')
SRC_DIR = os.path.join(ROOT, 'assets', 'plants-src')
TMP_DIR = os.path.join(ROOT, 'tools', '_tmp')
CANVAS = 128          # 单个精灵图输出尺寸
BOTTOM_MARGIN = 2     # 底部留白
SENTINEL = (255, 0, 255)


def cut_background(rgb):
    """四角为种子 floodfill 掉连通的近白背景，返回 L 模式 alpha。"""
    w, h = rgb.size
    work = rgb.copy()
    for seed in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        try:
            ImageDraw.floodfill(work, seed, SENTINEL, thresh=58)
        except Exception:
            pass
    alpha = Image.new('L', (w, h), 255)
    wp, ap = work.load(), alpha.load()
    for y in range(h):
        for x in range(w):
            if wp[x, y] == SENTINEL:
                ap[x, y] = 0
    # 收 1px 白边 + 轻微柔化，避免缩放后出现白色描边
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    return alpha


def column_profiles(alpha):
    """每列的"有内容像素数"，用于找分隔列。"""
    w, h = alpha.size
    ap = alpha.load()
    counts = [0] * w
    for x in range(w):
        c = 0
        for y in range(0, h, 2):
            if ap[x, y] > 60:
                c += 1
        counts[x] = c
    return counts


def split_points(alpha, expect=5, window_ratio=0.07):
    """在期望边界附近找"最空"的列作为切分点，避免等分切到角色。"""
    w, h = alpha.size
    counts = column_profiles(alpha)
    pts = [0]
    for i in range(1, expect):
        expect_x = int(w * i / expect)
        lo = max(1, expect_x - int(w * window_ratio))
        hi = min(w - 1, expect_x + int(w * window_ratio))
        best = min(range(lo, hi), key=lambda x: counts[x])
        pts.append(best)
    pts.append(w - 1)
    pts = sorted(set(pts))
    if len(pts) != expect + 1:
        print('  [警告] 切分点异常：%s' % pts)
    return pts


def isolate_main(img, thresh=24, keep_ratio=0.02):
    """只保留最大的连通块（角色本体），清掉切分残留的碎片与光晕碎点。"""
    w, h = img.size
    ap = img.split()[3].load()
    seen = bytearray(w * h)
    best, best_area = None, 0
    for y0 in range(h):
        row = y0 * w
        for x0 in range(w):
            if seen[row + x0] or ap[x0, y0] <= thresh:
                continue
            stack = [(x0, y0)]
            seen[row + x0] = 1
            comp = []
            while stack:
                x, y = stack.pop()
                comp.append((x, y))
                if x > 0 and not seen[y * w + x - 1] and ap[x - 1, y] > thresh:
                    seen[y * w + x - 1] = 1; stack.append((x - 1, y))
                if x + 1 < w and not seen[y * w + x + 1] and ap[x + 1, y] > thresh:
                    seen[y * w + x + 1] = 1; stack.append((x + 1, y))
                if y > 0 and not seen[(y - 1) * w + x] and ap[x, y - 1] > thresh:
                    seen[(y - 1) * w + x] = 1; stack.append((x, y - 1))
                if y + 1 < h and not seen[(y + 1) * w + x] and ap[x, y + 1] > thresh:
                    seen[(y + 1) * w + x] = 1; stack.append((x, y + 1))
            if len(comp) > best_area:
                best_area, best = len(comp), comp

    if best is None:
        return img
    mask = Image.new('L', (w, h), 0)
    mp = mask.load()
    for (x, y) in best:
        mp[x, y] = 255
    # 把碎片（面积 < 主体的 2%）从 alpha 里抹掉
    src_alpha = img.split()[3]
    cleaned = Image.composite(src_alpha, Image.new('L', (w, h), 0), mask)
    out = img.copy()
    out.putalpha(cleaned)
    return out


def strip_top_halo(img, ratio=0.34, minv=238):
    """清掉头顶那圈很淡的白色光晕：只看上 1/3，且只删"远离金色皇冠"的浅白像素。
    这样皇冠自身的白色高光会保留，漂浮的白色弧线会被去掉。"""
    w, h = img.size
    rgb = img.convert('RGB')
    ap = img.split()[3]
    rp, gp, bp = rgb.split()
    apl, rpl, gpl, bpl = ap.load(), rp.load(), gp.load(), bp.load()

    # 金色区域（皇冠/肩甲），膨胀 2px
    gold = Image.new('L', (w, h), 0)
    gpl2 = gold.load()
    for y in range(h):
        for x in range(w):
            if rpl[x, y] >= 185 and gpl[x, y] >= 135 and bpl[x, y] <= 135:
                gpl2[x, y] = 255
    gold = gold.filter(ImageFilter.MaxFilter(5)).load()

    for y in range(int(h * ratio)):
        for x in range(w):
            r, g, b = rpl[x, y], gpl[x, y], bpl[x, y]
            if min(r, g, b) >= minv and not gold[x, y]:
                apl[x, y] = 0
    return img


def group_segments(alpha, expect, min_area=80, merge_gap=10, ds=2):
    """按连通域把角色分组：先降采样跑 BFS 找块，再按 x 区间合并。
    比"等分/找最空列"稳，宽翅膀、悬空道具都不会被切坏。"""
    w, h = alpha.size
    small = alpha.resize((max(1, w // ds), max(1, h // ds)), Image.BOX)
    sw, sh = small.size
    ap = small.load()
    seen = bytearray(sw * sh)
    comps = []
    for y0 in range(sh):
        for x0 in range(sw):
            i0 = y0 * sw + x0
            if seen[i0] or ap[x0, y0] <= 24:
                continue
            stack = [(x0, y0)]
            seen[i0] = 1
            minx = maxx = x0
            miny = maxy = y0
            area = 0
            while stack:
                x, y = stack.pop()
                area += 1
                if x < minx: minx = x
                if x > maxx: maxx = x
                if y < miny: miny = y
                if y > maxy: maxy = y
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < sw and 0 <= ny < sh:
                        j = ny * sw + nx
                        if not seen[j] and ap[nx, ny] > 24:
                            seen[j] = 1
                            stack.append((nx, ny))
            if area >= min_area:
                comps.append((minx * ds, maxx * ds))

    comps.sort()
    segs = []
    for (x0, x1) in comps:
        if segs and x0 <= segs[-1][1] + merge_gap:
            segs[-1] = (segs[-1][0], max(segs[-1][1], x1))
        else:
            segs.append((x0, x1))

    if len(segs) != expect:
        print('  [警告] 连通域得到 %d 段（期望 %d），改用最空列切分' % (len(segs), expect))
        return None
    return segs


def cluster_segments(alpha, expect, min_area=300, ds=2, iters=40):
    """1D k-means 聚类：用各连通域的 x 中心归到 expect 个角色上，再取相邻中心的中间作为切分线。
    对"角色宽度不等（Boss 很宽）""同一角色有分离部件（头顶种子/皇冠）"都稳。"""
    w, h = alpha.size
    small = alpha.resize((max(1, w // ds), max(1, h // ds)), Image.BOX)
    sw, sh = small.size
    ap = small.load()
    seen = bytearray(sw * sh)
    samples = []
    for y0 in range(sh):
        for x0 in range(sw):
            i0 = y0 * sw + x0
            if seen[i0] or ap[x0, y0] <= 24:
                continue
            stack = [(x0, y0)]
            seen[i0] = 1
            xs, ys, area = [], [], 0
            while stack:
                x, y = stack.pop()
                area += 1
                xs.append(x)
                ys.append(y)
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < sw and 0 <= ny < sh:
                        j = ny * sw + nx
                        if not seen[j] and ap[nx, ny] > 24:
                            seen[j] = 1
                            stack.append((nx, ny))
            if area >= min_area:
                samples.append(((min(xs) + max(xs)) * ds / 2.0, area))
    if not samples:
        return None

    centers = [w * (i + 0.5) / expect for i in range(expect)]
    for _ in range(iters):
        buckets = [[] for _ in range(expect)]
        for cx, a in samples:
            j = min(range(expect), key=lambda k: abs(cx - centers[k]))
            buckets[j].append((cx, a))
        for j in range(expect):
            if buckets[j]:
                tot = sum(a for _, a in buckets[j])
                centers[j] = sum(c * a for c, a in buckets[j]) / tot
    centers.sort()
    cuts = [int(round((centers[i] + centers[i + 1]) / 2.0)) for i in range(expect - 1)]
    segs = []
    prev = 0
    for c in cuts:
        segs.append((prev, c))
        prev = c
    segs.append((prev, w - 1))
    return segs


def big_blobs(alpha, min_area=2000, ds=2):
    """返回 (x0,x1,area) 的大连通块，用于"一角色一块"的阵容图切分。"""
    w, h = alpha.size
    small = alpha.resize((max(1, w // ds), max(1, h // ds)), Image.BOX)
    sw, sh = small.size
    ap = small.load()
    seen = bytearray(sw * sh)
    out = []
    for y0 in range(sh):
        for x0 in range(sw):
            i0 = y0 * sw + x0
            if seen[i0] or ap[x0, y0] <= 24:
                continue
            stack = [(x0, y0)]
            seen[i0] = 1
            xs, area = [], 0
            while stack:
                x, y = stack.pop()
                area += 1
                xs.append(x)
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < sw and 0 <= ny < sh:
                        j = ny * sw + nx
                        if not seen[j] and ap[nx, ny] > 24:
                            seen[j] = 1
                            stack.append((nx, ny))
            if area >= min_area:
                out.append((min(xs) * ds, max(xs) * ds, area))
    out.sort()
    return out


def build(plant_id, sheet_path):
    sheet = Image.open(sheet_path).convert('RGB')
    w, h = sheet.size
    # 抹掉右下角平台水印（浅灰字），只清角落
    sheet.paste((255, 255, 255), (int(w * 0.72), int(h * 0.88), w, h))

    alpha = cut_background(sheet)
    sheet_rgba = sheet.convert('RGBA')
    sheet_rgba.putalpha(alpha)

    segs = cluster_segments(alpha, 5)
    if segs is None:
        pts = split_points(alpha)
        segs = [(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    pad = 6
    sprites = []
    for (x0, x1) in segs:
        cell = sheet_rgba.crop((max(0, x0 - pad), 0, min(w, x1 + pad), h))
        bbox = cell.getbbox()
        if not bbox:
            raise RuntimeError('%s 有一格是空的' % plant_id)
        sprite = strip_top_halo(isolate_main(cell.crop(bbox)))
        bb2 = sprite.getbbox()
        if bb2:
            sprite = sprite.crop(bb2)   # 去掉清理后留下的透明边，保证尺寸归一化准确
        sprites.append(sprite)

    # 各等级统一目标高度：等级越高越大，跨植物保持一致
    level_h = [58, 74, 90, 106, 124]

    os.makedirs(OUT_DIR, exist_ok=True)
    report = []
    for i, s in enumerate(sprites):
        target_h = level_h[i] if i < len(level_h) else 124
        scale = min(target_h / float(s.size[1]), 220.0 / float(s.size[0]))
        nw = max(1, int(round(s.size[0] * scale)))
        nh = max(1, int(round(s.size[1] * scale)))
        resized = s.resize((nw, nh), Image.LANCZOS)
        # 宽扁形态允许画布加宽，保证"高度按等级递增"不被宽度限制压扁
        cw = max(CANVAS, nw + 4)
        canvas = Image.new('RGBA', (cw, CANVAS), (0, 0, 0, 0))
        canvas.paste(resized, ((cw - nw) // 2, max(0, CANVAS - BOTTOM_MARGIN - nh)), resized)
        out_path = os.path.join(OUT_DIR, '%s_lv%d.png' % (plant_id, i + 1))
        canvas.save(out_path)
        report.append((i + 1, nw, nh, os.path.getsize(out_path)))

    # 质检拼图：5 形态并排放在草地底色上（3 倍）
    preview = Image.new('RGBA', (CANVAS * 5, CANVAS), (147, 207, 99, 255))
    for i in range(5):
        p = Image.open(os.path.join(OUT_DIR, '%s_lv%d.png' % (plant_id, i + 1)))
        preview.paste(p, (i * CANVAS, 0), p)
    os.makedirs(TMP_DIR, exist_ok=True)
    preview.resize((CANVAS * 15, CANVAS * 3), Image.LANCZOS).save(os.path.join(TMP_DIR, 'preview_%s.png' % plant_id))

    print('%s: 源 %s，分栏 %s' % (plant_id, os.path.basename(sheet_path), segs))
    for lv, sw, sh, size in report:
        print('  lv%d  %3dx%-3d  %5.1fKB' % (lv, sw, sh, size / 1024.0))
    return report


def main():
    args = sys.argv[1:]
    if not args or len(args) % 2 != 0:
        print('用法: python tools/build-plant-sprites.py <plantId> <sheetPath> [...]')
        sys.exit(1)
    manifest_path = os.path.join(SRC_DIR, 'manifest.json')
    manifest = {}
    if os.path.exists(manifest_path):
        with open(manifest_path, encoding='utf-8') as f:
            manifest = json.load(f)
    for i in range(0, len(args), 2):
        pid, path = args[i], args[i + 1]
        if not os.path.isabs(path):
            path = os.path.join(ROOT, path)
        build(pid, path)
        manifest[pid] = os.path.basename(path)
    with open(manifest_path, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print('已更新 manifest：%d 种' % len(manifest))


if __name__ == '__main__':
    main()
