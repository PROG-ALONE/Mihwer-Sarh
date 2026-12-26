"""المدينة المزدحمة حول المسار: عمارات ومتاجر وأكشاك وسيارات ولافتات. python tools/city.py public"""
import sys,os
src=open(os.path.join(os.path.dirname(__file__),'models.py')).read(); exec(src[:src.index('# g_mosque هو نفسه')]); M.clear()
def pane(x,y,z,w,h,side,col='#ffd890',flag=128,o=None):
    """زجاج نافذة على وجه: f أمام، b خلف، l يسار، r يمين"""
    bm=bmesh.new(); a={'f':(1,0,0,-1),'b':(-1,0,0,1),'l':(0,-1,-1,0),'r':(0,1,1,0)}[side]; q=[bm.verts.new((x+a[0]*u*w/2,y+a[1]*u*w/2,z+v*h/2)) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))]; f=bm.faces.new(q); f.normal_update()
    if f.normal.x*a[2]+f.normal.y*a[3]<0: f.normal_flip()
    parts.append((bm,hexc(col),flag,40,o if o is not None else 0))
DARK=['#3c5566','#48616f','#33495a']
def grid(w,d,z0,z1,fl,nx,ny,ww,wh,off=.4,lit=.62,cy=0,cx=0,sides='flr'):
    """نوافذ في صفوف، بعضها مضاء ليلاً"""
    for i in range(fl):
        z=z0+(z1-z0)*(i+.5)/fl
        for s in sides:
            n=nx if s in 'fb' else ny; L=w if s in 'fb' else d
            for j in range(n):
                t=(j+.5)/n*L-L/2; on=R.random()<lit; c='#ffd890' if on else R.choice(DARK); x,y={'f':(t,-d/2-off),'b':(t,d/2+off),'l':(-w/2-off,t),'r':(w/2+off,t)}[s]; pane(x+cx,y+cy,z,ww,wh,s,c,128 if on else 255)
def awn(x,y,z,w,dp,cols,side='f',n=6):
    """مظلة متجر مخططة"""
    for i in range(n):
        bm=bmesh.new(); a=-w/2+w*i/n; b=a+w/n; P=[(a,0,0),(b,0,0),(b,-dp,-dp*.55),(a,-dp,-dp*.55),(b,-dp,-dp*.55-3),(a,-dp,-dp*.55-3)]; vs=[bm.verts.new(p) for p in P]; bm.faces.new((vs[3],vs[2],vs[1],vs[0])); bm.faces.new((vs[5],vs[4],vs[2],vs[3]))
        if side!='f': bmesh.ops.rotate(bm,matrix=RZ(90 if side=='r' else -90),verts=bm.verts)
        bmesh.ops.translate(bm,vec=(x,y,z),verts=bm.verts); parts.append((bm,hexc(cols[i%2]),255,40,0))
def shops(w,d,sign,cols,z=26):
    """طابق أرضي: واجهات زجاجية ولافتة ومظلات على الشارعين"""
    pane(0,-d/2-.5,z*.42,w*.86,z*.62,'f','#ffe2a8'); pane(-w/2-.5,0,z*.42,d*.82,z*.62,'l','#ffe2a8'); pane(w/2+.5,0,z*.42,d*.82,z*.62,'r','#ffe2a8')
    awn(0,-d/2-.6,z*.86,w*.96,13,cols); awn(-w/2-.6,0,z*.86,d*.9,13,cols,'l'); awn(w/2+.6,0,z*.86,d*.9,13,cols,'r')
    for s in(-1,1): box((s*(w/2+1.4),0,z+4.5),(2.4,d*.72,8),sign,bev=.4,flag=96); pane(s*(w/2+2.8),0,z+4.5,d*.46,2.6,'r' if s>0 else 'l','#fff3d2')
    box((0,-d/2-1.4,z+4.5),(w*.72,2.4,8),sign,bev=.4,flag=96); pane(0,-d/2-2.8,z+4.5,w*.46,2.6,'f','#fff3d2')
def roof(w,d,h,col):
    box((0,0,h+2),(w+3,d+3,4),col,bev=.6)
    for x in(-w/2,w/2): box((x,0,h+6),(2,d+2,6),col,bev=.3)
    box((0,-d/2,h+6),(w+2,2,6),col,bev=.3); cyl((-w*.25,d*.2,h+4),6,6,12,'#7fa6b8',seg=10,bev=0); box((w*.2,d*.15,h+8),(16,14,10),'#cfc7b8',bev=.4)
@model
def shop_a():
    box((0,0,55),(78,70,110),'#e3cda6',bev=1); shops(78,70,'#c8453a',['#d8483c','#fbf3e2']); grid(78,70,36,108,3,5,4,8,13); roof(78,70,110,'#c9ae82')
    for z in(60,84): box((0,-36.5,z-9),(62,5,1.6),'#c9ae82',bev=.2)
