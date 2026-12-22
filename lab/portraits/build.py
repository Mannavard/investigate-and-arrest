"""Cuts the Pixellab sources (src/) into layers the game can recolour: src/render/portrait/atlas.png + manifest.json.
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
 'g_oldman-0': (20,54,77,90,69), 'g_oldman-3': (21,55,77,90,69),
 # other people redrawn over an approved face (src/redraw.mjs), so size, light and line stay the same
 'k_f2': (22, 55, 74, 86, 67),
 'k_f4': (22, 55, 73, 93, 67),
 'k_f5': (22, 55, 75, 88, 67),
 'k_f6': (22, 55, 75, 88, 67),
 'k_m1': (16, 51, 71, 85, 66),
 'k_m2': (16, 51, 70, 87, 66),
 'k_m3': (18, 52, 69, 94, 68),
 'k_m4': (18, 52, 75, 93, 68),
 'l_f1': (22, 55, 73, 88, 67),
 'l_f2': (22, 55, 76, 87, 67),
 'l_f3': (22, 55, 73, 85, 67),
 'l_f4': (19, 55, 73, 87, 67),
 'l_f5': (22, 55, 73, 88, 67),
 'l_f6': (22, 55, 75, 87, 67),
 'l_f7': (22, 55, 73, 88, 67),
 'l_f8': (22, 55, 73, 88, 67),
 'l_f0': (22, 55, 75, 88, 67),
 'l_m1': (16, 51, 74, 86, 66),
 'l_m2': (16, 51, 72, 85, 66),
 'l_m4': (16, 51, 73, 87, 66),
 'l_m5': (17, 51, 73, 87, 66),
 'l_m6': (18, 52, 72, 89, 68),
 'l_m7': (18, 52, 71, 91, 68),
 'l_m9': (20, 54, 74, 90, 69),
 'l_m0': (19, 54, 73, 90, 69),
}
WOMAN = lambda n: n[0] in 'def' or n[1:3] == '_f'
GREY = {'g_oldman-0', 'g_oldman-3', 'l_f8', 'l_f0', 'l_m9', 'l_m0'}  # drawn with grey brows
JAW = {'k_m3': 25, 'k_m4': 23.5, 'l_m6': 22, 'l_m7': 23}
BASE = {'m': 'a_docker-3', 'f': 'd_barmaid-2', 's': 'c_clerk-0'}

HALF = {'a': 22.5, 'b': 19, 'c': 15.5, 'd': 17, 'e': 17, 'f': 17, 'g': 16.5}  # half width of the jaw at the mouth
def jaw(px, m, who):
    half = JAW.get(who) or HALF.get(who[0]) or sum(1 for x in range(N) if px[x, m[2]-3][3])/2-.5
    """Distance from the mouth to the dark outline of the jaw, by angle: the darkest smooth path, forced through the chin."""
    top, eye, mouth, chin, ear = m
    A = 61; R = range(10, 40); INF = 1e9
    def cost(a, r):
        t = math.pi*a/(A-1); x = round(CX + r*math.cos(t)); y = round(mouth + r*math.sin(t)*1.0)
        if not (0 <= x < N and 0 <= y < N): return 300
        if a == (A-1)//2 and abs(r-(chin-mouth)) > 1: return INF
        h, v = half, chin-mouth; e = 1/math.hypot(math.cos(t)/h, math.sin(t)/v)  # a rounded guess to stay near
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

def flat_tones(px, keep, ch):
    """Tones 0..4 for cloth drawn almost flat: its commonest colour is the plain cloth (3), the rest is measured from it."""
    v = [px[q][ch] for q in keep]; mode = max(set(v), key=v.count)
    return {q: 4 if px[q][ch] > mode*1.06 else 3 if px[q][ch] > mode*.93 else 2 if px[q][ch] > mode*.8 else 1 if px[q][ch] > mode*.6 else 0 for q in keep}

def green_tones(px, keep, n=5):
    v = sorted(px[q][1] for q in keep); lo, hi = v[int(len(v)*.03)], v[int(len(v)*.97)-1]
    if n == 5 and hi-lo < 45: return flat_tones(px, keep, 1)
    return {q: max(0, min(n-1, int((px[q][1]-lo)/max(1, hi-lo+1)*n))) for q in keep}

ATLAS = {}
def save(name, pix):
    im = Image.new('RGBA', (N, N)); p = im.load()
    for (x, y), c in pix.items():
        if 0 <= x < N and 0 <= y < N: p[x, y] = c if len(c) == 4 else (*c, 255)
    ATLAS[name] = im

EYES = {}
# openings measured by hand where the whites mislead: first row, rows, then nearest and farthest column from the middle, left and right
OPEN = {'a_docker-0': (51, 2, (7, 14), (7, 14)), 'a_docker-1': (51, 3, (7, 15), (7, 15)), 'b_widow-0': (62, 2, (8, 15), (9, 16)),
 'b_widow-3': (58, 2, (8, 15), (10, 17)), 'l_f8': (54, 2, (7, 13), (7, 13)), 'l_m1': (49, 3, (6, 14), (5, 13)),
 'l_f7': (54, 2, (6, 13), (7, 14)), 'k_f5': (54, 2, (7, 14), (7, 14))}
def eyes(px, m, base, out, name):
    """Every eye drawn one way. The generator's lids stay; the opening is found by its whites and painted anew:
    a neutral white, an iris of 3-4 px in the genome's colour, a pupil, a glint on the left. Keys (1,2,100+n)."""
    def white(p): return p[3] and p[0]-p[2] < .27*p[0] and lum(p) > max(88, .5*base)
    rep = []
    for side in (0, 1):
        if name in OPEN:
            y0, k, *lr = OPEN[name]; lo, hi = lr[side]; ys = list(range(y0, y0+k))
            rep.append((ys, {y: [lo+(k > 2 and y != ys[1]), hi-(k > 2 and y != ys[1])] for y in ys}, (lo+hi)/2, hi-lo+1)); continue
        X = (lambda d: 63-d) if side == 0 else (lambda d: 64+d)
        rows = {}
        for y in range(m[1]-3, m[1]+4):
            ds = [d for d in range(5, 19) if white(px[X(d), y])]
            if ds: rows[y] = [min(ds), max(ds)]
        # the row with most white leads; keep rows touching it, three at most
        lead = max(rows, key=lambda y: rows[y][1]-rows[y][0]+.1*sum(white(px[X(d), y]) for d in range(5, 19)))
        ys = [lead]
        for step in (-1, 1):
            y = lead+step
            while y in rows and len(ys) < 3: ys.append(y); y += step
        ys.sort(); lo, hi = rows[lead]
        c = (lo+hi)/2
        if len(ys) == 1: ys = [lead-1, lead]
        span = {}
        for y in ys:
            a, b = rows.get(y, [lo+1, hi-1])
            span[y] = [max(lo, min(a, round(c-2))), min(hi, max(b, round(c+2)))]
        rep.append((ys, span, c, hi-lo+1))
    wide = min(e[3] for e in rep)
    for side, (ys, span, c, w) in enumerate(rep):
        n = 4 if wide >= 8 else 3
        i0 = round(c-(n-1)/2)
        for k, y in enumerate(ys):
            for d in range(span[y][0], span[y][1]+1):
                x = 63-d if side == 0 else 64+d; i = d-i0
                if 0 <= i < n:
                    pupil = (i in (1, 2) if n == 4 else i == 1) and (k < len(ys)-1)
                    t = 5 if pupil else 0 if k == 0 else 1
                else: t = 3 if k == 0 else 4
                out[x, y] = (1, 2, 100+t)
        if len(ys) > 2:
            left = min((63-d if side == 0 else 64+d) for d in range(i0, i0+n)); out[left, ys[0]] = (1, 2, 106)
    return [(e[0][0], len(e[0]), e[3], e[2]) for e in rep]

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
            out[x, y] = INK if L < base*.38 else (255, 0, 16*min(3, skin_tone(p, base))); continue
        if eye-13 <= y <= eye-3 and 2 < a < 18.6 and (L < base*.45 or (not skinish(p) and L > 60) or (n in GREY and p[0]-p[2] < .3*p[0] and L > 70)):
            out[x, y] = (255, 255, 16*(0 if L < 45 else 1 if L < 90 else 2 if L < 130 else 3)); continue
        if WOMAN(n) and abs(y-mouth) <= 5 and a < 11 and r > .36*p[0]:
            out[x, y] = (16*(0 if L < 55 else 1 if L < 75 else 2), 255, 255); continue
        out[x, y] = (255, 0, 16*skin_tone(p, base))
    if WOMAN(n):  # freckles are a gene of their own: clear lone darker dots off the cheeks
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
    EYES[n] = eyes(px, m, base, out, n)
    # one lamp for everybody: sockets drawn too light get the shade under the brow they lack
    box = [(x, y) for y in range(eye-6, eye+7) for x in range(N) if 3 < abs(x-CX) < 18 and px[x, y][3]]
    if 1-sum(lum(px[q])/base for q in box)/len(box) < .32:
        for x, y in box:
            c = out.get((x, y))
            if c and c[:2] == (255, 0) and eye-5 <= y <= eye-1 and abs(x-CX) < 17 and c[2] > 48: out[x, y] = (255, 0, c[2]-32 if y >= eye-3 else c[2]-16)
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
    if kind == 'hat':
        # whatever the hat changed above the eyes, less the skin it shades
        b = rest[0]; ref = base_im[b]; m = MARKS[BASE[b]]
        mask = set()
        for x in range(N):
            for y in range(m[1]-1):
                p, q = px[x, y], ref[x, y]
                if not p[3] or (q[3] and sum(abs(p[i]-q[i]) for i in range(3)) < 40): continue
                gold = p[0] > 120 and p[2] < .5*p[0] and p[1] > .6*p[0] and lum(p) > 100 and abs(x-CX) < 9
                if is_green(p) or lum(p) < 60 or gold or (not skinish(p) and y < m[1]-6): mask.add((x, y))
        green = {q for q in mask if is_green(px[q])}; gt = green_tones(px, green)
        low = max(y for _, y in green)
        for q in mask:
            if q in gt: out[q] = (0, 255, 16*gt[q])
            elif q[1] > low+9 or not near(q, mask-{q}): continue
            else: out[q] = INK if lum(px[q]) < 26 else tuple(int(c*.88) for c in px[q][:3])
        side = sorted(max(y for y in range(N) if (x, y) in out) for x in range(N) if 14 < abs(x-CX) < 20)
        man.setdefault('hats', {})[rest] = side[len(side)//2]
    elif kind == 'cloth':
        b, w = rest.split('_'); uniform = w not in ('shirt', 'tee', 'turtle', 'coat', 'tie', 'blouse'); m = MARKS[BASE[b]]; path = jaw(px, m, BASE[b]); hm = head_mask(px, m, path); base = skin_base(px, m)
        green = {(x, y) for x in range(N) for y in range(60, N) if is_green(px[x, y]) and lum(px[x, y]) > 22}
        gt = green_tones(px, green)
        red = {(x, y) for x in range(N) for y in range(60, N) if is_red(px[x, y])} if uniform else set()
        rt = flat_tones(px, red, 0) if red else {}
        for y in range(m[4]+1, N):
            for x in range(1, N-1):
                p = px[x, y]
                if not p[3] or ((x, y) in hm and (x, y) not in green): continue
                if y < m[3]-9 and (x, y) not in green and not near((x, y), green): continue
                if (x, y) in gt: out[x, y] = (0, 255, 16*gt[x, y])
                elif is_red(p): out[x, y] = (16*max(0, rt[x, y]-2) if uniform else 16*( 0 if p[0] < 170 else 1), 0, 255)
                elif lum(p) < 34: out[x, y] = INK
                elif uniform:  # badges, stripes and stethoscopes keep their own colour anywhere; skin only in the neck opening
                    if abs(x-CX) < (14 if w == 'police' else 24) and y < m[3]+26 and p[0]-p[2] > .24*p[0] and p[1] < .86*p[0]: out[x, y] = (255, 0, 16*skin_tone(p, base))
                    elif lum(p) < 95 and y < m[3]+5 and abs(x-CX) < 15 and w not in ('police', 'waiter', 'doctor', 'judge', 'hivis'): out[x, y] = (255, 0, 16*skin_tone(p, base))
                    else: out[x, y] = tuple(int(c*.86) for c in p[:3])
                elif lum(p) < 95 or (skinish(p) and lum(p) < base*1.25 and p[0]-p[2] > .3*p[0]): out[x, y] = (255, 0, 16*skin_tone(p, base))
                elif abs(x-CX) > 23: out[x, y] = (0, 255, 0)
                else: k = .84; out[x, y] = tuple(int(c*k) for c in p[:3])
        for y in range(m[4], N):  # stretch the frame's cut edge columns
            for x, s in ((0, 1), (N-1, N-2)):
                if (s, y) in out: out[x, y] = out[s, y]
        last = max(y for x, y in out)  # some busts were drawn a few rows short of the frame
        solid = lambda y: sum(1 for x in range(N) if out.get((x, y), INK) != INK)
        while solid(last) < 40: last -= 1
        for y in range(last+1, N):
            for x in range(N):
                if (x, last) in out: out[x, y] = out[x, last]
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
# one picture of all the layers, 12 to a row, in the order of manifest.layers
OUT = os.path.join(D, '..', '..', 'src', 'render', 'portrait'); COLS = 12
man['cols'] = COLS; man['layers'] = sorted(ATLAS)
sheet = Image.new('RGBA', (COLS*N, -(-len(ATLAS)//COLS)*N))
for i, name in enumerate(man['layers']): sheet.paste(ATLAS[name], (i % COLS*N, i//COLS*N))
sheet.save(os.path.join(OUT, 'atlas.png'), optimize=True)
json.dump(man, open(os.path.join(OUT, 'manifest.json'), 'w', newline='\n'), indent=1)
print(json.dumps({k: (v['skull'], v['jaw']) for k, v in man['heads'].items()}))
