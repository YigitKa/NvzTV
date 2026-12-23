# Nevzat logosu. Noktalar fotoğraftaki yerleriyle aynı koordinatta: desen, bakış ve yüz oranları korunur.
import random, math, subprocess, sys, os
random.seed(7)
def smooth(p, closed=True, n=10):
    out=[]; m=len(p)
    for i in range(m if closed else m-1):
        a,b,c,d=(p[(i+k)%m] if closed else p[max(0,min(m-1,i+k))] for k in (-1,0,1,2))
        for j in range(n):
            t=j/n; out.append(tuple(.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t**3) for k in (0,1)))
    if not closed: out.append(p[-1])
    return out
def path(pts, closed=True): return 'M'+'L'.join('%.1f %.1f'%q for q in pts)+('Z' if closed else '')
def area(p): return sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p)))/2
def fur(p, size, step, flow, only=None, wild=.5):
    """Kenarı tüy tüy yapar. flow: tüyün yattığı yön; only(x,y): tüylü olacak kısımlar."""
    s=smooth(p); sg=1 if area(s)>0 else -1; out=[]; acc=0; m=len(s)
    for i in range(m):
        a,b=s[i],s[(i+1)%m]; out.append(a); L=math.dist(a,b); acc+=L
        if acc>=step*random.uniform(.6,1.4):
            acc=0
            if only and not only(*a): continue
            nx,ny=(b[1]-a[1])/(L or 1)*sg,-(b[0]-a[0])/(L or 1)*sg; f=flow(*a) if callable(flow) else flow
            k=size*random.uniform(1-wild,1+wild); dx,dy=nx+f[0],ny+f[1]; q=math.hypot(dx,dy) or 1
            if nx*dx+ny*dy>0: out.append((a[0]+dx/q*k,a[1]+dy/q*k))
    return path(out)
def el(d, fill, more=''): return '<path d="%s" fill="%s" %s/>'%(d,fill,more)
def hairs(rows, color, w, op=1): return '<g fill="none" stroke="%s" stroke-linecap="round" opacity="%s">'%(color,op)+''.join('<path d="M%s" stroke-width="%s"/>'%(r,w) for r in rows)+'</g>'
def strokes(n, inside, flow, size, colors, w):
    out=[]; k=0
    while k<n:
        x,y=random.uniform(85,580),random.uniform(50,560)
        if not inside(x,y): continue
        k+=1; f=flow(x,y); q=math.hypot(*f) or 1; l=size*random.uniform(.6,1.3); a=random.uniform(-.25,.25); fx,fy=(f[0]*math.cos(a)-f[1]*math.sin(a))/q,(f[0]*math.sin(a)+f[1]*math.cos(a))/q
        out.append('<path d="M%.1f %.1fq%.1f %.1f %.1f %.1f" stroke="%s" stroke-width="%.1f"/>'%(x,y,fx*l*.5+fy*1.5,fy*l*.5-fx*1.5,fx*l,fy*l,random.choice(colors),w*random.uniform(.6,1.2)))
    return '<g fill="none" stroke-linecap="round">'+''.join(out)+'</g>'
def inpoly(poly):
    s=smooth(poly)
    def f(x,y):
        c=False; j=len(s)-1
        for i in range(len(s)):
            if (s[i][1]>y)!=(s[j][1]>y) and x<(s[j][0]-s[i][0])*(y-s[i][1])/(s[j][1]-s[i][1])+s[i][0]: c=not c
            j=i
        return c
    return f
C=(300,330)
out_=lambda x,y:((x-C[0])/200,(y-C[1])/200)