@model
def shop_b():
    box((0,0,70),(70,72,140),'#f1ece2',bev=1); shops(70,72,'#1f8f8a',['#22958f','#fdf8ee']); grid(70,72,36,138,4,4,4,9,14); roof(70,72,140,'#d9d0c0')
    for i in range(4):
        z=39+i*25.5; box((0,-39,z),(56,8,1.8),'#d9d0c0',bev=.2); box((0,-42.6,z+4),(56,1,6),'#2a9d97',bev=.1)
        for s in(-1,1): box((s*38,0,z),(7,48,1.8),'#d9d0c0',bev=.2); box((s*41,0,z+4),(1,48,6),'#2a9d97',bev=.1)
@model
def shop_c():
    box((0,0,34),(84,66,68),'#b9684a',bev=1); shops(84,66,'#2c3f63',['#f0a93a','#fff6e0'],z=28); grid(84,66,38,66,1,5,4,10,15,lit=.9); box((0,0,70),(88,70,4),'#8f4c36',bev=.6)
    for x,y,c in((-24,-14,'#e8674f'),(4,-18,'#f3c343'),(28,-10,'#3f9fb0'),(-8,14,'#f4efe2')): cyl((x,y,72),.7,.7,16,'#6b5140',seg=6,bev=0); cyl((x,y,86),12,.6,6,c,seg=10,bev=0)
    for i in range(9): ball((-40+i*10,-33,82-abs(i-4)*-.8),(1.5,1.5,1.5),'#ffe9b0',flag=128,sub=1)
@model
def block_d():
    box((0,0,95),(74,74,190),'#cdb48f',bev=1); shops(74,74,'#6b4aa0',['#7f59b8','#fbf3e2']); grid(74,74,36,186,6,4,4,9,13); roof(74,74,190,'#b0946a')
    for i in range(5):
        for x in(-18,18): box((x,-39.5,38+i*25),(20,6,1.6),'#b0946a',bev=.2)
        box((-30+i*14,-38.6,48+i*22),(5.5,3,4),'#e9e6df',bev=.3)
@model
def block_e():
    box((0,0,80),(66,78,160),'#9fb6c4',bev=1); shops(66,78,'#d98a2b',['#e8912d','#fdf6e6']); roof(66,78,160,'#7c95a5')
    for i in range(5):
        z=46+i*23.5
        for s,l in(('f',56),('l',68),('r',68)): x,y={'f':(0,-39.5),'l':(-33.5,0),'r':(33.5,0)}[s]; pane(x,y,z,l,11,s,'#ffd890' if (i+len(s+str(l)))%3 else '#3c5566',128 if (i+len(s+str(l)))%3 else 255)
@model
def tower_a():
    box((0,0,137),(62,62,274),'#4d7690',bev=1.5,flag=64); box((0,0,280),(44,44,14),'#3b6078',bev=1); cyl((0,0,286),1.2,.5,30,'#c8d4da',seg=6,bev=0); ball((0,0,317),(2.2,2.2,2.2),'#ff6a5a',flag=128,sub=1); grid(62,62,8,270,15,6,6,7.4,11,lit=.5)
@model
def tower_b():
    for w,a,b in((70,0,130),(56,130,210),(40,210,262)): box((0,0,(a+b)/2),(w,w,b-a),'#d8cfc0',bev=1.2); grid(w,w,a+6,b-4,int((b-a)/19),max(3,int(w/12)),max(3,int(w/12)),6.4,11,lit=.55)
    cyl((0,0,262),12,1,26,'#2a8f8a',seg=12,bev=0)
