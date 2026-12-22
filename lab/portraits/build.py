"""Cuts the Pixellab sources (src/) into layers the page can recolour (layers/).
Run: python lab/portraits/build.py   (needs Pillow)

A layer pixel is either a fixed colour or a KEY colour that means "tone N of this material":
  skin (255,0,16n)  green cloth or hair (0,255,16n)  tie (16n,0,255)  brow (255,255,16n)  lips (16n,255,255)
"""
import json, math, os
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); N = 128; CX = 63.5
INK = (13, 12, 22, 255)
lum = lambda p: .3*p[0] + .59*p[1] + .11*p[2]
load = lambda f: Image.open(os.path.join(D, 'src', f)).convert('RGBA')
# top of the skull, eye row, mouth row, chin outline, last ear row
MARKS = {
 'a_docker-0': (18,52,73,91,68), 'a_docker-1': (17,52,74,91,68), 'a_docker-2': (17,51,72,90,68), 'a_docker-3': (18,52,73,91,68),
 'b_widow-0': (19,62,89,104,82), 'b_widow-1': (18,63,90,104,82), 'b_widow-2': (15,58,84,98,78), 'b_widow-3': (16,57,86,99,78),
 'c_clerk-0': (16,51,73,87,66), 'c_clerk-1': (15,50,74,87,66), 'c_clerk-2': (20,51,74,88,68), 'c_clerk-3': (17,52,74,88,68),
 'd_barmaid-2': (21,55,76,89,67), 'e_young-0': (20,54,75,87,67), 'e_young-1': (20,54,75,87,67), 'f_mid-0': (20,54,75,88,67),
 'g_oldman-0': (20,54,77,90,69), 'g_oldman-3': (21,55,77,90,69)}
BASE = {'m': 'a_docker-3', 'f': 'd_barmaid-2', 's': 'c_clerk-0'}

HALF = {'a': 22.5, 'b': 19, 'c': 15.5, 'd': 17, 'e': 17, 'f': 17, 'g': 16.5}  # half width of the jaw at the mouth
def jaw(px, m, who):
    """Distance from the mouth to the dark outline of the jaw, by angle: the darkest smooth path, forced through the chin."""
    top, eye, mouth, chin, ear = m
    A = 61; R = range(10, 40); INF = 1e9
    def cost(a, r):
        t = math.pi*a/(A-1); x = round(CX + r*math.cos(t)); y = round(mouth + r*math.sin(t)*1.0)
        if not (0 <= x < N and 0 <= y < N): return 300
        if a == (A-1)//2 and abs(r-(chin-mouth)) > 1: return INF
        h, v = HALF[who[0]], chin-mouth; e = 1/math.hypot(math.cos(t)/h, math.sin(t)/v)  # a rounded guess to stay near
        p = px[x, y]; return (lum(p) if p[3] else 160) + 7*abs(r-e)*(1.6 if r > e+2 else 1) + (150 if y > chin else 0)
    best = {r: cost(0, r) for r in R}; back = []
    for a in range(1, A):
        nb, bk = {}, {}
        for r in R:
            q = min((s for s in range(r-2, r+3) if s in best), key=lambda s: best[s] + 9*abs(s-r))
            nb[r] = best[q] + 9*abs(q-r) + cost(a, r); bk[r] = q
        best = nb; back.append(bk)
    r = min(best, key=best.get); path = [r]
    for bk in reversed(back): r = bk[r]; path.append(r)
    return path[::-1]

def head_mask(px, m, path):
    top, eye, mouth, chin, ear = m; out = set(); side = (path[0], path[-1])
    for y in range(N):
        for x in range(N):
            if not px[x, y][3]: continue
            dx, dy = x-CX, y-mouth
            if y <= ear: ok = True
            elif dy < 0: ok = -side[1]-.5 <= dx <= side[0]+.5 or (abs(dx) < max(side)+3 and y < ear+3)
            else:
                t = math.atan2(dy, dx)/math.pi*60; i = min(59, int(t)); r = path[i] + (path[i+1]-path[i])*(t-i)
                ok = math.hypot(dx, dy) <= r + .6
            if ok: out.add((x, y))
    return out

def is_green(p): return p[3] and p[1] > p[0]*1.2 and p[1] > p[2]*1.2 and p[1] - max(p[0], p[2]) > 14
def is_red(p): return p[3] and p[0] > 110 and p[0] > 3*p[1] and p[0] > 3*p[2]
SK = [.36, .47, .58, .69, .80, .92, 1.07]  # upper bounds of skin tones, as a share of the face's own base tone
def skin_tone(p, base): r = lum(p)/base; return next((i for i, b in enumerate(SK) if r < b), 7)
def skinish(p): return p[0] > p[2]+12 and p[0] >= p[1]
def skin_base(px, m):
    c = {}
    for y in range(m[0]+8, m[2]):
        for x in range(46, 82):
            p = px[x, y]
            if skinish(p): c[p[:3]] = c.get(p[:3], 0) + 1
    l = sorted((lum(k), v) for k, v in c.items()); tot = sum(v for _, v in l); acc = 0
    for k, v in l:
        acc += v
        if acc > tot*.62: return k

