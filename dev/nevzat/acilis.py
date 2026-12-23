# Açılış animasyonunun verisi: model + dönüşün her açısı için Cycles'ta hesaplanan ışık -> tv/js/nevzat.js
# blender -b --factory-startup -P dev/nevzat/acilis.py -- <proje klasörü>
import sys, os, math, base64, struct, json
KOK = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); sys.argv = ['x', '--', KOK, '64', '16', '--yalniz-model']
exec(compile(open(os.path.join(KOK, 'dev/nevzat/model.py'), encoding='utf8').read(), 'model.py', 'exec'))
YAW, PITCH, ROLL, PIVOT, POZ, SOL = 120, 5, -5, (300, 440, -60), 13, 4
# ışığın hesaplandığı duruşlar: açılıştaki dönüş (arkadan öne 10'ar derece), ardından sola 9'ar derece (saatin yanındaki Nevzat için)
DURUS = [tuple(v * (1 - n / (POZ - 1)) for v in (YAW, PITCH, ROLL)) for n in range(POZ)] + [(-9 * (n + 1), -3 * (n + 1), 0) for n in range(SOL)]
def don(p, k):  # k: (sağa-sola, yukarı-aşağı, yana yatma) derece. tv/js/splash.js ile aynı sıra: Ry, Rx, Rz
    a, b, c = (math.radians(v) for v in k); x, y, z = (p[i] - PIVOT[i] for i in range(3))
    x, z = x * math.cos(a) + z * math.sin(a), -x * math.sin(a) + z * math.cos(a); y, z = y * math.cos(b) - z * math.sin(b), y * math.sin(b) + z * math.cos(b); x, y = x * math.cos(c) - y * math.sin(c), x * math.sin(c) + y * math.cos(c)
    return (x + PIVOT[0], y + PIVOT[1], z + PIVOT[2])
px = lambda v: (v.x * 100 + 332, -v.z * 100 + 258, -v.y * 100)
for v in zemin.data.vertices: v.co.y += 2  # yana dönen başın uzak kulağı zeminin arkasında kalmasın
PARCA = ['zemin', 'govde', 'bas', 'kulakL', 'kulakR', 'bebek0', 'bebek1', 'isilti0', 'isilti1', 'kapak0', 'kapak1']
def parca(n):
    for a, b in [('Zemin', 0), ('Göğüs', 1), ('Sol kulak', 3), ('Kulak tüyü', 3), ('Sağ kulak', 4), ('Kulak saçağı', 4), ('Gözbebeği 0', 5), ('Gözbebeği 1', 6), ('Işıltı 0', 7), ('Işıltı küçük 0', 7), ('Işıltı 1', 8), ('Işıltı küçük 1', 8)]:
        if n.startswith(a): return b
    return 2
def parcala(v, kat):  # yüzü üçgenlere böler; gövde bir kat daha ince ki çenenin gölgesi yumuşak dursun
    L = [[v[0], v[i], v[i + 1]] for i in range(1, len(v) - 1)]; o = lambda a, b: tuple((x + y) / 2 for x, y in zip(a, b))
    for _ in range(kat): L = [t for a, b, c in L for t in ([a, o(a, b), o(a, c)], [o(a, b), b, o(b, c)], [o(a, c), o(b, c), c], [o(a, b), o(b, c), o(a, c)])]
    return L