ear_l=[(97,53),(90,62),(91,82),(103,115),(116,165),(130,222),(140,262),(215,235),(262,170),(226,152),(196,134),(165,99),(130,67)]
ear_l_in=[(100,62),(97,78),(108,112),(121,162),(136,212),(160,214),(190,192),(203,165),(178,126),(148,92),(122,70)]
ear_r=[(420,186),(446,177),(482,159),(530,149),(570,143),(576,149),(562,169),(534,190),(514,214),(492,246),(470,275),(430,250)]
ear_r_in=[(452,186),(490,169),(534,157),(564,151),(552,167),(524,186),(498,200),(468,212),(452,206)]
head=[(226,152),(262,157),(296,161),(330,170),(375,180),(430,182),(462,212),(472,262),(468,320),(466,372),(463,412),(466,452),(452,500),(150,500),(141,452),(131,400),(129,350),(133,300),(138,250),(150,205),(180,170)]
body=[(141,430),(132,480),(118,540),(108,640),(590,640),(560,575),(515,525),(474,478),(464,425),(300,400)]
gin_l=[(226,150),(262,155),(300,159),(296,170),(281,184),(264,196),(243,200),(228,220),(212,244),(197,262),(184,281),(170,296),(141,302),(134,290),(137,250),(128,215),(150,190),(190,150)]
gin_r=[(312,163),(345,172),(400,181),(446,178),(478,196),(474,262),(470,320),(467,372),(462,388),(446,372),(420,363),(399,357),(394,346),(406,326),(408,300),(417,284),(416,266),(400,250),(372,237),(354,226),(346,206),(334,189),(322,178)]
spot=[(236,244),(241,235),(262,225),(273,221),(285,226),(286,238),(276,256),(269,270),(261,279),(250,273),(242,260)]
must_l=[(253,344),(255,362),(251,383),(247,396),(262,405),(271,419),(276,432),(262,435),(236,433),(218,429),(209,415),(203,401),(200,386),(208,375),(225,365),(240,355)]
must_r=[(317,388),(330,398),(340,411),(343,422),(333,431),(318,435),(298,438),(283,435),(282,427),(293,419),(307,412),(321,404)]
bridge=[(262,348),(281,336),(300,336),(313,356),(315,382),(311,400),(283,408),(254,400),(256,376)]
nose=[(248,399),(264,403),(283,407),(302,405),(319,401),(323,405),(309,411),(295,418),(284,428),(275,427),(267,416),(256,406)]