def green_tones(px, keep, n=5):
    v = sorted(px[q][1] for q in keep); lo, hi = v[int(len(v)*.03)], v[int(len(v)*.97)-1]
    return {q: max(0, min(n-1, int((px[q][1]-lo)/max(1, hi-lo+1)*n))) for q in keep}

def save(name, pix):
    im = Image.new('RGBA', (N, N)); p = im.load()
    for (x, y), c in pix.items():
        if 0 <= x < N and 0 <= y < N: p[x, y] = c if len(c) == 4 else (*c, 255)
    im.save(os.path.join(D, 'layers', name + '.png'))

def slim(out, m, cols, bands):
    """A head drawn too large: drop its plainest rows and columns, so eyes, nose and mouth keep every pixel."""
    get = lambda x, y: out.get((x, y), (0, 0, 0, 0))
    diff = lambda a, b: 0 if a == b else abs(a[2]-b[2])+8 if a[:2] == b[:2] == (255, 0) else 120
    top, eye, mouth, chin, ear = m
    gone = []
    for y0, y1, n in bands:
        cost = sorted((sum(diff(get(x, y), get(x, y+1)) + diff(get(x, y), get(x, y-1)) for x in range(N)), y) for y in range(y0, y1))
        took = []
        for _, y in cost:
            if len(took) < n and all(abs(y-t) > 1 for t in took): took.append(y)
        gone += took
    side = sorted((sum(diff(get(X, y), get(X+1, y)) + diff(get(X, y), get(X-1, y)) for y in range(top, chin) for X in (64+d, 63-d)), d) for d in range(17, 27))
    cut = []
    for _, d in side:
        if len(cut) < cols and all(abs(d-t) > 1 for t in cut): cut.append(d)
    fy = lambda y: y - sum(g < y for g in gone)
    new = {}
    for (x, y), c in out.items():
        d = x-64 if x > 63 else 63-x
        if y in gone or d in cut: continue
        e = d - sum(k < d for k in cut)
        new[(64+e if x > 63 else 63-e), fy(y)] = c
    return new, tuple(fy(v) for v in m)

