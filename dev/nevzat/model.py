# Low poly Nevzat.  blender -b --factory-startup -P dev/nevzat/model.py -- <çıktı klasörü> [genişlik] [örnek]
# Noktalar fotoğraftaki piksel yerleri (x sağa, y aşağı); derinlik z izleyene doğru. Desen sınırları yüzey kenarı olur.
import bpy, sys, math, random, os
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
arg = sys.argv[sys.argv.index('--') + 1:]; OUT = os.path.abspath(arg[0]); W = int(arg[1]) if len(arg) > 1 else 768; SAMP = int(arg[2]) if len(arg) > 2 else 48
random.seed(11)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()

def lin(h, k=1.0):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [min(1, max(0, (v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) * k)) for v in c] + [1]
def mix(a, b, t): return [a[i] * (1 - t) + b[i] * t for i in range(3)] + [1]
def inside(p, poly):
    x, y = p; c = False; j = len(poly) - 1
    for i in range(len(poly)):
        (xi, yi), (xj, yj) = poly[i], poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: c = not c
        j = i
    return c
def g(x, y, cx, cy, sx, sy): return math.exp(-((x - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)
def P(x, y, z): return ((x - 332) / 100, -z / 100, -(y - 258) / 100)

def mat(name, rough=.8, spec=.25, glow=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; b = n.get('Principled BSDF'); a = n.new('ShaderNodeVertexColor'); a.layer_name = 'Renk'
    m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
    if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = spec
    if glow: m.node_tree.links.new(a.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = glow
    return m
TUY, CAM, ISIK, ZEMIN = mat('Tüy'), mat('Göz', .3, .5), mat('Işıltı', .4, 0, 1), mat('Zemin', .9, .1)

def mesh(name, verts, faces, cols, m):
    me = bpy.data.meshes.new(name); me.from_pydata([P(*v) for v in verts], [], faces); a = me.color_attributes.new('Renk', 'FLOAT_COLOR', 'CORNER')
    for f in me.polygons:
        f.use_smooth = False
        for l in f.loop_indices: a.data[l].color = cols[f.index]
    me.materials.append(m); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def yuzey(name, outline, regions, pts, zf, colf, m=TUY, yer=None):
    """outline: dış sınır; regions: [(ad, çokgen)] önce yazılan üstte; pts: ara noktalar. yer: düz çizimi yüzeye taşıyan işlev. Üçgenlere böler, her yüzü bölgesine göre boyar."""
    V, idx, E = [], {}, []
    def v(p):
        k = (round(p[0], 1), round(p[1], 1))
        if k not in idx: idx[k] = len(V); V.append(k)
        return idx[k]
    for poly in [outline] + [r[1] for r in regions]:
        ids = [v(p) for p in poly]; E += [(ids[i], ids[(i + 1) % len(ids)]) for i in range(len(ids))]
    for p in pts: v(p)
    vo, _, fo, *_ = delaunay_2d_cdt([Vector(p) for p in V], list({tuple(sorted(e)) for e in E if e[0] != e[1]}), [], 0, 1e-4)
    vs = [yer(p.x, p.y) if yer else (p.x, p.y, zf(p.x, p.y)) for p in vo]; faces, cols = [], []
    for f in fo:
        c = (sum(vo[i].x for i in f) / 3, sum(vo[i].y for i in f) / 3)
        if not inside(c, outline): continue
        a, b, d = (vo[i] for i in f); f = list(f) if (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x) < 0 else list(f)[::-1]
        r = next((n for n, q in regions if inside(c, q)), ''); faces.append(f); cols.append(colf(r, *c))
    return mesh(name, vs, faces, cols, m)
j = lambda k=.07: 1 + random.uniform(-k, k)

# ---------- yüz ----------
foto = lambda p: [((x - 600) * .5756 + 217, (y - 752) * .5756 + 297) for x, y in p]
GOZ = [dict(k=foto([(539,729),(574,702),(600,699),(643,721),(657,745),(662,772),(653,813),(622,808),(573,795),(553,776)]), c=foto([(600,752)])[0], h=foto([(607,734)])[0], ic=6),
       dict(k=foto([(799,843),(804,820),(824,766),(845,749),(870,740),(918,751),(949,779),(921,824),(874,845),(829,835)]), c=foto([(872,790)])[0], h=foto([(879,772)])[0], ic=0)]
S = [(150,190),(205,158),(262,154),(300,159),(318,165),(375,178),(430,180),(466,214),(475,264),(472,322),(465,385),(440,430),(395,458),(340,474),(284,481),(225,473),(172,449),(138,405),(128,350),(134,298),(135,245)]
kose = GOZ[1]['k'][6]
GL = [S[3],(283,184),(246,200),(228,222),(198,262),(172,294),S[19],S[20],S[0],S[1],S[2]]
GR = [S[4],(334,190),(348,222),(374,238),(402,252),(420,276),kose,(404,346),(424,364),(448,374),S[10],S[9],S[8],S[7],S[6],S[5]]
BENEK = [(236,244),(262,224),(285,226),(286,241),(270,270),(261,280),(244,264)]
BURUN = [(248,397),(283,404),(321,403),(299,418),(284,430),(268,417)]
BIYIKL = [(253,344),(256,372),(248,397),(268,417),(284,430),(274,437),(238,436),(210,419),(200,386),(225,364)]
BIYIKR = [(321,403),(319,386),(341,410),(344,424),(318,437),(294,437),(284,430),(299,418)]
KEMER = [(262,350),(283,336),(302,338),(315,362),(319,386),(321,403),(283,404),(248,397),(256,372)]
ARA = [(305,200),(314,238),(302,272),(290,306),(322,286),(324,322),(300,318),(268,300),
       (160,335),(168,372),(158,408),(200,342),(185,425),(208,450),(246,458),(222,345),(182,395),
       (345,368),(378,372),(362,404),(398,396),(432,402),(384,432),(346,450),(366,385),
       (170,215),(204,196),(238,176),(165,255),(192,236),(362,200),(398,214),(438,214),(424,246),(452,290),(440,328),(448,250),(440,356),(284,448),(262,456),(306,456)]
def zyuz(x, y):
    r = min(1, math.hypot((x - 300) / 180, (y - 320) / 172)); z = 118 * (1 - r ** 2.5) ** .62
    z += 46 * g(x, y, 282, 418, 58, 40) + 16 * g(x, y, 284, 404, 26, 16) + 24 * g(x, y, 297 - (y - 300) * .1, 330, 22, 70)
    z += 12 * g(x, y, 178, 392, 40, 36) + 12 * g(x, y, 398, 402, 42, 36) + 14 * g(x, y, 284, 458, 26, 14)
    z -= 17 * g(x, y, 217, 300, 34, 30) + 17 * g(x, y, 373, 322, 34, 30)
    return z + 9 * g(x, y, 205, 245, 40, 18) + 9 * g(x, y, 392, 268, 40, 18)
random.seed(5); GURULTU = {}
def zy(x, y):
    k = (round(x), round(y)); GURULTU.setdefault(k, random.uniform(-3.2, 3.2)); return zyuz(x, y) + GURULTU[k]
TURUNCU, KOYU, BEYAZ, KREM = lin('#d58a48'), lin('#b5642e'), lin('#eee8e2'), lin('#cfa066')
def ryuz(r, x, y):
    if r[:3] == 'goz': return lin('#4a362d')
    if r in ('gl', 'gr'): return [v * j(.09) for v in mix(TURUNCU, KOYU, min(1, max(0, (y - 170) / 230)))[:3]] + [1]
    if r == 'benek': return lin('#c07a3e', j())
    if r == 'bl': return [v * j() for v in mix(lin('#ab6230'), KREM, min(1, max(0, (y - 375) / 50)))[:3]] + [1]
    if r == 'br': return lin('#c48f52', j())
    if r == 'burun': return lin('#ee9d91' if y < 411 else '#d67d72', j(.04))
    if r == 'kemer': return lin('#f6d3ca', j(.02))
    return [v * j(.045) for v in BEYAZ[:3]] + [1]
yuzey('Yüz', S, [('goz0', GOZ[0]['k']), ('goz1', GOZ[1]['k']), ('burun', BURUN), ('bl', BIYIKL), ('br', BIYIKR), ('kemer', KEMER), ('benek', BENEK), ('gl', GL), ('gr', GR)], ARA, zy, ryuz)

# ---------- gözler ----------
def isin(c, a, poly):
    best = 1e9; dx, dy = math.cos(a), math.sin(a)
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[(i + 1) % len(poly)]; ex, ey = x2 - x1, y2 - y1; d = dx * ey - dy * ex
        if abs(d) < 1e-9: continue
        t = ((x1 - c[0]) * ey - (y1 - c[1]) * ex) / d; u = ((x1 - c[0]) * dy - (y1 - c[1]) * dx) / d
        if t > 0 and -1e-6 <= u <= 1 + 1e-6: best = min(best, t)
    return best
def duzlem(k):  # göz çizgisine en iyi oturan düzlem: yandan bakınca göz yüzden kopmasın
    n = len(k); mx, my, mz = (sum(v) / n for v in zip(*[(x, y, zyuz(x, y)) for x, y in k])); a = b = c = d = e = 0
    for x, y in k: u, w, z = x - mx, y - my, zyuz(x, y) - mz; a += u * u; b += u * w; c += w * w; d += u * z; e += w * z
    q = a * c - b * b; return mx, my, mz + 11, (d * c - e * b) / q, (e * a - d * b) / q
for e in GOZ: e['d'] = duzlem(e['k']); print('GÖZ DÜZLEMİ', [round(v, 2) for v in e['d']])
def zgoz(e, x, y, dz=0): mx, my, mz, u, w = e['d']; return mz + u * (x - mx) + w * (y - my) + dz
for n, e in enumerate(GOZ):
    c = e['c']; zq = lambda x, y, dz=0, e=e: (x, y, zgoz(e, x, y, dz))
    def halka(r, k, dz, m0, pay): return [zq(c[0] + math.cos(a) * q, c[1] + math.sin(a) * q, dz) for a in [2 * math.pi * (i + m0) / k for i in range(k)] for q in [min(r, isin(c, a, e['k']) - pay)]]
    K = 12; iris = halka(32, K, 0, .5, 2.6); mesh('İris %d' % n, iris + [zq(*c, 3)], [(i, K, (i + 1) % K) for i in range(K)], [lin('#8f9447' if math.sin(2 * math.pi * (i + 1) / K) < -.2 else '#d9d27c' if math.sin(2 * math.pi * (i + 1) / K) > .4 else '#b3b05c', j(.08)) for i in range(K)], TUY)
    K = 10; dis, ic = halka(26, K, 5, 0, 4.4), [zq(c[0] + math.cos(2 * math.pi * (i + .5) / K) * 13, c[1] + math.sin(2 * math.pi * (i + .5) / K) * 13, 14) for i in range(K)]
    F = [(i, K + i, (i + 1) % K) for i in range(K)] + [((i + 1) % K, K + i, K + (i + 1) % K) for i in range(K)] + [tuple(K + K - 1 - i for i in range(K))]
    mesh('Gözbebeği %d' % n, dis + ic, F, [lin('#0b1216' if f[0] % 2 else '#121d24') for f in F], CAM)
    hx, hy = e['h']; mesh('Işıltı %d' % n, [zq(hx - 7, hy + 1, 18), zq(hx - 1, hy - 7, 18), zq(hx + 7, hy - 2, 18), zq(hx + 3, hy + 6, 18)], [(0, 3, 2, 1)], [lin('#ffffff')], ISIK).visible_shadow = False
    mesh('Işıltı küçük %d' % n, [zq(hx - 11, hy + 11, 18), zq(hx - 8, hy + 8, 18), zq(hx - 6, hy + 12, 18)], [(0, 2, 1)], [lin('#c9dbe6')], ISIK).visible_shadow = False
    k = e['k']; q = e['ic']; a, p, b = k[(q - 1) % len(k)], k[q], k[(q + 1) % len(k)]; t = lambda s, f: (p[0] + (s[0] - p[0]) * f, p[1] + (s[1] - p[1]) * f)
    tri = [t(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), .1), t(a, .85), t(b, .85)]; mesh('Gözyaşı kesesi %d' % n, [(*w, max(zgoz(e, *w, -6), zyuz(*w) + 7)) for w in tri], [(0, 1, 2) if (tri[1][0]-tri[0][0])*(tri[2][1]-tri[0][1])-(tri[1][1]-tri[0][1])*(tri[2][0]-tri[0][0]) < 0 else (0, 2, 1)], [lin('#c79a94')], TUY).visible_shadow = False

# ---------- kulaklar ----------
KL = [(94,53),(90,82),(105,122),(119,178),(130,230),(136,272),(182,278),(248,206),(228,153),(196,133),(165,98),(128,65)]
KLI = [(99,67),(98,84),(113,128),(127,180),(139,226),(176,222),(203,176),(180,130),(150,95),(121,72)]
EGL, EGR = lambda x: -.5 * (248 - x), lambda x: -.5 * (x - 410)  # kulağın dış kenarı geride: ağzı öne değil, öne ve dışa bakar
KN = {}  # aynı noktaya hep aynı pürüz: kulağın önü ile arkası kenarda birleşsin
def pur(x, y): return KN.setdefault((round(x), round(y)), random.uniform(-3, 3))
def zkl(x, y):
    z = EGL(x) - 6 + 30 * min(1, max(0, (y - 53) / 190))
    return z - 34 * min(1, max(0, (y - 60) / 100)) * (inside((x, y), KLI) and (x, y) not in KLI) + pur(x, y)
pembe = lambda x, y, a, b, t: [v * j(.06) for v in mix(lin(a), lin(b), t)[:3]] + [1]
yuzey('Sol kulak', KL, [('ic', KLI)], [(118,100),(134,138),(150,172),(156,204)], zkl, lambda r, x, y: pembe(x, y, '#f7b5a6', '#dd8877', min(1, max(0, (x - 100) / 95))) if r == 'ic' else lin('#cf7c3a', j()))
for (x, y), (u, v), w in [((206,184),(150,132),13), ((200,204),(144,166),12), ((194,222),(140,204),10)]:
    mesh('Kulak tüyü', [(x, y - w, 36 + EGL(x)), (x - 2, y + w, 34 + EGL(x)), (u, v, 4 + EGL(u)), ((x + u) / 2, (y + v) / 2, 34 + EGL((x + u) / 2))], [(0, 3, 1), (0, 2, 3), (3, 2, 1)], [lin('#f6e3d8', j(.05)) for _ in range(3)], TUY)
KR = [(410,190),(452,177),(484,159),(530,149),(577,143),(562,170),(536,190),(515,215),(494,246),(470,280),(420,262)]
KRI = [(452,190),(492,170),(536,157),(568,149),(550,168),(526,186),(499,200),(470,212)]
KRA = [(470,212),(499,200),(526,186),(550,168),(568,149),(577,143),(562,170),(536,190),(515,215),(494,246),(470,280)]
def zkr(x, y): return EGR(x) - 2 + 26 * min(1, max(0, (577 - x) / 130)) - (26 * min(1, max(0, (577 - x) / 110)) if inside((x, y), KRI) and (x, y) not in KRI else 0) + pur(x, y)
yuzey('Sağ kulak', KR, [('ic', KRI), ('alt', KRA)], [(500,184),(530,171),(478,198),(492,226)], zkr, lambda r, x, y: pembe(x, y, '#e39a88', '#f7b5a6', min(1, max(0, (x - 450) / 110))) if r == 'ic' else lin('#fdf3ea', j(.03)) if r == 'alt' else lin('#d07d3b', j()))
for (ax, ay), (bx, by), (u, v) in [((566,164),(538,189),(545,197)), ((545,182),(514,216),(526,228)), ((522,206),(497,242),(506,262)), ((502,232),(474,276),(484,296))]:
    m = ((ax + bx) / 2 - 4, (ay + by) / 2 - 5); mesh('Kulak saçağı', [(ax, ay, 4 + EGR(ax)), (bx, by, 10 + EGR(bx)), (u, v, 4 + EGR(u)), (*m, 20 + EGR(m[0]))], [(0, 3, 2), (3, 1, 2), (0, 1, 3)], [lin('#f4ece4', j(.05)) for _ in range(3)], TUY)

# ---------- göğüs ----------
G = [(150,380),(140,430),(134,478),(120,545),(100,660),(620,660),(566,575),(518,522),(482,474),(462,420),(452,380)]
random.seed(9); gp = [(x + random.uniform(-15, 15), y + random.uniform(-13, 13)) for y in range(470, 650, 44) for x in range(165, 540, 58)]
zg = lambda x, y: -78 + 84 * max(0, 1 - ((x - 300 - (y - 440) * .12) / (178 + (y - 400) * .32)) ** 2) ** .55 + 26 * g(x, y, 290, 580, 90, 80) + random.uniform(-5, 5)
yuzey('Göğüs', G, [], [p for p in gp if inside(p, G)], zg, lambda r, x, y: lin('#f7f4f6', j(.025)))

# ---------- ağız ve bıyıklar ----------
def cizgi(name, pts, w, col, m, dz=0, uc=False):
    V, F = [], []
    for i, p in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]; d = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; k = w * (1 - i / (len(pts) - 1) * .85 if uc else 1); nx, ny = -(b[1] - a[1]) / d * k, (b[0] - a[0]) / d * k; z = p[2] if len(p) > 2 else zyuz(*p[:2]) + dz
        V += [(p[0] + nx, p[1] + ny, z), (p[0], p[1], z + k), (p[0] - nx, p[1] - ny, z)]
    for i in range(len(pts) - 1): q = 3 * i; F += [(q, q + 1, q + 4, q + 3), (q + 1, q + 2, q + 5, q + 4)]
    o = mesh(name, V, F, [lin(col)] * len(F), m); return o
cizgi('Ağız', [(283,430),(283,442)], 2.2, '#6b433a', TUY, 9); cizgi('Ağız sol', [(284,441),(273,446),(258,442)], 2, '#6b433a', TUY, 9); cizgi('Ağız sağ', [(282,441),(294,446),(309,442)], 2, '#6b433a', TUY, 9)
for x, y, u, v in [(261,403,268,410),(309,404,302,410)]: cizgi('Burun deliği', [(x, y), (u, v)], 2.4, '#7a2f2b', TUY, 7)
for a in [[(206,404),(150,384),(92,381),(44,396)],[(204,414),(146,402),(88,408),(36,432)],[(206,424),(150,426),(96,446),(52,478)],[(214,432),(166,446),(124,474),(94,508)],[(350,412),(406,402),(462,408),(520,430)],[(350,421),(408,424),(464,444),(512,474)],[(345,430),(392,446),(430,474),(458,508)]]:
    n = len(a); cizgi('Bıyık', [(x, y, zyuz(*a[0]) + 4 + (0, 16, 18, 6)[i]) for i, (x, y) in enumerate(a)], 1.6, '#ffffff', ISIK, 0, True)

# ---------- zemin ----------
random.seed(3); zp = [(x + random.uniform(-26, 26), y + random.uniform(-26, 26)) for y in range(-220, 780, 86) for x in range(-160, 860, 92)]
ZK = [(-240,-300),(920,-300),(920,860),(-240,860)]
def rz(r, x, y):
    t = min(1, max(0, ((x - 40) + (y + 20)) / 1080)); c = mix(lin('#6fd0ff'), lin('#2f7bf2'), min(1, t * 2)) if t < .5 else mix(lin('#2f7bf2'), lin('#2a3dc2'), t * 2 - 1); c = mix(c, lin('#c4ecff'), .42 * g(x, y, 330, 190, 210, 190)); return [v * j(.07) for v in c[:3]] + [1]
zemin = yuzey('Zemin', ZK, [], zp, lambda x, y: -190 + random.uniform(-16, 16), rz, ZEMIN)

# ---------- başın ve kulakların arkası (önden görünmez; baş dönünce gerekir) ----------
# Arka yüz açılıp düzleştirilmiş çizilir: ortası ensenin üstü (MX, MY), kenarı yüzün dış çizgisi S. Desen fotoğraflardan:
# sağ kulağının (resimde sol) arkasındaki turuncu enseye iner; sol kulağının arkası hemen beyazdır, orada ince bir çizgi vardır.
random.seed(21); MX, MY = 300, 318; ARKA = [(0, -186, 0), (.25, -172, .4), (.5, -134, .76), (.75, -72, .97), (1, 0, 1)]; ARKAZ = {}  # açılmış uzaklık, derinlik, yarıçap
def q(i, r):  # S'nin i. noktası yönünde, kenara uzaklığı r olan yer
    n = len(S); a, b, t = S[int(i) % n], S[(int(i) + 1) % n], i % 1; return (MX + (a[0] + (b[0] - a[0]) * t - MX) * r, MY + (a[1] + (b[1] - a[1]) * t - MY) * r)
def arkayer(x, y):
    d = math.hypot(x - MX, y - MY)
    if d < 1: return (MX, MY, ARKA[0][1])
    r = d / isin((MX, MY), math.atan2(y - MY, x - MX), S)
    if r > .99: return (x, y, zy(x, y))
    (r0, z0, k0), (r1, z1, k1) = next((u, w) for u, w in zip(ARKA, ARKA[1:]) if w[0] >= r); t = (r - r0) / (r1 - r0); k = (k0 + (k1 - k0) * t) / r
    z = ARKAZ.setdefault((round(x), round(y)), z0 + (z1 - z0) * t + random.uniform(-4, 4)); return (MX + (x - MX) * k, MY + (y - MY) * k, z)
ENSE = [S[3], S[2], S[1], S[0], q(20.4, .97), q(20.1, .86), q(19.6, .8), q(18.9, .74), q(18.3, .62), (232, 354), (270, 346), (288, 306), (297, 262), (312, 232), (318, 200), (311, 180)]
TEPE = [S[4], S[5], S[6], q(6.6, .95), q(6.3, .82), q(5.6, .75), q(5, .7), (330, 226), (312, 232), (318, 200), (311, 180)]
YANL = [S[0], S[20], S[19], q(18.7, .93), q(19.5, .9), q(20.4, .97)]
YANR = [S[6], S[7], S[8], S[9], S[10], q(10, .9), q(9.5, .79), q(8.7, .76), q(8.1, .84), q(7.3, .93), q(6.6, .95)]
CIZIK = [q(7.5, .72), q(7.8, .77), q(8.6, .7), q(8.6, .64)]
kenar = [p for K in (ENSE, TEPE, YANL, YANR, CIZIK) for p in K]
ap = [(x + random.uniform(-4, 4), y + random.uniform(-4, 4)) for h, r in enumerate((.86, .66, .45, .22)) for i in range(0, len(S), 1 if r > .4 else 3) for x, y in [q(i + .5 * (h % 2), r)]] + [(MX, MY)]
ap = [p for p in ap if min(math.dist(p, w) for w in kenar) > 13]
def rarka(r, x, y):
    if not r: return [v * j(.045) for v in BEYAZ[:3]] + [1]
    if r == 'cizik': return lin('#c98a4e', j())
    return [v * j(.09) for v in mix(TURUNCU, KOYU, min(1, max(0, .25 + (y - 170) / 200)))[:3]] + [1]
yuzey('Baş arkası', S, [('cizik', CIZIK), ('ense', ENSE), ('tepe', TEPE), ('yanl', YANL), ('yanr', YANR)], ap, None, rarka, yer=arkayer)
for ad, K, zk, uc in [('Sol kulak arkası', KL, zkl, 53), ('Sağ kulak arkası', KR, zkr, 143)]:
    c = (sum(p[0] for p in K) / len(K), sum(p[1] for p in K) / len(K)); n = len(K); V = [(x, y, zk(x, y)) for x, y in K] + [(c[0] + (x - c[0]) * .84, c[1] + (y - c[1]) * .84, zk(x, y) - 8 - 40 * min(1, max(0, (math.dist((x, y), min(K, key=lambda w: w[1] - (w[0] if ad[1] == 'a' else 0))) - 8) / 110))) for x, y in K] + [(*c, zk(*c) - 22)]
    V[2 * n] = (*c, sum(v[2] for v in V[n:2 * n]) / n - 10)
    F = [f for i in range(n) for w in [(i + 1) % n] for f in ((i, n + i, w), (w, n + i, n + w), (n + i, 2 * n, n + w))]
    mesh(ad, V, F, [[v * j(.06) for v in mix(lin('#cf9068'), lin('#b5662f'), min(1, max(0, (sum(V[i][1] for i in f) / 3 - uc - 15) / 110)))[:3]] + [1] for f in F], TUY)

# ---------- ense (baş yana dönünce arkasında kalan boyun) ----------
random.seed(13); BOYUN = [(150,380),(158,318),(192,262),(250,232),(320,228),(388,246),(436,292),(458,352),(462,420),(482,474),(518,522),(120,545),(134,478),(140,430)]
bp = [p for p in [(x + random.uniform(-12, 12), y + random.uniform(-12, 12)) for y in range(275, 540, 52) for x in range(170, 500, 60)] if inside(p, BOYUN) and min(math.dist(p, w) for w in BOYUN) > 20]
yuzey('Göğüs ense', BOYUN, [], bp, lambda x, y: -176 + 74 * max(0, 1 - ((x - 304) / 190) ** 2) ** .5 * min(1, max(0, (y - 232) / 190)) + random.uniform(-4, 4), lambda r, x, y: lin('#f3eff0', j(.03)))

# ---------- ışık, kamera, çekim ----------
def isik(name, loc, size, power, col):
    l = bpy.data.lights.new(name, 'AREA'); l.size = size; l.energy = power; l.color = col; o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_euler = (Vector((0, 0, -.6)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
isik('Ana', (-4.6, -7.5, 6.2), 2.0, 590, (1, .94, .86)); isik('Dolgu', (6.5, -6, .5), 4, 210, (.86, .9, 1)); isik('Arka', (3.5, .6, 5.5), 2, 160, (.8, .92, 1))
sc = bpy.context.scene; wd = sc.world or bpy.data.worlds.new('Dünya'); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes.get('Background'); bg.inputs[0].default_value = (.78, .86, 1, 1); bg.inputs[1].default_value = .5
cam = bpy.data.cameras.new('Kamera'); cam.type = 'ORTHO'; co = bpy.data.objects.new('Kamera', cam); co.rotation_euler = (math.pi / 2, 0, 0); bpy.context.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMP; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    if any(d.use for d in pr.devices): sc.cycles.device = 'GPU'
except Exception as e: print('GPU yok', e)
def cek(ad, x, y, w, h, pw):
    cam.ortho_scale = max(w, h) / 100; co.location = P(x + w / 2, y + h / 2, 900); sc.render.resolution_x = pw; sc.render.resolution_y = round(pw * h / w); sc.render.filepath = os.path.join(OUT, ad); bpy.ops.render.render(write_still=True)
print('ÜÇGEN', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH' and o != zemin), sc.cycles.device)
if '--yalniz-model' not in arg: cek('poly.png', 46, 22, 572, 472.6, W)
if '--kare' in arg: cek('poly-kare.png', 50, -18, 552, 552, W)
if '--blend' in arg: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'nevzat.blend'))
