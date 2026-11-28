# 精灵图数值质检：尺寸、透明通道、四角透明、主体占比、留白
import glob
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLANTS = ['beanflower', 'hardnut', 'frostmush', 'flamecherry', 'chomper', 'vine', 'dandelion']
ENEMIES = ['zombie', 'cone', 'bucket', 'runner', 'bat', 'stealth', 'bucketking']
SIZE = 128


def check(path, name, issues):
    if not os.path.exists(path):
        issues.append('%s 缺失' % name)
        return None
    im = Image.open(path)
    if im.mode != 'RGBA':
        issues.append('%s 不是 RGBA（实际 %s）' % (name, im.mode))
    if im.size[1] != SIZE or im.size[0] < SIZE:
        issues.append('%s 尺寸应为 高%d/宽>=%d，实际 %s' % (name, SIZE, SIZE, im.size))
    a = im.split()[-1]
    if a.getextrema() != (0, 255):
        issues.append('%s alpha 异常 %s（应有全透明与不透明像素）' % (name, a.getextrema()))
    # 四角必须透明，否则说明背景没抠干净
    W, H = im.size
    for (x, y) in [(0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)]:
        if a.getpixel((x, y)) != 0:
            issues.append('%s 角落 (%d,%d) 不透明，背景可能没抠干净' % (name, x, y))
            break
    bbox = im.getbbox()
    if not bbox:
        issues.append('%s 全透明' % name)
        return None
    w = bbox[2] - bbox[0]
    h = bbox[3] - bbox[1]
    if w < 8 or h < 8:
        issues.append('%s 主体过小 %dx%d' % (name, w, h))
    if h > H or w > W:
        issues.append('%s 主体越界' % name)
    if bbox[3] > H - 1:
        issues.append('%s 底部贴边，进游戏会被裁' % name)
    return (w, h)


def main():
    issues = []
    rows = []
    for pid in PLANTS:
        hs = []
        for lv in range(1, 6):
            name = '%s_lv%d' % (pid, lv)
            r = check(os.path.join(ROOT, 'assets/plants', '%s.png' % name), name, issues)
            if r:
                hs.append(r[1])
        if len(hs) == 5:
            if not all(hs[i] < hs[i + 1] for i in range(4)):
                issues.append('%s 的高度未随等级递增：%s' % (pid, hs))
            rows.append('  %-11s 高度 %s' % (pid, '/'.join(str(x) for x in hs)))

    for eid in ENEMIES:
        check(os.path.join(ROOT, 'assets/enemies', '%s.png' % eid), eid, issues)

    print('精灵图质检')
    for r in rows:
        print(r)
    print(' 敌人 %d 个 / 植物 %d 张' % (len(ENEMIES), len(PLANTS) * 5))

    if issues:
        print('\n[FAIL] %d 个问题：' % len(issues))
        for i in issues:
            print('  - ' + i)
        sys.exit(1)
    print('\n[SHIP] 全部通过')


if __name__ == '__main__':
    main()