def stall_(cols,goods):
    for x in(-20,20):
        for y in(-11,11): cyl((x,y,0),1,1,36,'#7a5638',seg=6,bev=0)
    box((0,-4,13),(44,20,3),'#9a7046',bev=.4); box((0,-13,7),(44,1.6,13),'#80593a',bev=.3)
    for i in range(8): x=-21+i*6; extr([(x-3,36),(x+3,36),(x+3,45),(x-3,45)],1,cols[i%2],c=(0,-14,-6),bev=0); box((x,0,40.6),(6,28,1.4),cols[i%2],bev=0)
    for i in range(24): c=goods[i//6]; ball((-19+(i%12)*3.4,-10+(i//12)*7,17),(2.1,2.1,2.1),c,sub=1)
    ball((0,-10,34),(2.4,2.4,3),'#ffe0a0',flag=128,sub=1)
@model
def stall_a(): stall_(['#d8483c','#fbf3e2'],['#f29a2e','#d2483a','#8fb548','#f3c343'])
@model
def stall_b(): stall_(['#22958f','#fdf8ee'],['#b0692a','#e0b060','#7d4a8c','#e8674f'])
@model
def cart():
    box((0,0,12),(26,14,12),'#f3c343',bev=.8); pane(0,-7.4,13,18,6,'f','#fff3d2')
    for x in(-9,9): cyl((x,-8,4),4,4,1.6,'#33302e',seg=10,bev=0,rot=RX(90))
    cyl((0,0,18),.7,.7,26,'#6b5140',seg=6,bev=0); cyl((0,0,42),19,.6,8,'#e8674f',seg=12,bev=0)
def car_(col,roofc,taxi=False,L=44):
    box((0,0,7),(20,L,8),col,bev=2.4); box((0,1,13.6),(17,L*.54,7.5),roofc,bev=2.2); pane(0,-L*.27+.4,13.8,14,5,'f','#5f7c8c',255); pane(0,L*.27+1.6,13.8,14,5,'b','#5f7c8c',255)
    for s in(-1,1):
        pane(s*8.7,1,14,L*.44,4.6,'r' if s>0 else 'l','#4b6675',255)
        for y in(-L*.3,L*.3): cyl((s*9.4,y,4),4,4,2.4,'#25262a',seg=12,bev=.3,rot=RY(90))
        pane(s*6.4,-L/2-.3,8,4,2.6,'f','#fff0c4'); pane(s*6.4,L/2+.3,8,4,2.6,'b','#ff5a48')
    if taxi: box((0,1,18.6),(7,3,2.6),'#fff3d2',bev=.3,flag=128)
@model
def car_a(): car_('#c9443a','#a93a32')
@model
def car_b(): car_('#e9e6df','#cfcbc2')
@model
def car_c(): car_('#2f6fa8','#285f90')
@model
def taxi(): car_('#f0a92b','#f0a92b',True)
@model
def bus():
    box((0,0,18),(24,78,28),'#2a8f8a',bev=2.6); box((0,0,31.5),(21,70,2),'#e9e6df',bev=.5); pane(0,-39.4,21,20,11,'f','#ffe2a8'); pane(0,39.4,21,18,9,'b','#5f7c8c',255)
    for s in(-1,1):
        for i in range(5): pane(s*12.4,-28+i*14,22,11,9,'r' if s>0 else 'l','#ffe2a8')
        for y in(-24,24): cyl((s*11.6,y,4.6),4.8,4.8,2.6,'#25262a',seg=12,bev=.3,rot=RY(90))
@model
def bill():
    """شاشة إعلان كبيرة بأشكال ملونة: الزحام الذي يناديك"""
    for x in(-24,24): cyl((x,0,0),1.8,1.8,54,'#56606a',seg=8,bev=0)
    box((0,0,76),(78,5,46),'#2b333c',bev=1); pane(0,-3,76,72,40,'f','#c93a78',96); 
    for x,z,r,c in((-18,80,11,'#ffd23f'),(6,70,8,'#3fd0c9'),(22,84,7,'#ffffff')): cyl((x,-3.2,z),r,r,.6,c,seg=18,bev=0,flag=96,rot=RX(90))
@model
def neon():
    cyl((0,0,0),1.4,1.4,60,'#4a545e',seg=8,bev=0); box((9,0,44),(14,4,40),'#232b45',bev=.8)
    for i,c in enumerate(['#ff5f8a','#ffd23f','#4fe0d0','#ff8a3c']): box((9,-2.4,29.5+i*9.6),(9,1,6),c,bev=.2,flag=96)
@model
def cafe():
    for x,y in((-14,-6),(14,6)): cyl((x,y,0),.8,.8,11,'#6b5140',seg=6,bev=0); cyl((x,y,11),8,8,1.2,'#f4efe2',seg=12,bev=0); cyl((x,y,12),.7,.7,20,'#6b5140',seg=6,bev=0); cyl((x,y,31),16,.6,7,'#2f8f6f' if x<0 else '#e8674f',seg=10,bev=0)
    for x,y in((-24,-8),(-4,-6),(5,8),(24,6)): box((x,y,6),(6,6,1.4),'#9a7046',bev=.2); box((x+(2.8 if x>0 else -2.8),y,10),(1,6,8),'#9a7046',bev=.2)
# نسخة خفيفة من كل عمارة للبعيد: الصناديق والنوافذ نفسها بلا حواف ولا تفاصيل
import types
def lite(name,f):
    def g():
        G=globals(); keep={k:G[k] for k in('box','cyl','ball','awn')}
        G['box']=lambda c,s,col,bev=0,flag=255,rot=None,**k: keep['box'](c,s,col,0,flag,rot) if max(s)>30 and min(s)>1.9 or flag==96 else None
        G['cyl']=G['ball']=lambda *a,**k:None; G['awn']=lambda x,y,z,w,dp,cols,side='f',n=6: keep['awn'](x,y,z,w,dp,cols[:1]*2,side,1)
        try: f()
        finally: G.update(keep)
    M[name+'_l']=g
for n in [k for k in M if k.startswith(('shop','block','tower'))]:
    f=M[n]; M[n]=(lambda f,n: lambda: (R.seed(n),f()))(f,n); lite(n,M[n])
pack(list(M),OUT+'/city.bin')