YON = 1 if (Vector(P(1, 0, 0)) - Vector(P(0, 0, 0))).cross(Vector(P(0, 1, 0)) - Vector(P(0, 0, 0))).dot(Vector(P(0, 0, 1)) - Vector(P(0, 0, 0))) < 0 else -1  # piksel uzayı ile Blender arasında yön aynalanıyor mu
T = []  # parça, köşeler, ikinci konum (zemin: ağırlık merkezi, kapak: kapalı yer), renk, malzeme
kaynak = [o for o in bpy.data.objects if o.type == 'MESH']; random.seed(4)
for o in kaynak:
    orta = None if 'arkası' not in o.name else (300, 318, -20) if o.name.startswith('Baş') else tuple(sum(px(v.co)[k] for v in o.data.vertices[:(len(o.data.vertices) - 1) // 2]) / ((len(o.data.vertices) - 1) // 2) for k in range(3))
    me = o.data; q = parca(o.name); at = me.color_attributes['Renk'].data; V = [px(v.co) for v in me.vertices]
    for f in me.polygons:
        vi, li = list(f.vertices), list(f.loop_indices)
        for t in parcala([V[i] for i in vi], 1 if q == 1 else 0):
            m = [sum(p[k] for p in t) / 3 for k in range(3)]
            if orta:  # arka yüzler dışa baksın, yoksa ışık başın içinden hesaplanır
                u, w = [t[1][k] - t[0][k] for k in range(3)], [t[2][k] - t[0][k] for k in range(3)]; nn = (u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0])
                if -sum(nn[k] * (m[k] - orta[k]) for k in range(3)) * YON < 0: t = [t[0], t[2], t[1]]
            T.append([q, t, [(m[0], m[1], random.uniform(0, .55) + .45 * (1 - (m[1] + 60) / 700))] * 3, tuple(at[li[0]].color), o.data.materials[0], (o.name, f.index), orta])
# göz kapakları: üst çizgiden alt çizgiye iner, kenarında ince koyu çizgi
for n in range(2):
    k = GOZ[n]['k']; zk = lambda x, y, e=GOZ[n]: zgoz(e, x, y, -9)  # göz çizgisinin düzlemi; derinlik sınanmadan, hep üstte çizilir
    def alt(x):  # alt göz çizgisinin x'teki yeri
        ys = [p[1] + (r[1] - p[1]) * (x - p[0]) / (r[0] - p[0]) for p, r in zip(k, k[1:] + k[:1]) if min(p[0], r[0]) - 1e-6 <= x <= max(p[0], r[0]) + 1e-6 and abs(p[0] - r[0]) > 1e-6]
        return max(ys)
    N = 7; x0, x1 = min(p[0] for p in k), max(p[0] for p in k); X = [x0 + (x1 - x0) * i / (N - 1) for i in range(N)]
    def ust(x):
        ys = [p[1] + (r[1] - p[1]) * (x - p[0]) / (r[0] - p[0]) for p, r in zip(k, k[1:] + k[:1]) if min(p[0], r[0]) - 1e-6 <= x <= max(p[0], r[0]) + 1e-6 and abs(p[0] - r[0]) > 1e-6]
        return min(ys)
    for i in range(N - 1):
        for r0, r1, renk in [(0, .5, '#efe6df'), (.5, 1, '#e6dbd3'), (1, 1.07, '#4a362d')]:
            q = [(X[i], r0), (X[i + 1], r0), (X[i + 1], r1), (X[i], r1)]; acik = [(x, ust(x), zk(x, ust(x))) for x, r in q]; kap = [(x, ust(x) + (alt(x) - ust(x)) * r * .97, 0) for x, r in q]; c = lin(renk, j(.05))
            for t in ((0, 3, 2), (0, 2, 1)): T.append([9 + n, [acik[w] for w in t], [kap[w] for w in t], c, TUY, (9 + n, len(T)), None])
T.sort(key=lambda t: t[0])
# ışık: her üçgenin biraz içinden ölçen, ışığa engel olmayan bir kopya
for o in kaynak: o.hide_render = parca(o.name) >= 5
ILK = {o: [px(v.co) for v in o.data.vertices] for o in kaynak}; MAT = [TUY, CAM, ISIK, ZEMIN]; IC = .3
me = bpy.data.meshes.new('Ölçü'); me.from_pydata([(0, 0, 0)] * (3 * len(T)), [], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(T))]); vk = bpy.data.objects.new('Ölçü', me); bpy.context.collection.objects.link(vk)
for m in MAT: me.materials.append(m)
rk = me.color_attributes.new('Renk', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.new('Isik', 'FLOAT_COLOR', 'CORNER')
for i, t in enumerate(T):
    me.polygons[i].material_index = MAT.index(t[4])
    for l in range(3): me.color_attributes['Renk'].data[3 * i + l].color = t[3]
for w in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_shadow', 'visible_transmission'): setattr(vk, w, False)
bpy.ops.object.select_all(action='DESELECT'); vk.select_set(True); bpy.context.view_layer.objects.active = vk; sc.cycles.samples = 224; sc.cycles.use_denoising = False
srgb = lambda v: 0 if v <= 0 else min(255, round(255 * (12.92 * v if v <= .0031308 else 1.055 * v ** (1 / 2.4) - .055)))
SATIR = []; TABAN = [.45, .55, .32, .32, .32] + [0] * 6  # en koyu gölge: kendi renginin bu kadarı
for k in DURUS:
    for o in kaynak:
        if parca(o.name) >= 2:
            for v, p in zip(o.data.vertices, ILK[o]): v.co = P(*don(p, k))
            o.data.update()
    for i, t in enumerate(T):
        co = [Vector(P(*(don(p, k) if t[0] >= 2 else p))) for p in (t[2] if t[0] >= 9 else t[1])]
        if t[0] >= 9: co = [Vector(P(*don((p[0], p[1], r[2] + 32), k))) for p, r in zip(t[2], t[1])]
        m = (co[0] + co[1] + co[2]) / 3; nr = (co[1] - co[0]).cross(co[2] - co[0]); nr = nr.normalized() if nr.length > 1e-9 else Vector((0, -1, 0)); dis = m - Vector(P(*don(t[6], k))) if t[6] else Vector((0, -1, 0)); nr = -nr if (t[6] or t[0] < 2) and nr.dot(dis) < 0 else nr
        for l in range(3): me.vertices[3 * i + l].co = co[l].lerp(m, IC) + nr * .004
    me.update(); me.color_attributes.active_color = me.color_attributes['Isik']; bpy.ops.object.bake(type='COMBINED', target='VERTEX_COLORS')
    d = me.color_attributes['Isik'].data; satir = bytearray(); ham, ort = [], {}
    for i in range(len(T)):
        c = [d[3 * i + l].color for l in range(3)]
        for l in range(3):
            w = []
            for q in range(3): o3 = (c[0][q] + c[1][q] + c[2][q]) / 3; w.append(max(T[i][3][q] * TABAN[T[i][0]], o3 * .6, min(o3 * 1.5, o3 + (c[l][q] - o3) / (1 - IC))))
            a = (T[i][5], tuple(round(v, 1) for v in T[i][1][l])); ham.append((a, w)); s0 = ort.setdefault(a, [0, 0, 0, 0]); s0[3] += 1
            for q in range(3): s0[q] += w[q]
    for a, w in ham: satir += bytes(srgb(ort[a][q] / ort[a][3]) for q in range(3))
    SATIR.append(satir)
for i, t in enumerate(T):  # gözbebeği yandan bakışta camı yansıtıp beyazlamasın: hep önden görünen rengi
    if t[0] in (5, 6):
        for r in SATIR: r[9 * i:9 * i + 9] = SATIR[POZ - 1][9 * i:9 * i + 9]
RENK = b''.join(bytes(r) for r in SATIR)
s16 = lambda v: max(-32767, min(32767, round(v))); YER = b''.join(struct.pack('<6h', *[s16(v * 10) for v in p], s16(b[0] * 10), s16(b[1] * 10), s16(b[2] * 1000)) for t in T for p, b in zip(t[1], t[2]))
say = [sum(1 for t in T if t[0] == i) * 3 for i in range(len(PARCA))]
veri = dict(parts=say, poses=POZ + SOL, front=POZ - 1, left=9, turn=[YAW, PITCH, ROLL], pivot=PIVOT, eyes=[[round(e['c'][0], 1), round(e['c'][1], 1), round(zgoz(e, *e['c']), 1), round(e['d'][3], 3), round(e['d'][4], 3)] for e in GOZ])
open(os.path.join(KOK, 'tv/js/nevzat.js'), 'w', encoding='utf8', newline='\n').write("'use strict';\n/* Nevzat'ın üç boyutlu modeli. dev/nevzat/acilis.py yazar, elle değiştirme. */\nS.nevzat = " + json.dumps(veri)[:-1] + ', "pos": "' + base64.b64encode(YER).decode() + '", "col": "' + base64.b64encode(RENK).decode() + '"};\n')
print('AÇILIŞ', len(T), 'üçgen', dict(zip(PARCA, say)), sc.cycles.device)