man = {'heads': {}, 'bases': {k: v for k, v in BASE.items()}}
J = {}
for n, m in MARKS.items():
    im = load(f'heads/{n}.png'); px = im.load(); top, eye, mouth, chin, ear = m
    for y in range(top):
        for x in range(N): px[x, y] = (0, 0, 0, 0)
    def mirror(x0, x1, y0, y1):  # marks the generator invented (a plaster, scars): the clean side over them
        for y in range(y0, y1):
            for x in range(x0, x1): px[x, y] = px[127-x, y]
    if n == 'c_clerk-3': mirror(70, 84, 69, 83)
    if n == 'c_clerk-2': mirror(70, 80, 32, 42); mirror(76, 82, 54, 62)
    if n == 'e_young-1': mirror(70, 80, 77, 86)
    path = jaw(px, m, n); J[n] = path; mask = head_mask(px, m, path); base = skin_base(px, m); out = {}
    for (x, y) in mask:
        p = px[x, y]; dx = x-CX; a = abs(dx); L = lum(p)
        r = p[0]-p[1]
        if L < 30: out[x, y] = INK; continue
        if abs(y-eye) <= 3 and 4 < a < 19 and not skinish(p):
            k = min(1, 196/max(p[:3])); out[x, y] = tuple(int(c*k) for c in p[:3]); continue
        if eye-13 <= y <= eye-3 and 2 < a < 18.6 and (L < base*.45 or (not skinish(p) and L > 60) or (n[0] == 'g' and p[0]-p[2] < .3*p[0] and L > 70)):
            out[x, y] = (255, 255, 16*(0 if L < 45 else 1 if L < 90 else 2 if L < 130 else 3)); continue
        if n[0] in 'def' and abs(y-mouth) <= 5 and a < 11 and r > .36*p[0]:
            out[x, y] = (16*(0 if L < 55 else 1 if L < 75 else 2), 255, 255); continue
        out[x, y] = (255, 0, 16*skin_tone(p, base))
    if n[0] in 'def':  # freckles are a gene of their own: clear lone darker dots off the cheeks
        for q in [q for q, c in out.items() if c[1:3] == (255, 255) and c[0] < 200 and sum(out.get((q[0]+i, q[1]+j), (0, 0, 0))[1:3] == (255, 255) for i in (-1, 0, 1) for j in (-1, 0, 1)) < 4]:
            out[q] = (255, 0, 16*6)
        for _ in range(4):
            for y in range(eye+4, chin-4):
                for x in range(N):
                    q = out.get((x, y))
                    if not q or q[:2] != (255, 0) or not (3 if y < mouth-9 else 6 if y < mouth-4 else 11) < abs(x-CX) < 21: continue
                    nb = [out.get((x+i, y+j)) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j]
                    lv = sorted(c[2] for c in nb if c and c[:2] == (255, 0))
                    if (len(lv) >= 7 and q[2] < lv[len(lv)//2]) or (len(lv) >= 5 and q[2] <= lv[len(lv)//2]-32): out[x, y] = (255, 0, lv[len(lv)//2])
    if n[0] == 'b':
        out, (top, eye, mouth, chin, ear) = slim(out, m, 4 if n != 'b_widow-3' else 5, [(top+4, eye-13, 6), (eye+7, mouth-3, 4), (mouth+3, chin-1, 2)])
    save('head_'+n, out)
    skull = max(sum(1 for x in range(N) if (x, y) in out) for y in range(top+12, eye-10))
    man['heads'][n] = dict(top=top, eye=eye, mouth=mouth, chin=chin, ear=ear, skull=skull, jaw=sum(1 for x in range(N) if (x, mouth+1) in out))

NECK = {'m': (41, 86), 'f': (48, 79), 's': (50, 77)}  # outline columns of the neck under the chin
def near(q, s, r=1): return any((q[0]+i, q[1]+j) in s for i in range(-r, r+1) for j in range(-r, r+1))
base_im = {k: load(f'heads/{v}.png').load() for k, v in BASE.items()}
for f in sorted(os.listdir(os.path.join(D, 'src', 'parts'))):
    n = f[:-4]; kind, rest = n.split('_', 1); px = load('parts/'+f).load(); out = {}
    if kind == 'cloth':
        b, w = rest.split('_'); m = MARKS[BASE[b]]; path = jaw(px, m, BASE[b]); hm = head_mask(px, m, path); base = skin_base(px, m)
        green = {(x, y) for x in range(N) for y in range(60, N) if is_green(px[x, y]) and lum(px[x, y]) > 22}
        gt = green_tones(px, green)
        for y in range(m[4]+1, N):
            for x in range(1, N-1):
                p = px[x, y]
                if not p[3] or ((x, y) in hm and (x, y) not in green): continue
                if y < m[3]-9 and (x, y) not in green and not near((x, y), green): continue
                if (x, y) in gt: out[x, y] = (0, 255, 16*gt[x, y])
                elif is_red(p): out[x, y] = (16*(0 if p[0] < 170 else 1), 0, 255)
                elif lum(p) < 34: out[x, y] = INK
                elif lum(p) < 95 or (skinish(p) and lum(p) < base*1.25 and p[0]-p[2] > .3*p[0]): out[x, y] = (255, 0, 16*skin_tone(p, base))
                elif abs(x-CX) > 23: out[x, y] = (0, 255, 0)
                else: k = .84; out[x, y] = tuple(int(c*k) for c in p[:3])
        for y in range(m[4], N):  # stretch the frame's cut edge columns
            for x, s in ((0, 1), (N-1, N-2)):
                if (s, y) in out: out[x, y] = out[s, y]
        # behind the jaw: carry the neck up at its own width, outlined, so a smaller jaw shows a neck and not a hole
        nl, nr = NECK[b]
        for x in range(nl, nr+1):
            ys = [y for y in range(m[2]+3, N) if (x, y) in out]
            for y in range(m[2]+3, ys[0] if ys else m[3]): out[x, y] = INK if x in (nl, nr) else (255, 0, 16)
    else:
        b = 'f' if n in ('hair_long','hair_bob','hair_bun','hair_pixie','hair_curlyF','hair_wavy') else 'm'
        ref = base_im[b]; m = MARKS[BASE[b]]
        green = {(x, y) for x in range(N) for y in range(N) if is_green(px[x, y])}
        if b == 'f':  # the olive coat is green too: real key green is far more saturated
            green = {q for q in green if px[q][1] > 2*px[q][2] and px[q][1] > 1.7*px[q][0]}
        gt = green_tones(px, green)
        for q, t in gt.items(): out[q] = (0, 255, 16*t)
        for x in range(N):
            for y in range(N):
                if (x, y) in out: continue
                p, r = px[x, y], ref[x, y]
                if p[3] and lum(p) < 48 and near((x, y), green) and (not r[3] or abs(lum(r)-lum(p)) > 22): out[x, y] = INK
    save(n, out)
json.dump(man, open(os.path.join(D, 'layers', 'manifest.json'), 'w'), indent=1)
print(json.dumps({k: (v['skull'], v['jaw']) for k, v in man['heads'].items()}))
