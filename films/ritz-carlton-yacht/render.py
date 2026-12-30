import sys, json, functools, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont
from script import SCENES
W, H, FPS = 1920, 1080, 30
TIM = json.load(open('build/timing.json')); START = TIM['start']
CREAM, GOLD, NAVY, WHITE = (245, 236, 218), (214, 176, 108), (9, 22, 44), (255, 255, 255)
SKY = {'dawn': ((52, 76, 128), (244, 178, 140), (30, 74, 108), (255, 214, 160), .70),
       'day': ((44, 118, 190), (176, 220, 240), (14, 92, 140), (255, 246, 214), .24),
       'dusk': ((48, 36, 92), (240, 128, 92), (42, 44, 92), (255, 182, 100), .66),
       'night': ((5, 10, 28), (30, 52, 94), (8, 24, 50), (230, 236, 250), .22)}
@functools.lru_cache(None)
def font(sz, style='Regular'):
    path = subprocess.check_output(['fc-match', '-f', '%{file}|%{index}', FONTS[style]], text=True).split('|')
    return ImageFont.truetype(path[0], sz, index=int(path[1]))
FONTS = {'Regular': 'Inter:style=Regular', 'Semi': 'Inter:style=SemiBold', 'Serif': 'Caladea:style=Bold'}
ease = lambda x: (lambda c: c*c*(3-2*c))(min(1, max(0, x)))
@functools.lru_cache(None)
def sky(tod):
    top, low, sea, sun, sy = SKY[tod]
    y = np.arange(H)[:, None]; hz = 800
    u = np.clip(y/hz, 0, 1)**1.6
    col = np.array(top)*(1-u) + np.array(low)*u
    v = np.clip((y-hz)/(H-hz), 0, 1)
    col = np.where(y < hz, col, np.array(sea)*(1-.55*v))
    a = np.repeat(col[:, None, :], W, 1)
    yy, xx = np.mgrid[0:H, 0:W]; r = np.hypot(xx-1610, yy-hz*sy)
    a += (np.array(sun)-a)*(np.exp(-(r/150)**2)*.45*(yy < hz))[..., None]
    a = np.where(((r < 58) & (yy < hz))[..., None], sun, a)
    if tod == 'night':
        rng = np.random.default_rng(3)
        for x, yv in zip(rng.integers(0, W, 260), rng.integers(0, 620, 260)): a[yv:yv+2, x:x+2] = 210
    return Image.fromarray(a.astype(np.uint8), 'RGB')
@functools.lru_cache(None)
def yacht(scale, lit):
    im = Image.new('RGBA', (1500, 460)); d = ImageDraw.Draw(im)
    win = (255, 206, 120) if lit else (30, 62, 98)
    d.polygon([(40, 300), (1480, 262), (1370, 372), (1290, 410), (150, 410), (70, 370)], (18, 34, 62))
    d.polygon([(40, 300), (1480, 262), (1454, 285), (52, 322)], (248, 246, 240))
    d.line([(100, 386), (1340, 386)], GOLD, 6)
    for pts in ([(170, 298), (190, 228), (1150, 214), (1260, 268)], [(300, 228), (330, 164), (940, 154), (1080, 215)], [(470, 164), (510, 108), (770, 104), (880, 155)]):
        d.polygon(pts, (248, 246, 240))
    for x0, x1, y in ((230, 1150, 246), (370, 990, 180), (540, 800, 123)):
        for x in range(x0, x1, 46): d.rounded_rectangle([x, y, x+32, y+24], 6, win)
    d.line([(640, 104), (615, 30)], (248, 246, 240), 9); d.line([(590, 62), (680, 56)], (248, 246, 240), 6)
    for x in range(190, 1300, 62): d.ellipse([x, 340, x+13, 353], win)
    return im.resize((int(1500*scale), int(460*scale)), Image.LANCZOS)
def waves(d, t, tod, y0, amp, k, shade):
    sea = np.array(SKY[tod][2])*shade
    pts = [(x, y0 + amp*np.sin(x/(90+k*20) + t*(1.1+k*.25) + k*2) + amp*.5*np.sin(x/37 - t*1.7)) for x in range(0, W+24, 24)]
    d.polygon(pts + [(W, H), (0, H)], tuple(int(c) for c in sea))
    d.line(pts, tuple(int(c + (255-c)*.22) for c in sea), 2)
def wrap(text, f, width):
    lines = ['']
    for w in text.split():
        s = (lines[-1]+' '+w).strip()
        if f.getlength(s) <= width or not lines[-1]: lines[-1] = s
        else: lines.append(w)
    return lines
def layer(w, h):
    im = Image.new('RGBA', (int(w), int(h))); return im, ImageDraw.Draw(im)