L,R=inpoly(gin_l),inpoly(gin_r); H=inpoly(head)
flow_l=lambda x,y:(-(262-x)*.004-.35,.55+(y-150)*.004); flow_r=lambda x,y:((x-330)*.004+.3,.55+(y-160)*.003)
# Badem göz: kapak çizgileri büyük fotoğraftan (dev/nevzat/yeni/goz.jpg) çıkarıldı. İç köşe buruna doğru sivri ve alçak, dış köşe yukarıda.
def foto(p): return [((x-600)*.5756+217,(y-752)*.5756+297) for x,y in p]
def eye(ust,alt,pinar,goz,isik,i):
    u,a=smooth(foto(ust),False),smooth(foto(alt),False); sekil=path(u+a[1:-1]); (px,py),(hx,hy)=foto([goz,isik]); d=path(smooth(foto(pinar)))
    return f'''<path d="{sekil}" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round" opacity=".6"/><path d="{sekil}" fill="#46342a" stroke="#46342a" stroke-width="3" stroke-linejoin="round"/>
<clipPath id="g{i}"><path d="{sekil}"/></clipPath><g clip-path="url(#g{i})"><ellipse cx="{px:.1f}" cy="{py+1.5:.1f}" rx="32" ry="31" fill="url(#iris)"/><path d="{d}" fill="#b98d8c"/><ellipse cx="{px:.1f}" cy="{py:.1f}" rx="26.4" ry="26.6" fill="url(#pup{i})"/><ellipse cx="{px:.1f}" cy="{py+15:.1f}" rx="13" ry="5" fill="#7f9aa8" opacity=".2"/></g>
<path d="{path(u[4:-4],False)}" fill="none" stroke="#2c2019" stroke-width="3.600" stroke-linecap="round"/><ellipse cx="{hx:.1f}" cy="{hy:.1f}" rx="7" ry="6.400" fill="#fff"/><circle cx="{hx-10:.1f}" cy="{hy+10:.1f}" r="2.500" fill="#fff" opacity=".8"/>'''
SOL=([(539,729),(553,713),(574,702),(598,699),(622,705),(643,721),(657,745),(662,772),(659,796),(653,813)],[(653,813),(641,807),(622,808),(598,805),(573,795),(553,776),(541,752),(539,729)],[(666,776),(656,786),(648,797),(642,812),(656,824),(670,806)],(600,752),(606,735))
SAG=([(799,843),(804,820),(811,792),(824,766),(845,749),(870,740),(895,742),(918,751),(936,764),(949,779)],[(949,779),(938,802),(921,824),(899,839),(874,845),(849,843),(829,835),(812,835),(799,843)],[(790,850),(796,818),(805,800),(815,814),(824,830),(818,846)],(872,790),(878,772))
cat=[]
A=cat.append
A(el(fur(body,8,7,(0,1.6),lambda x,y:y<560),'url(#chest)'))
A(el(fur(ear_l,2.5,6,(-.2,1.2),lambda x,y:x<150 and y>110),'url(#gin)'))
A(el(path(smooth(ear_l_in)),'url(#pinkL)'))
A(hairs(['%d %dq%d %d %d %d'%(x,y,a,b,c,d) for x,y,a,b,c,d in [(203,196,-26,-30,-62,-44),(200,184,-20,-34,-52,-58),(196,204,-30,-18,-66,-22),(192,212,-28,-8,-60,-4),(206,176,-14,-34,-38,-64),(186,216,-24,0,-46,8)]],'#ffeee4',2.6,.8))
A(el(fur(ear_r,11,4.5,(.1,1.5),lambda x,y:y>192 and x>466),'#fdf4ec'))
A(el(path(smooth([(420,186),(446,177),(482,159),(530,149),(570,143),(576,149),(560,166),(528,186),(500,202),(474,214),(440,222)])),'url(#gin)'))
A(el(path(smooth(ear_r_in)),'url(#pinkR)'))
A(hairs(['%d %dq%d %d %d %d'%(x,y,a,b,c,d) for x,y,a,b,c,d in [(462,214,24,-14,56,-20),(466,222,22,-6,48,-8),(470,232,16,2,34,6),(458,206,24,-16,60,-30)]],'#ffeee4',2.4,.85))
A(el(fur(head,5.5,5,(0,1.5),lambda x,y:(y>250 and y<480)),'url(#white)'))
A('<g clip-path="url(#kafa)" fill="none"><path d="M196 446Q240 480 284 474T372 444" stroke="#b9b0cc" stroke-width="16" opacity=".75" filter="url(#b5)"/></g>')
A('<g clip-path="url(#kafa)"><ellipse cx="118" cy="400" rx="52" ry="120" fill="#b9b4e0" opacity=".5" filter="url(#b14)"/><ellipse cx="480" cy="420" rx="36" ry="100" fill="#bcb3dc" opacity=".55" filter="url(#b14)"/><path d="M150 470Q290 520 460 462L470 560H140Z" fill="#a9a3c9" opacity=".55" filter="url(#b14)"/></g>')
A('<g clip-path="url(#kafa)">'+el(fur(gin_l,9,2.6,lambda x,y:(-.1,.9),lambda x,y:y>165 and x>146,.55),'url(#gin)')+el(fur(gin_r,9,2.6,lambda x,y:(-.35,.6) if x<420 else (-.5,.35),lambda x,y:y>180 and x<458,.55),'url(#gin2)')+'</g>')
A('<g clip-path="url(#kafa)" opacity=".6">'+strokes(170,L,flow_l,20,['#d98a45','#e09a5a','#b96c2f','#c67532'],2)+strokes(200,R,flow_r,20,['#d98a45','#e09a5a','#b4672a','#c67532'],2)+'</g>')
A(el(fur([(327,193),(332,193),(335,203),(331,212),(326,206)],3,4,(0,1)),'#b9703a'))
A(el(fur(spot,4,2.6,(-.1,.8),None,.6),'#c17d42')); A(strokes(26,inpoly(spot),lambda x,y:(-.1,1),13,['#d99a5e','#a9652e'],2.2))
A(el(path(smooth(bridge)),'#f6d8d1','filter="url(#b5)"'))
A(el(fur(must_l,4.5,2.6,(-.5,.5),lambda x,y:x<248,.6),'url(#must)')); A(strokes(34,inpoly(must_l),lambda x,y:(-1,.45),13,['#d39a5c','#a4622f','#c78a4b'],2.2))
A(el(fur(must_r,4.5,2.6,(.5,.4),lambda x,y:x>300,.6),'#c08a4c')); A(strokes(16,inpoly(must_r),lambda x,y:(1,.4),11,['#d9a769','#a46c34'],2.1))
A(eye(*SOL,1)); A(eye(*SAG,2))
A(el(path(smooth(nose)),'url(#nose)')); A('<path d="M254 400Q283 410 317 402" fill="none" stroke="#f7c3b8" stroke-width="3" stroke-linecap="round" opacity=".8"/><path d="M262 408q5 1 8 5M308 408q-6 1-9 5" fill="none" stroke="#7d342f" stroke-width="3.400" stroke-linecap="round"/>')
A('<path d="M282 427V438M264 440.500Q274 443.500 282 438Q290 443.500 300 440.500" fill="none" stroke="#7a5a50" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>')
A(hairs(['204 404Q110 372 40 396','202 414Q105 396 34 432','206 424Q120 424 52 474','214 433Q140 452 92 506','352 412Q440 404 520 432','352 422Q440 432 512 476','346 431Q410 456 456 508'],'#ffffff',2.3,.95))
A(hairs(['196 262Q186 214 158 176','208 258Q204 214 184 172','404 288Q424 246 462 214'],'#fff',1.7,.7))
defs=f'''<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#5fc4ff"/><stop offset=".5" stop-color="#2a7af0"/><stop offset="1" stop-color="#2b3fc4"/></linearGradient>
<radialGradient id="glow" cx=".5" cy=".42" r=".6"><stop stop-color="#d9f3ff" stop-opacity=".75"/><stop offset="1" stop-color="#d9f3ff" stop-opacity="0"/></radialGradient>
<linearGradient id="gin" x1="0" y1="0" x2=".3" y2="1"><stop stop-color="#dc8f4d"/><stop offset="1" stop-color="#c26f2d"/></linearGradient><linearGradient id="gin2" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#cf7d3e"/><stop offset="1" stop-color="#bb6b2b"/></linearGradient>
<linearGradient id="must" x1=".6" y1="0" x2=".5" y2="1"><stop stop-color="#a7602f"/><stop offset="1" stop-color="#c59155"/></linearGradient>
<linearGradient id="pinkL" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f4a99b"/><stop offset="1" stop-color="#dd8a78"/></linearGradient><linearGradient id="pinkR" x1="1" y1="0" x2="0" y2="1"><stop stop-color="#f1a08f"/><stop offset="1" stop-color="#e39a86"/></linearGradient>
<linearGradient id="white" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fffdf8"/><stop offset=".72" stop-color="#f7f3f8"/><stop offset="1" stop-color="#f7f3f8" stop-opacity="0"/></linearGradient><linearGradient id="chest" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f7f3f8"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
<linearGradient id="nose" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ea9f93"/><stop offset="1" stop-color="#b85a50"/></linearGradient>
<linearGradient id="iris" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8f9450"/><stop offset="1" stop-color="#e3dc8c"/></linearGradient>
<radialGradient id="pup1" cx=".5" cy=".35" r=".75"><stop stop-color="#2b3a42"/><stop offset=".7" stop-color="#0c1114"/></radialGradient><radialGradient id="pup2" cx=".5" cy=".35" r=".75"><stop stop-color="#2b3a42"/><stop offset=".7" stop-color="#0c1114"/></radialGradient>
<filter id="b14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter><filter id="b5" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter><clipPath id="kafa"><path d="{path(smooth(head))} {path(smooth(body))}"/></clipPath>'''
box=(46,22,572,472.6)
svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s %s %s %s"><defs>%s</defs>'%(*box,defs)+'<rect x="46" y="-28" width="572" height="573" fill="url(#bg)"/><rect x="46" y="-28" width="572" height="573" fill="url(#glow)"/>'+''.join(cat)+'</svg>'
open('dev/nevzat/nevzat.svg','w',encoding='utf8').write(svg)
open('dev/nevzat/yan.html','w',encoding='utf8').write('<body style="margin:0;background:#222;display:flex;gap:10px"><div style="width:700px;height:578px;overflow:hidden;position:relative"><img src="foto.png" style="position:absolute;width:%.0fpx;left:%.0fpx;top:%.0fpx"></div><img src="nevzat.svg" width="700" height="578"><img src="nevzat.svg" width="160" height="132"></body>'%(632*700/572,-46*700/572,-22*700/572))
print(len(svg)//1024,'KB')
open('dev/nevzat/simge.html','w',encoding='utf8').write('<body style="margin:0"><img src="nevzat.svg" width="512" height="423" style="display:block">')
kare=svg.replace('viewBox="%s %s %s %s"'%box,'viewBox="50 -18 552 552"'); open('dev/nevzat/kare.svg','w',encoding='utf8').write(kare)
open('dev/nevzat/kare.html','w',encoding='utf8').write('<body style="margin:0"><img src="kare.svg" width="512" height="512" style="display:block">')
