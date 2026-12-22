# 財神主題機台建築與虎徽：從 GDW-THEME-ART 的 plot.png 去背切出（名牌上的字由程式顯示）。
# python gd-world/build-theme-art.py <plot.png>   需要 pillow、numpy、opencv-python
import sys, os
import numpy as np, cv2
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__))
im = Image.open(sys.argv[1]).convert('RGB')
x0, y0 = 95, 550
crop = im.crop((x0, y0, 470, 870)); rgb = np.array(crop); H, W = rgb.shape[:2]
P = lambda pts: [(x / 3, y / 3) for x, y in pts]   # 座標取自放大 3 倍的圖
outer = P([(85, 360), (150, 380), (160, 265), (190, 265), (225, 255), (275, 262), (330, 300), (345, 240), (290, 200), (275, 115), (350, 95), (470, 118), (470, 60), (520, 38), (640, 45), (690, 120),
           (740, 135), (800, 140), (815, 190), (780, 215), (720, 215), (740, 240), (815, 235), (850, 190), (930, 235), (900, 285), (850, 290), (960, 255), (985, 290), (950, 370), (1045, 360), (1055, 400), (1035, 470),
           (1030, 540), (980, 590), (980, 660), (1030, 710), (1040, 775), (1000, 815), (150, 815), (105, 770), (110, 700), (160, 650), (105, 540), (110, 470), (90, 410)])
hint = Image.new('L', (W, H), 0); ImageDraw.Draw(hint).polygon(outer, fill=255); hint = np.array(hint)
hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
grass = (hsv[..., 0] > 30) & (hsv[..., 0] < 75) & (hsv[..., 1] > 90)
gc = np.full((H, W), cv2.GC_BGD, np.uint8)
gc[cv2.dilate(hint, np.ones((5, 5))) > 127] = cv2.GC_PR_FGD
gc[(cv2.erode(hint, np.ones((25, 25))) > 127) & ~grass] = cv2.GC_FGD
gc[grass & (gc != cv2.GC_FGD)] = cv2.GC_BGD
jade = [int(v / 3) for v in (585, 70, 625, 110)]; gc[jade[1]:jade[3], jade[0]:jade[2]] = cv2.GC_FGD
cv2.grabCut(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
fg = np.where((gc == 1) | (gc == 3), 255, 0).astype(np.uint8)
fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3)))
n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
fg = np.where(np.isin(lab, [i for i in range(1, n) if st[i, 4] > 300]), 255, 0).astype(np.uint8)
fg[int(752 / 3):] = 0  # 名牌以下不要：頁面會用自己的名牌蓋住底邊
a = cv2.GaussianBlur(fg, (0, 0), 0.8)
o = Image.fromarray(np.dstack([rgb, a])); o = o.crop(o.getbbox())
o = o.resize((round(o.width * 1.5), round(o.height * 1.5)), Image.LANCZOS)
o.save(os.path.join(here, 'machine-gof.webp'), 'WEBP', quality=88, alpha_quality=95, method=6); print('machine', o.size)
c = im.crop((58, 1474, 222, 1640)); m = Image.new('L', (c.width * 4, c.height * 4), 0)
ImageDraw.Draw(m).ellipse([8, 12, c.width * 4 - 10, c.height * 4 - 12], fill=255); c.putalpha(m.resize(c.size, Image.LANCZOS))
c.save(os.path.join(here, 'crest-tiger.webp'), 'WEBP', quality=90, method=6); print('crest', c.size)