@functools.lru_cache(None)
def build(i):
    """Return [(rgba, x, y, appear_fraction)] for scene i."""
    tod, kick, title, _, body, foot = SCENES[i]
    out = []
    hero = body is None
    head, d = layer(W, 420 if hero else 210)
    cx = W/2 if hero else 110; an = 'ma' if hero else 'la'
    for off, col in ((3, (0, 0, 0, 120)), (0, None)):
        d.text((cx+off, 40+off), kick, col or CREAM, font(30, 'Semi'), an)
        size = 86 if hero else 74
        for j, line in enumerate(wrap(title, font(size, 'Serif'), 1500 if hero else 1700)):
            d.text((cx+off, 90+j*(size+10)+off), line, col or WHITE, font(size, 'Serif'), an)
    out.append((head, 0, 60 if hero else 10, 0))
    if isinstance(body, dict):
        rows, ws = body['rows'], body['w']; rh = min(72, 560//len(rows)); tw = 1700 if len(ws) > 2 else 1300
        x0 = (W-tw)//2
        for r, row in enumerate(rows):
            im, d = layer(tw, rh-6); header = len(ws) > 2 and r == 0
            d.rounded_rectangle([0, 0, tw-1, rh-7], 12, (*NAVY, 235 if header else 208))
            x = 0
            for c, (cell, wf) in enumerate(zip(row, ws)):
                d.text((x+30, (rh-6)/2), cell, GOLD if c == 0 or header else CREAM, font(32, 'Semi' if c == 0 or header else 'Regular'), 'lm')
                x += wf*tw
            out.append((im, x0, 225+r*rh, r/len(rows)))
    elif body:
        n = len(body); gap = 36; cw = (1700-gap*(n-1))//n
        most = max(len(c[1]) for c in body); step = 16 if most < 8 else 6
        for fs in range(40, 25, -1):
            cols = []
            for head_, items in body:
                hl = wrap(head_, font(fs+6, 'Serif'), cw-60)
                wrapped = [wrap(s, font(fs), cw-84) for s in items]
                hh = 40 + len(hl)*(fs+14) + 16
                cols.append((hl, wrapped, hh, hh + sum(len(w)*(fs+9)+step for w in wrapped) + 20))
            ch = max(c[3] for c in cols); top = 240
            if top+ch <= 860: break
        assert top+ch <= 880, (title, ch)
        total = sum(len(c[1]) for c in cols); k = 0
        for c, (hl, wrapped, hh, _) in enumerate(cols):
            x = 110 + c*(cw+gap)
            card, d = layer(cw, ch)
            d.rounded_rectangle([0, 0, cw-1, ch-1], 22, (*NAVY, 210))
            for j, line in enumerate(hl): d.text((34, 26+j*(fs+14)), line, GOLD, font(fs+6, 'Serif'))
            d.line([(34, hh-10), (110, hh-10)], GOLD, 3)
            out.append((card, x, top, k/total*.9))
            y = hh + 8
            for lines in wrapped:
                im, d = layer(cw, len(lines)*(fs+9)+4)
                d.ellipse([34, fs//2-2, 44, fs//2+8], GOLD)
                for j, line in enumerate(lines): d.text((60, j*(fs+9)), line, CREAM, font(fs))
                out.append((im, x, top+y, k/total)); y += len(lines)*(fs+9)+step; k += 1
    if foot:
        f = font(28); im, d = layer(f.getlength(foot)+48, 52)
        d.rounded_rectangle([0, 0, im.width-1, 51], 26, (*NAVY, 190)); d.text((24, 26), foot, CREAM, f, 'lm')
        out.append((im, (W-im.width)//2, 1008, .2 if hero else .6))
    return out
def paste(im, ov, x, y, a):
    if a <= 0: return
    if a < 1:
        ov = ov.copy(); ov.putalpha(ov.getchannel('A').point(lambda v: int(v*a)))
    im.paste(ov, (int(x), int(y)), ov)
def frame(t):
    i = max(j for j in range(len(SCENES)) if START[j] <= t+1e-9)
    tod, body = SCENES[i][0], SCENES[i][4]
    lt, dur = t-START[i], START[i+1]-START[i]
    im = sky(tod).copy(); d = ImageDraw.Draw(im)
    waves(d, t, tod, 815, 5, 0, 1.08)
    hero = body is None; scale = .72 if hero else .34
    x = (W-1500*scale)/2 - 80 + 160*lt/dur if hero else -200 + 1500*lt/dur
    y = 1000 - 405*scale + (0 if hero else 20) + 4*np.sin(t*1.3)
    ship = yacht(scale, tod in ('night', 'dusk'))
    paste(im, ship, x, y-(45 if hero else 25), 1)
    waves(d, t, tod, 975 if hero else 962, 8, 1, .8)
    waves(d, t, tod, 1030, 11, 2, .55)
    for ov, ox, oy, at in build(i):
        u = ease((lt - .2 - at*TIM['speech'][i]*.75)/.5)
        paste(im, ov, ox, oy + (1-u)*22, u)
    fade = min(ease(lt/.35), ease((dur-lt)/.35))
    if fade < 1: im = Image.blend(Image.new('RGB', (W, H), NAVY), im, fade)
    return im
if __name__ == '__main__':
    part, parts = int(sys.argv[1]), int(sys.argv[2]); n = int(round(START[-1]*FPS))
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '21', '-pix_fmt', 'yuv420p', '-threads', '2', f'build/part{part}.mp4'], stdin=subprocess.PIPE)
    for f in range(n*part//parts, n*(part+1)//parts): ff.stdin.write(frame(f/FPS).tobytes())
    ff.stdin.close(); assert ff.wait() == 0
