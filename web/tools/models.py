"""مجسمات محور: قطع المشهد ومجسمات الأهداف، بظل الزوايا مخبوزاً في ألوانها. python tools/models.py public"""
import bpy,bmesh,math,sys,json,struct,random
from mathutils import Vector as V,Matrix
from mathutils.bvhtree import BVHTree
OUT=sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
parts=[]; R=random.Random(5)
def hexc(h):
    if len(h)==4: h='#'+''.join(x*2 for x in h[1:])
    return tuple(int(h[i:i+2],16) for i in(1,3,5))
# القناة الرابعة: 255 عادي، 128 نافذة تضيء ليلاً، 64 معدن لامع، 32 ورق يتمايل
def add(bm,col,flag=255,smooth=40,new=True,o=None):
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); parts.append((bm,hexc(col),flag,smooth,o if o is not None else (len(parts) if new else -1)))
def box(c,s,col,bev=.8,flag=255,rot=None,**k):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts)
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(s)*.4),segments=2,affect='EDGES',profile=.6)
    if rot: bmesh.ops.rotate(bm,matrix=rot,verts=bm.verts)
    bmesh.ops.translate(bm,vec=c,verts=bm.verts); add(bm,col,flag,**k)
def cyl(c,r1,r2,h,col,seg=20,bev=.6,flag=255,rot=None,**k):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=max(r1,.01),radius2=max(r2,.01),depth=h)
    if bev and r2>1: e=[x for x in bm.edges if abs(x.verts[0].co.z-x.verts[1].co.z)<1e-4]; bmesh.ops.bevel(bm,geom=e,offset=min(bev,h*.3,r2*.4),segments=2,affect='EDGES')
    if rot: bmesh.ops.rotate(bm,matrix=rot,verts=bm.verts)
    bmesh.ops.translate(bm,vec=V(c)+(V((0,0,h/2)) if not rot else V()),verts=bm.verts); add(bm,col,flag,**k)
def ball(c,r,col,flag=255,sub=2,jit=0,rot=None,**k):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1); s=R.random()*9
    for v in bm.verts:
        n=1+jit*(math.sin(v.co.x*5+s)*math.sin(v.co.y*4+s*2)*math.cos(v.co.z*5+s)); v.co=V((v.co.x*r[0]*n,v.co.y*r[1]*n,v.co.z*r[2]*n))
    if rot: bmesh.ops.rotate(bm,matrix=rot,verts=bm.verts)
    bmesh.ops.translate(bm,vec=c,verts=bm.verts); add(bm,col,flag,smooth=80,**k)
def lathe(c,prof,col,seg=28,flag=255,smooth=50,**k):
    bm=bmesh.new(); rows=[]
    for r,z in prof: rows.append([bm.verts.new((math.cos(2*math.pi*j/seg)*max(r,.02)+c[0],math.sin(2*math.pi*j/seg)*max(r,.02)+c[1],z+c[2])) for j in range(seg)])
    for a,b in zip(rows,rows[1:]):
        for j in range(seg): bm.faces.new((a[j],a[(j+1)%seg],b[(j+1)%seg],b[j]))
    bm.faces.new(rows[0]); bm.faces.new(rows[-1]); add(bm,col,flag,smooth,**k)
def extr(pts,d,col,c=(0,0,0),bev=1.,flag=255,plane='xz',rot=None,smooth=35,**k):
    """مضلع يُرفع بسماكة d ويواجه المشاهد"""
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,-d/2,z)) for x,z in pts]); r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,vec=(0,d,0),verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)])
    if bev: bmesh.ops.bevel(bm,geom=[e for e in bm.edges if abs(e.verts[0].co.y-e.verts[1].co.y)<1e-5],offset=bev,segments=2,affect='EDGES',clamp_overlap=True)
    if plane=='xy': bmesh.ops.rotate(bm,matrix=Matrix.Rotation(-math.pi/2,3,'X'),verts=bm.verts)
    if rot: bmesh.ops.rotate(bm,matrix=rot,verts=bm.verts)
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]); bmesh.ops.translate(bm,vec=c,verts=bm.verts); add(bm,col,flag,smooth,**k)
def tube(ps,rs,col,seg=8,flag=255,**k):
    bm=bmesh.new(); ps=[V(p) for p in ps]; rows=[]
    for i,p in enumerate(ps):
        t=(ps[min(i+1,len(ps)-1)]-ps[max(i-1,0)]).normalized(); u=t.cross(V((.13,.99,.05))).normalized(); w=t.cross(u); rows.append([bm.verts.new(p+(u*math.cos(2*math.pi*j/seg)+w*math.sin(2*math.pi*j/seg))*rs[i]) for j in range(seg)])
    for a,b in zip(rows,rows[1:]):
        for j in range(seg): bm.faces.new((a[j],a[(j+1)%seg],b[(j+1)%seg],b[j]))
    bm.faces.new(rows[0]); bm.faces.new(rows[-1]); add(bm,col,flag,60,**k)
def torus(c,R0,r,col,seg=36,s2=12,flag=255,rot=None,**k):
    bm=bmesh.new(); rows=[]
    for i in range(seg): a=2*math.pi*i/seg; rows.append([bm.verts.new((math.cos(a)*(R0+r*math.cos(2*math.pi*j/s2)),math.sin(a)*(R0+r*math.cos(2*math.pi*j/s2)),r*math.sin(2*math.pi*j/s2))) for j in range(s2)])
    for i in range(seg):
        for j in range(s2): bm.faces.new((rows[i][j],rows[(i+1)%seg][j],rows[(i+1)%seg][(j+1)%s2],rows[i][(j+1)%s2]))
    if rot: bmesh.ops.rotate(bm,matrix=rot,verts=bm.verts)
    bmesh.ops.translate(bm,vec=c,verts=bm.verts); add(bm,col,flag,80,**k)
def leaf(base,a,l,drop,col,w=5.5,n=7,o=None):
    """سعفة: شريط مطوي بأطراف مسننة"""
    bm=bmesh.new(); L=[];C=[];Q=[]; d=V((math.cos(a),math.sin(a),0)); s=V((-math.sin(a),math.cos(a),0))
    for i in range(n+1):
        t=i/n; p=V(base)+d*l*(t-.12*t*t)+V((0,0,l*(.42*t-drop*t*t))); ww=w*math.sin(math.pi*min(1,t*.86+.12))*(1.22 if i%2 else .74); C.append(bm.verts.new(p)); L.append(bm.verts.new(p+s*ww-V((0,0,ww*.55)))); Q.append(bm.verts.new(p-s*ww-V((0,0,ww*.55))))
    for i in range(n): bm.faces.new((C[i],C[i+1],L[i+1],L[i])); bm.faces.new((C[i+1],C[i],Q[i],Q[i+1]))
    parts.append((bm,hexc(col),32,80,o if o is not None else len(parts)))
RX=lambda a:Matrix.Rotation(math.radians(a),3,'X'); RY=lambda a:Matrix.Rotation(math.radians(a),3,'Y'); RZ=lambda a:Matrix.Rotation(math.radians(a),3,'Z')
M={}
def model(f): M[f.__name__]=f; return f
# ---------- قطع المشهد ----------
def palm_(x,y,h,s=0,o=None):
    lean=[(x+math.sin(s)*h*.10*(t*t),y+math.cos(s)*h*.05*t*t,h*.78*t) for t in [i/9 for i in range(10)]]; tube(lean,[h*(.042-.016*i/9)*(1.12 if i%2 else .94) for i in range(10)],'#7d6248',o=o); top=lean[-1]; ball((top[0],top[1],top[2]),(h*.045,h*.045,h*.05),'#6b5a34',sub=1,o=o)
    for i in range(15): leaf(top,i*2.399+s,h*(.40+.07*math.sin(i*3)),[.62,.95,.34][i%3],['#4f7a35','#3f6a30','#6a9440'][i%3],w=h*.046,o=o)
    for i in range(3): ball((top[0]+math.cos(i*2.1+s)*h*.05,top[1]+math.sin(i*2.1+s)*h*.05,top[2]-h*.055),(h*.028,h*.028,h*.05),'#b0692a',sub=1,o=o)
@model
def palm(): palm_(0,0,118,.6)
@model
def palm2(): palm_(-12,3,96,2.4); palm_(14,-5,76,5.2)
def tree_(x,y,h,cols,wide=1.,o=None):
    tube([(x,y,0),(x+1,y,h*.2),(x-1,y,h*.45)],[h*.055,h*.04,h*.03],'#75563d',o=o)
    for a,b,z,r,c in((-.2,.04,.58,.21,0),(.2,.0,.55,.2,1),(.02,-.12,.52,.19,0),(0,.05,.78,.24,2),(.13,.1,.70,.17,1)): ball((x+a*h*wide,y+b*h,z*h),(r*h*wide,r*h*wide,r*h*.86),cols[c],flag=32,sub=2,jit=.09,o=o)
@model
def oak(): tree_(0,0,92,['#5c8f42','#4d7f3b','#74a64e'],1.05)
@model
def olive(): tree_(0,0,70,['#8d9c68','#7c8c5b','#a3b07c'],1.2)
@model
def citrus():
    tree_(0,0,66,['#4c8a45','#3f7a3c','#5f9d50'])
    for i in range(9): a=i*2.4; ball((math.cos(a)*17,math.sin(a)*17-2,34+ (i*7)%22),(2.6,2.6,2.6),'#f29a2e',sub=1)
@model
def pine():
    cyl((0,0,0),4,3,18,'#6a4d36')
    for i in range(4): cyl((0,0,12+i*18),25-i*5.4,1.2,33-i*2.5,['#3b7350','#34684a','#458058','#4f8c61'][i],seg=11,bev=0,flag=32)
@model
def shrub():
    for x,y,r,c in((-8,0,10,'#7d9150'),(7,2,11,'#6b8245'),(0,-6,9,'#93a55f')): ball((x,y,r*.55),(r,r,r*.8),c,flag=32,sub=2,jit=.12)
@model
def flowers():
    for i in range(12): a=i*2.4;d=3+ (i*5)%13; x,y=math.cos(a)*d,math.sin(a)*d*.8;h=6+(i*3)%6; tube([(x,y,0),(x+.6,y,h)],[.5,.35],'#5f8a3c',seg=4,flag=32); ball((x+.6,y,h),(1.9,1.9,1.3),['#f3c343','#e8674f','#f4efe2','#b77bd0'][i%4],sub=1,flag=32)
@model
def rock():
    ball((0,0,6),(17,13,13),'#a5937c',sub=2,jit=.28); ball((14,5,3),(8,7,7),'#93826c',sub=1,jit=.2)
@model
def reed():
    for i in range(16): a=i*2.399;d=1.6*math.sqrt(i)*2; x,y=math.cos(a)*d,math.sin(a)*d*.7;h=34+(i*11)%26; tube([(x,y,0),(x+1.5,y,h*.55),(x+4,y,h)],[.9,.7,.25],['#8aa653','#73924a','#a2b468'][i%3],seg=5,flag=32); (ball((x+3.6,y,h-4),(1.5,1.5,5),'#8a6238',sub=1,flag=32) if i%3==0 else None)
@model
def house():
    box((0,0,20),(58,44,40),'#dcc6a2'); box((0,0,41),(62,48,4),'#c7ab82'); box((13,4,53),(30,30,22),'#e5d2b2'); box((13,4,65),(33,33,3),'#c7ab82'); box((-14,-22.6,12),(11,2,24),'#7a5638',bev=.4); box((-14,-23,25.5),(15,3,2),'#b8996e',bev=.4)
    for x,z in((6,23),(20,23)): box((x,-22.6,z),(8.5,2,11),'#ffd890',bev=.3,flag=128); box((x,-23,16.6),(11,3,1.6),'#b8996e',bev=.3)
    box((8,-11.6,54),(7,2,9),'#ffd890',bev=.3,flag=128); box((21,-11.6,54),(7,2,9),'#ffd890',bev=.3,flag=128); cyl((-20,10,43),5,5,10,'#8fb3c0',seg=14)
@model
def house2():
    box((0,0,15),(50,40,30),'#f0e6d6'); extr([(-29,30),(29,30),(0,54)],46,'#b85f45',bev=.8); box((14,8,48),(7,7,22),'#a5806a')
    box((-12,-20.6,11),(10,2,22),'#6d4b34',bev=.4)
    for x in(6,18): box((x,-20.6,17),(8,2,10),'#ffd890',bev=.3,flag=128)
def moon_(c,r,o=None):
    """هلال مفتوح إلى أعلى، يستدق عند طرفيه"""
    a=[math.radians(128+i*284/14) for i in range(15)]; tube([(c[0]+math.cos(t)*r*(1-.10*math.sin(math.pi*i/14)),c[1],c[2]+math.sin(t)*r) for i,t in enumerate(a)],[r*(.05+.27*math.sin(math.pi*i/14)) for i in range(15)],'#e2ae3f',seg=8,flag=64,o=o)
def dome(c,r,col,o=None,gold=True):
    lathe(c,[(r*.92,0),(r*1.02,r*.18),(r*1.08,r*.42),(r*.98,r*.72),(r*.72,r*1.02),(r*.38,r*1.25),(r*.12,r*1.40),(.3,r*1.52)],col,o=o)
    if gold: cyl((c[0],c[1],c[2]+r*1.42),.7,.5,r*.42,'#e2ae3f',seg=8,bev=0,flag=64,o=o); moon_((c[0],c[1],c[2]+r*2.02),r*.15,o)
def minaret(x,y,h,o0=None):
    cyl((x,y,0),7.5,6.6,h*.16,'#d8c39a',seg=8,o=o0); cyl((x,y,h*.16),5.4,4.8,h*.46,'#e6d5b2',seg=16,o=o0); torus((x,y,h*.40),5.4,.7,'#2f8f8b',seg=20,s2=6,o=o0); cyl((x,y,h*.62),8,8,2.4,'#cbb284',seg=16,o=o0); cyl((x,y,h*.645),7.6,7.6,3.6,'#e6d5b2',seg=16,bev=.3,o=o0); cyl((x,y,h*.66),3.9,3.6,h*.15,'#ffe3a0',seg=12,flag=128,o=o0); dome((x,y,h*.81),4.6,'#2f8f8b',o=o0)
@model
def mosque():
    box((0,0,3),(112,74,6),'#cdb78f',bev=1); box((0,2,25),(84,56,40),'#ecdfc3',bev=1.2); box((0,2,46),(88,60,4),'#cbb284')
    cyl((0,2,47),25,25,9,'#e6d5b2',seg=24)
    for i in range(12): a=i*math.pi/6; box((math.cos(a)*25,2+math.sin(a)*25,51.5),(3.4,3.4,5),'#ffe3a0',bev=.2,flag=128,rot=RZ(i*30),new=False)
    dome((0,2,56),24,'#2f8f8b')
    for x in(-26,26): 
        cyl((x,-14,47),9,9,3,'#e6d5b2',seg=16); dome((x,-14,50),8.6,'#3aa09b')
    arch=lambda x,w,h,y,col,fl: extr([(x-w,6),(x+w,6),(x+w,h*.62+6),(x+w*.72,h*.84+6),(x,h+6),(x-w*.72,h*.84+6),(x-w,h*.62+6)],2.4,col,c=(0,y,0),bev=.3,flag=fl)
    arch(0,11,31,-26.6,'#2f8f8b',255); arch(0,7.5,25,-28,'#ffe3a0',128)
    for x in(-30,-19,19,30): arch(x,3.6,19,-26.6,'#ffe3a0',128)
    minaret(-50,-24,132); minaret(50,-24,132)
@model
def tent():
    extr([(-38,0),(38,0),(20,20),(0,30),(-20,20)],46,'#4e3d33',bev=.8); extr([(-9,0),(9,0),(0,20)],47.5,'#ffc777',bev=.2,flag=128)
    for x in(-44,44): tube([(x,-18,0),(x*.55,-18,20)],[.5,.5],'#c9b08a',seg=4)
    box((-20,-34,2),(26,16,2),'#a5402f',bev=.4); cyl((22,-34,0),5,4,3,'#6a5a4a'); ball((22,-34,5),(3,3,4),'#ff9a3c',flag=128,sub=1)
@model
def mudhif():
    bm=[(math.cos(math.pi*i/14)*30,math.sin(math.pi*i/14)**.72*36) for i in range(15)]; extr(bm,70,'#cfae72',bev=.6,smooth=60)
    for y in(-34,-17,0,17,34): tube([(math.cos(math.pi*i/14)*31.5,y,math.sin(math.pi*i/14)**.72*37.5) for i in range(15)],[2.6]*15,'#a98348',seg=6)
    extr([(-7,0),(7,0),(7,12),(0,18),(-7,12)],71.6,'#ffcf80',bev=.2,flag=128)
@model
def tower():
    box((0,0,62),(30,30,124),'#93b2c6',bev=2); 
    for r in range(11):
        for x in(-9,0,9): box((x,-15.3,14+r*10),(6,1,5.6),'#ffe2a6' if (r*3+int(x))%4 else '#7f9fb4',bev=0,flag=128 if (r*3+int(x))%4 else 255,new=False)
    box((24,8,38),(22,26,76),'#a9c1cf',bev=1.5)
    for r in range(6): box((24,-5.3,12+r*10.5),(15,1,5),'#ffe2a6',bev=0,flag=128,new=False)
    cyl((0,0,124),1.2,.4,20,'#dfe7ec',seg=6,bev=0)
@model
def boat():
    extr([(-34,9),(-24,0),(22,0),(36,12),(28,9),(-26,8)],13,'#7a5436',bev=1); cyl((2,0,6),1.1,.7,58,'#8d6a47',seg=6,bev=0); extr([(4,14),(30,16),(5,60)],.9,'#f4ecd9',bev=0)
@model
def lamp():
    cyl((0,0,0),6.5,5,3,'#39434f',seg=16); cyl((0,0,3),2.3,1.7,60,'#39434f',seg=10,bev=0); torus((0,0,30),2.3,.7,'#e2ae3f',seg=14,s2=6,flag=64); tube([(0,0,61),(0,-1,69),(6,-1,74),(13,-1,73),(16,-1,69)],[1.6,1.5,1.4,1.2,1.1],'#39434f',seg=8); cyl((16,-1,63),5.2,2.2,6,'#39434f',seg=14,bev=.3); ball((16,-1,62),(4.2,4.2,4.6),'#fff0c4',flag=128,sub=2)
@model
def gate():
    """قوس محطة الصلاة"""
    for x in(-34,34): box((x,0,3),(13,13,6),'#cbb284'); cyl((x,0,6),4.6,4.2,48,'#ecdfc3',seg=14); box((x,0,55),(11,11,4),'#cbb284')
    o=[(math.cos(math.pi*i/16)*39,57+math.sin(math.pi*i/16)*(34)+ (6 if i==8 else 0)) for i in range(17)]; n=[(math.cos(math.pi*i/16)*29,57+math.sin(math.pi*i/16)*(24)+(5 if i==8 else 0)) for i in range(16,-1,-1)]; extr(o+n,9,'#2f8f8b',bev=.6)
    cyl((0,0,96),1,.6,8,'#e2ae3f',seg=6,bev=0,flag=64); moon_((0,0,108.5),4.6); tube([(0,0,80),(0,0,72)],[.4,.4],'#8a6a2c',seg=4); ball((0,0,68),(4,4,5),'#fff0c4',flag=128,sub=2)
@model
def bench():
    for z,y in((14,-3),(14,3),(22,7),(27,8)): box((0,y,z),(40,4.6,1.8),'#a9794c',bev=.4)
    for x in(-15,15): box((x,2,7),(3,14,14),'#39434f',bev=.5)
@model
def fence():
    for x in(-28,0,28): box((x,0,10),(4,4,20),'#b58e62',bev=.6)
    for z in(8,15): box((0,-1.5,z),(66,2,3),'#c7a274',bev=.4)
# ---------- مجسمات الأهداف: القطع بترتيب بنائها ----------
@model
def g_book():
    cs=['#c9566b','#3f7fb5','#e0a23a','#3f9a7a','#8a5cb8','#d9713d','#2f8f8b','#b5485a','#4c7fc4','#e2b350','#5a9a55','#7a5cb0']; z=0
    for i in range(10): h=8.4; a=(-9,7,-3,11,-12,4,-6,9,-2,6)[i]; w=64-(i%3)*5; rt=RZ(a); box((0,0,z+h/2),(w,46,h),cs[i],bev=1.2,rot=rt,o=i*2); box((1.6,-1.2,z+h/2),(w-2,45.6,h-3),'#f6efdf',bev=.3,rot=rt,o=i*2); z+=h
    extr([(-34,2),(-2,-1),(-2,3),(-34,7)],44,'#fbf5e6',c=(0,0,z+3),bev=.4,o=20); extr([(34,2),(2,-1),(2,3),(34,7)],44,'#fbf5e6',c=(0,0,z+3),bev=.4,o=21); extr([(-36,0),(0,-3),(36,0),(36,2),(0,-1),(-36,2)],47,'#c9566b',c=(0,0,z+3),bev=.2,o=19)
@model
def g_quran():
    """مصحف مفتوح على رحل خشبي. بلا أي كتابة"""
    lathe((0,0,0),[(46,0),(46,3),(42,6)],'#d9c39a',seg=40); 
    for s in(-1,1):
        rt=RY(38*s); box((9*s,0,29),(5,46,62),'#8a5a34',bev=1.2,rot=rt,o=1); box((9*s,-23.4,29),(5.6,1.4,40),'#e2ae3f',bev=.3,flag=64,rot=rt,o=2)
    cyl((0,0,28),3.2,3.2,50,'#6d4426',rot=RX(90),seg=14,o=2)
    def pg(k,th,w,col,d,fl=255,o=0):
        for s in(-1,1): extr([(0,0),(w*s*.5,9),(w*s,14.5),(w*s,14.5+th),(w*s*.5,9+th+2.2),(0,th)] if s>0 else [(0,0),(0,th),(w*s*.5,9+th+2.2),(w*s,14.5+th),(w*s,14.5),(w*s*.5,9)],d,col,c=(0,0,46+k),bev=.35,flag=fl,rot=None,smooth=60,o=o)
    pg(0,2,41,'#1f7a5c',58,o=3)
    for i in range(6): pg(2.2+i*1.5,1.4,38.5-i*.5,['#fbf4df','#f3e9cd'][i%2],54-i*.4,o=4+i)
    for s in(-1,1): torus((21*s,-1,66),9,.5,'#e2ae3f',seg=30,s2=6,flag=64,rot=RY(-18*s),o=11)
    tube([(0,-26,60),(2,-31,54),(1,-32,40)],[.9,.9,.7],'#c9566b',seg=6,o=12); box((0,0,57.6),(1.6,55,1),'#e2ae3f',bev=.2,flag=64,o=11)
    for i in range(6): a=i*1.05+.4; ball((math.cos(a)*40,math.sin(a)*30,20+ (i*13)%50),(1.7,1.7,1.7),'#ffe6a6',flag=128,sub=1,o=13)
@model
def g_mosque(): mosque()
@model
def g_heart():
    pts=[]
    for i in range(48): t=2*math.pi*i/48; pts.append((16*math.sin(t)**3*2.5,(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))*2.5+58))
    cyl((0,0,0),26,22,8,'#e6d5b2',seg=30); cyl((0,0,8),6,5,8,'#e2ae3f',seg=14,flag=64); extr(pts,22,'#e2556a',bev=6,smooth=80); extr([(-33,56),(-20,56),(-13,72),(-3,38),(6,64),(12,56),(33,56)][::1]+[(33,53),(10,53),(6,57),(-3,30),(-13,64),(-18,53),(-33,53)],25,'#fff3ea',bev=.4)
    for i in range(6): a=i*1.05; ball((math.cos(a)*38,math.sin(a)*22,14+i*9),(3,3,3),'#ffb3bd',sub=2)
@model
def g_house():
    box((0,0,2),(110,84,4),'#8fb56a',bev=1); box((0,2,6),(74,56,5),'#b9a78c')
    for i in range(5): box((0,2,12+i*7.4),(68,50,7),['#efe3cf','#e9dcc5'][i%2],bev=.4)
    box((-16,-23.6,18),(13,3,28),'#7a4c30',bev=.5); box((14,-23.6,26),(20,3,15),'#ffd890',bev=.4,flag=128); box((14,-24.6,26),(1.4,3,15),'#fff',bev=0); extr([(-42,45),(42,45),(0,80)],60,'#c3634a',bev=1); box((22,10,74),(9,9,24),'#a5806a'); cyl((-11.5,-25.5,17),.9,.9,1.8,'#e2ae3f',flag=64,seg=8,bev=0)
    box((-16,-34,4.6),(13,18,1.4),'#d9cbb0',bev=.3); tree_(42,-18,46,['#5c8f42','#4d7f3b','#74a64e']); 
    for i in range(5): box((-50+i*7,-38,8),(2.4,2.4,11),'#fff6e6',bev=.4,new=(i==0))
    box((-36,-38,9),(32,1.4,2),'#fff6e6',bev=.2,new=False)
@model
def g_peak():
    def mt(c,r,h,col,s,o=None):
        bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=11,radius1=r,radius2=.5,depth=h); bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=3,use_grid_fill=True); RR=random.Random(s)
        for v in bm.verts:
            if v.co.z>-h/2+1: k=(h/2-v.co.z)/h; v.co+=V((RR.uniform(-1,1),RR.uniform(-1,1),RR.uniform(-.6,.6)))*r*.12*min(1,k*2.4)
        bmesh.ops.translate(bm,vec=V(c)+V((0,0,h/2)),verts=bm.verts); return bm
    a=mt((0,4,0),46,92,'',3); b=mt((-34,10,0),30,50,'',7); d=mt((36,8,0),28,44,'',9); add(b,'#7f8f86',smooth=10); add(d,'#8b9a8c',smooth=10); add(a,'#8a8f92',smooth=10)
    s=mt((0,4,0),46.8,93.6,'',3); bmesh.ops.bisect_plane(s,geom=s.verts[:]+s.edges[:]+s.faces[:],plane_co=(0,0,62),plane_no=(.12,.1,1),clear_inner=True); add(s,'#f7fafc',smooth=10)
    for i in range(9): t=i/8; z=8+t*76; r=46*(1-z/92)+3.5; an=-1.57+math.sin(t*7)*.75; ball((math.cos(an)*r,4+math.sin(an)*r,z),(2.6,2.6,2.6),'#f0b23c',sub=1,flag=64)
    cyl((0,4,90),.9,.7,26,'#5a4632',seg=8,bev=0); extr([(1,102),(24,108),(1,115)],1.2,'#e2556a',c=(0,4,0),bev=0,flag=32)
@model
def g_weight():
    box((0,0,3),(116,50,6),'#4a5561',bev=1.4); 
    for x in(-24,24): box((x,0,22),(6,8,34),'#6b7886',bev=1); box((x,0,41),(10,8,5),'#6b7886',bev=.8)
    cyl((0,0,48),2.4,2.4,112,'#dfe5ea',rot=RY(90),flag=64,seg=14)
    for i,(x,r,c) in enumerate(((30,22,'#e2556a'),(37,22,'#3f7fb5'),(44,18,'#f0b23c'),(50,14,'#3f9a7a'))):
        for s in(-1,1): cyl((x*s,0,48),r,r,5.4,c,rot=RY(90),seg=30,bev=1.2,o=20+i*2+(s>0)); cyl((x*s,0,48),r*.45,r*.45,6.4,'#f4f6f8',rot=RY(90),seg=20,bev=.3,o=20+i*2+(s>0))
    for s in(-1,1): cyl((54.5*s,0,48),3.6,3.6,4,'#e2ae3f',rot=RY(90),seg=14,flag=64,o=30)
@model
def g_laptop():
    box((0,0,24),(108,60,4),'#b98a5c',bev=1); 
    for x in(-48,48):
        for y in(-24,24): box((x,y,11),(5,5,22),'#8d6642',bev=.6,new=(x<0 and y<0))
    box((0,-4,28),(62,42,3.4),'#c9d1d8',bev=1.1); box((0,-6,30),(54,24,.6),'#39434f',bev=0)
    for r in range(4):
        for k in range(10): box((-23.6+k*5.24,2.6-r*5.4,30.6),(4.2,4.2,1),'#f3f5f7',bev=.2,o=6+r)
    rt=RX(-14); box((0,20,51),(62,3,42),'#c9d1d8',bev=1.1,rot=None); box((0,18.2,51),(56,1,36),'#10303b',bev=.2)
    for i,(x,w,c) in enumerate(((-24,22,'#6fe0c2'),(-20,30,'#ffd27a'),(-20,18,'#8fb8ff'),(-16,34,'#ff9aa8'),(-20,24,'#6fe0c2'),(-24,14,'#ffd27a'))): box((x+w/2,17.4,64-i*5.2),(w,.6,2.3),c,bev=0,flag=128)
    cyl((42,-12,26),5,5.4,10,'#e2556a',seg=18); torus((48,-12,31),3,.9,'#e2556a',seg=16,s2=6,rot=RX(90),new=False); cyl((-43,8,26),5,4,8,'#d9b38a'); 
    for i in range(6): leaf((-43,8,33),i*1.05,15,.8,'#5c9a4a',w=2.6,n=4,o=25)
@model
def g_plane():
    ball((0,0,38),(38,38,38),'#5aa0c8',sub=3); 
    for x,y,z,r in((-14,-30,50,13),(12,-33,34,11),(22,-22,54,11),(-26,-25,28,11),(24,24,44,12),(-22,28,46,13),(0,37,30,11)): ball((x,y,z),(r,r*.55,r*.7),'#7dbb6a',sub=2,jit=.2)
    tube([(-60,-20,64),(-30,-40,82),(0,-46,92),(24,-42,98)],[.7]*4,'#fff',seg=5)
    lathe_rot=RY(78); bm=None
    cyl((40,-38,102),5,5,40,'#f7fafc',rot=RY(76),seg=20,bev=2); ball((60,-38,106.8),(8,5,5),'#f7fafc',sub=2,rot=RY(-14)); extr([(-6,-3),(8,-3),(-10,-38),(-18,-38)],1.8,'#3f7fb5',c=(40,-38,101),bev=.3,plane='xy',rot=RY(-14)); extr([(-6,3),(8,3),(-10,38),(-18,38)][::-1],1.8,'#3f7fb5',c=(40,-38,101),bev=.3,plane='xy',rot=RY(-14)); extr([(-19,3),(-10,3),(-18,18),(-24,18)],1.6,'#e2556a',c=(41,-38,102),bev=.2,rot=RY(-14)); extr([(-20,-2),(-13,-2),(-20,-13),(-24,-13)],1.4,'#e2556a',c=(41,-38,102),bev=.2,plane='xy',rot=RY(-14)); extr([(-20,2),(-13,2),(-20,13),(-24,13)][::-1],1.4,'#e2556a',c=(41,-38,102),bev=.2,plane='xy',rot=RY(-14))
@model
def g_cup():
    box((0,0,7),(56,56,14),'#4a3a30',bev=1.4); box((0,0,19),(44,44,10),'#5d4a3d',bev=1.2); box((0,-22.6,19),(26,1,6),'#e2ae3f',bev=.2,flag=64); lathe((0,0,24),[(17,0),(17,3),(8,7),(5,13),(5,20),(8,24),(9,26)],'#e8b545',flag=64)
    lathe((0,0,50),[(7,0),(17,4),(25,14),(29,28),(31,46),(31.5,48),(29,48),(27,30),(20,14)],'#f0bf4e',flag=64,seg=36)
    for s in(-1,1): tube([(s*(29+math.sin(math.pi*i/12)*15),0,92-i*3.2) for i in range(13)],[2.6]*13,'#e8b545',seg=8,flag=64)
    st=[(math.cos(math.pi/2+i*math.pi/5)*(10 if i%2==0 else 4.4),math.sin(math.pi/2+i*math.pi/5)*(10 if i%2==0 else 4.4)) for i in range(10)]; extr(st,3,'#fff3d0',c=(0,-28,78),bev=.4,flag=64)
@model
def g_tree():
    ball((0,0,-4),(52,42,14),'#8a6a48',sub=3); ball((0,0,-1),(50,40,13),'#7fae5a',sub=3); tube([(0,0,8),(2,0,26),(-2,0,44),(0,0,58)],[9,6.4,5,3.6],'#7d5c40',seg=12); tube([(1,0,34),(14,-2,48),(22,-2,56)],[3,2.2,1.6],'#7d5c40'); tube([(-1,0,40),(-14,2,52),(-22,2,58)],[3,2.2,1.6],'#7d5c40')
    for x,y,z,r,c in((-24,0,64,17,'#5c8f42'),(24,-2,62,17,'#4d7f3b'),(0,-14,66,16,'#66994a'),(0,10,72,19,'#4d7f3b'),(-13,-4,82,17,'#74a64e'),(14,-4,82,17,'#66994a'),(0,0,96,17,'#86b85a')): ball((x,y,z),(r,r,r*.9),c,flag=32,sub=2,jit=.08)
    for i in range(12): a=i*2.4; ball((math.cos(a)*27,-abs(math.sin(a))*17-5,58+(i*11)%40),(3.4,3.4,3.4),'#e8574a',sub=2,o=14+i//2)
@model
def g_family():
    box((0,0,3),(112,74,6),'#8fb56a',bev=1.4)
    def per(x,h,c,sk='#e6b48e',hj=None): lathe((x,0,6),[(h*.19,0),(h*.18,h*.2),(h*.13,h*.5),(h*.11,h*.66),(h*.05,h*.7)],c); ball((x,0,6+h*.84),(h*.15,h*.15,h*.16),sk,sub=2,new=False); (ball((x,h*.03,6+h*.86),(h*.17,h*.165,h*.18),hj,sub=2,new=False) if hj else ball((x,h*.03,6+h*.9),(h*.155,h*.15,h*.13),'#2a211c',sub=2,new=False))
    per(-26,72,'#f2eee4'); per(0,66,'#8a5cb8',hj='#efe2cd'); per(24,46,'#3f7fb5'); per(42,36,'#e0a23a')
    pts=[(16*math.sin(2*math.pi*i/40)**3*.75,(13*math.cos(2*math.pi*i/40)-5*math.cos(4*math.pi*i/40)-2*math.cos(6*math.pi*i/40)-math.cos(8*math.pi*i/40))*.75+98) for i in range(40)]; extr(pts,7,'#e2556a',bev=1.6,smooth=80)
@model
def g_talk():
    cyl((0,0,0),40,36,7,'#4a5561',seg=36); ball((0,2,44),(34,34,34),'#5aa0c8',sub=3)
    for x,y,z,r in((-12,-27,54,10),(10,-29,44,9),(18,-20,60,9),(-20,-20,34,9)): ball((x,y,z),(r,r*.6,r*.75),'#7dbb6a',sub=2,jit=.2)
    def bub(x,z,w,h,c,s): extr([(x-w,z-h),(x-w*.3*s-4,z-h),(x-w*.5*s,z-h-9),(x-w*.3*s+5,z-h),(x+w,z-h),(x+w,z+h),(x-w,z+h)] if s>0 else [(x-w,z-h),(x+w*.3-5,z-h),(x+w*.5,z-h-9),(x+w*.3+4,z-h),(x+w,z-h),(x+w,z+h),(x-w,z+h)],7,c,c=(0,-30,0),bev=1.8)
    bub(-26,88,24,13,'#f0b23c',-1); bub(26,102,24,13,'#3f9a7a',1)
    for i in range(3): ball((-34+i*8,-35,88),(2.4,2,2.4),'#fff',sub=2)
    for i in range(3): box((26,-34.4,108-i*5.6),(30-i*7,1.6,2.2),'#fff',bev=.3)
@model
def g_pen():
    box((0,0,2),(96,70,4),'#b98a5c',bev=1.2); 
    for i in range(3): box((-4+i,0,5+i*1.5),(70,54,1.4),'#fbf6ea',bev=.2,rot=RZ(4-i*4))
    for i in range(6): box((-6,16-i*7,9),(44-(i*9)%18,1.8,.8),'#5a6b78',bev=0)
    d=(V((44,-30,74))-V((8,-14,9))).normalized(); rot=V((0,0,1)).rotation_difference(d).to_matrix(); at=lambda t:V((8,-14,9))+d*t
    cyl(at(6),1,4.6,12,'#f0d9b0',seg=6,bev=0,rot=rot); cyl(at(1.6),.2,1.6,3.6,'#2a2f36',seg=6,bev=0,rot=rot); cyl(at(42),4.8,4.8,60,'#f0b23c',seg=6,bev=.3,rot=rot); cyl(at(74.5),5,5,5,'#c9d1d8',seg=12,flag=64,rot=rot); cyl(at(81),4.8,4.6,8,'#e2556a',seg=12,rot=rot)
@model
def g_coin():
    cyl((0,0,0),46,43,6,'#3f5a4c',seg=40); hs=[(-24,8,5),(0,-10,8),(24,6,11)]; n=0
    for k in range(11):
        for x,y,c in hs:
            if k<c: cyl((x+math.sin(k*2.3+x)*1.1,y+math.cos(k*1.7)*1.1,6+k*6.2),11.6,11.6,5.8,['#f0bf4e','#e3ad38'][k%2],seg=26,bev=.9,flag=64,o=2+k*3+hs.index((x,y,c)))
    tube([(-34,-14,20),(-14,-16,38),(6,-18,60),(30,-18,88)],[1.8]*4,'#3fae7a',seg=8,o=50); extr([(-7,0),(7,0),(0,12)],3,'#3fae7a',c=(32.5,-18,90),bev=.3,rot=None,o=51)
@model
def g_ball():
    box((0,0,2),(116,80,4),'#5f9d50',bev=1.2); 
    for x in(-46,46): cyl((x,24,4),1.8,1.8,54,'#fff',seg=12)
    cyl((0,24,58),1.8,1.8,95,'#fff',rot=RY(90),seg=12)
    for i in range(11): tube([(-46+i*9.2,24,58),(-46+i*9.2,38,4)],[.35,.35],'#e6edf0',seg=4,o=5)
    for i in range(6): tube([(-46,26+i*2.4,50-i*9),(46,26+i*2.4,50-i*9)],[.35,.35],'#e6edf0',seg=4,o=6)
    ball((0,-12,24),(20,20,20),'#fbfbfb',sub=3); phi=(1+5**.5)/2
    for v in[(0,1,phi),(0,-1,phi),(0,1,-phi),(0,-1,-phi),(1,phi,0),(-1,phi,0),(1,-phi,0),(-1,-phi,0),(phi,0,1),(-phi,0,1),(phi,0,-1),(-phi,0,-1)]:
        n=V(v).normalized(); q=V((0,0,1)).rotation_difference(n).to_matrix(); cyl(V((0,-12,24))+n*19.4,7,6.6,1.8,'#20262e',seg=5,bev=0,rot=q,o=8+(int(n.z>0)))
@model
def g_car():
    cyl((0,0,0),62,59,6,'#4a5561',seg=44); box((0,0,20),(94,40,15),'#e2556a',bev=5); extr([(-28,0),(26,0),(14,17),(-17,17)],34,'#d64a5f',c=(0,0,26),bev=3); extr([(-22,1.5),(20,1.5),(11,14.5),(-13,14.5)],35,'#bfe3f0',c=(0,0,26),bev=.4); box((-1,0,34),(2.6,35.6,14),'#d64a5f',bev=.3)
    for x in(-28,28):
        for y in(-19,19): cyl((x,y,14.5),9,9,7,'#23282f',rot=RX(90),seg=24,bev=1.2); cyl((x,y*1.12,14.5),4.6,4.6,5.4,'#dfe5ea',rot=RX(90),seg=16,flag=64,bev=.4,new=False)
    for y in(-13,13): ball((46.5,y,22),(2.4,4.4,3.2),'#fff3c4',flag=128,sub=2)
    box((47,0,16),(2,18,4),'#dfe5ea',bev=.4,flag=64)
@model
def g_ring():
    box((0,0,12),(64,50,24),'#7a3148',bev=3); box((0,0,25),(58,44,3),'#f4e6e2',bev=1); extr([(-32,0),(32,0),(32,24),(-32,24)],5,'#7a3148',c=(0,25,24),bev=1.2,rot=None); torus((0,-2,46),18,2.6,'#f0bf4e',flag=64,rot=RX(90),seg=44); cyl((0,-2,63),3,7,5,'#f0bf4e',flag=64,seg=12)
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=8,radius1=.3,radius2=9.5,depth=10); bmesh.ops.translate(bm,vec=(0,-2,73),verts=bm.verts); add(bm,'#d6f3ff',64,10); bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=8,radius1=9.5,radius2=5.6,depth=4); bmesh.ops.translate(bm,vec=(0,-2,80),verts=bm.verts); add(bm,'#eefbff',64,10,new=False)
@model
def g_cap():
    z=0
    for i,c in enumerate(['#3f7fb5','#c9566b','#3f9a7a','#e0a23a']): box((0,0,z+4.6),(66-i*3,48,9),c,bev=1.2,rot=RZ((-6,5,-3,7)[i]),o=i); box((1.5,-1,z+4.6),(64-i*3,47.6,6),'#f6efdf',bev=.3,rot=RZ((-6,5,-3,7)[i]),o=i); z+=9.2
    lathe((0,0,z),[(20,0),(20,10),(17,14),(4,17)],'#23344a'); box((0,0,z+19),(62,62,3.2),'#2c425c',bev=.8,rot=RZ(45)); cyl((0,0,z+20.6),2.4,2.4,2.4,'#e2ae3f',flag=64,seg=12); tube([(0,0,z+22),(16,-12,z+22),(27,-20,z+19),(28,-21,z+4)],[.9]*4,'#e2ae3f',flag=64,seg=6); cyl((28,-21,z-7),2.6,1.2,11,'#e2ae3f',flag=64,seg=10); cyl((-26,-32,6),5.4,5.4,44,'#fbf5e6',rot=RZ(20)@RY(90),seg=18); torus((-26,-32,6),5.8,1.3,'#e2556a',seg=20,s2=8,rot=RZ(20)@RY(90))
@model
def g_star():
    cyl((0,0,0),34,30,8,'#4a5561',seg=36); cyl((0,0,8),24,20,8,'#5d6a78',seg=32); cyl((0,0,16),4,3.4,14,'#e2ae3f',flag=64,seg=14); st=[(math.cos(math.pi/2+i*math.pi/5)*(40 if i%2==0 else 18),math.sin(math.pi/2+i*math.pi/5)*(40 if i%2==0 else 18)+64) for i in range(10)]; extr(st,15,'#f0bf4e',bev=3.4,flag=64)
    for i in range(7): a=i*.9; ball((math.cos(a)*44,math.sin(a)*26,26+i*12),(2.6,2.6,2.6),'#ffe6a6',flag=128,sub=1)
@model
def island():
    lathe((0,0,0),[(1,-46),(20,-38),(46,-22),(66,-10),(74,-3),(74,0)],'#8d7458',seg=34,smooth=25); lathe((0,0,0),[(75,-4),(77,-1),(75.5,1.2),(70,2)],'#7fae5a',seg=34)
    for i in range(9): a=i*.7+.4; ball((math.cos(a)*(64-(i%3)*3),math.sin(a)*(62),3),(4.6,4,3.4),['#a5937c','#6f9a4c','#86b05c'][i%3],sub=1,jit=.2,new=False)
# ---------- إخراج ----------
def bake(name):
    parts.clear(); R.seed(5); M[name](); P=[]; allv=[];allf=[]
    ground=not name in('island',)
    for bm,col,flag,sm,o in parts:
        bm.verts.ensure_lookup_table(); b=len(allv); allv+=[v.co.copy() for v in bm.verts]; allf+=[tuple(v.index+b for v in f.verts) for f in bm.faces if not bm.verts.index_update()]
    if ground: b=len(allv); allv+=[V(p) for p in((-400,-400,-.05),(400,-400,-.05),(400,400,-.05),(-400,400,-.05))]; allf.append((b,b+1,b+2,b+3))
    T=BVHTree.FromPolygons(allv,allf); H=[]; N=40
    for i in range(N): z=1-(i+.5)/N; r=math.sqrt(1-z*z); a=i*2.399963; H.append(V((r*math.cos(a),r*math.sin(a),z)))
    order=sorted({p[4] for p in parts if p[4]>=0}); rk={o:i for i,o in enumerate(order)}; cur=0; vb={};out=[];idx=[];cen={}
    for bm,col,flag,sm,o in parts:
        cur=rk[o] if o>=0 else cur; bm.normal_update(); cs=math.cos(math.radians(sm)); xs=[v.co for v in bm.verts]; mn=V(map(min,zip(*xs)));mx=V(map(max,zip(*xs))); c=cen.setdefault(cur,[mn,mx]); c[0]=V(map(min,zip(c[0],mn))); c[1]=V(map(max,zip(c[1],mx)))
        bmesh.ops.triangulate(bm,faces=bm.faces[:]); bm.normal_update(); ao={}
        for f in bm.faces:
            tri=[]
            for v in f.verts:
                nn=V()
                for g in v.link_faces:
                    if g.normal.dot(f.normal)>=cs-1e-4: nn+=g.normal*max(g.calc_area(),1e-6)
                nn=nn.normalized() if nn.length>1e-9 else f.normal.copy(); q=tuple(round(x,2) for x in nn); k=(v.index,q)
                if k not in ao:
                    rot=V((0,0,1)).rotation_difference(nn).to_matrix(); hit=0
                    for d in H:
                        w=rot@d; r=T.ray_cast(v.co+nn*.35,w,34)
                        if r[0]: hit+=max(0,1-r[3]/34)**.6*d.z*2
                    ao[k]=max(.34,1-hit/N*.92)
                a_=ao[k] if flag!=128 else 1; key=(round(v.co.x*100),round(v.co.y*100),round(v.co.z*100),cur,q,tuple(int(min(255,x*(a_**1.0))) for x in col),flag)
                if key not in vb: vb[key]=len(out); out.append(key)
                tri.append(vb[key])
            idx+=tri
    assert len(out)<65536; b=b''.join(struct.pack('<hhhBBbbbbBBBB',x,z,-y,p,0,int(q[0]*127),int(q[2]*127),int(-q[1]*127),0,*c,fl) for x,y,z,p,q,c,fl in out)
    # محاور WebGL: x يمين، y أعلى، z نحو المشاهد (Blender -y)
    C=[[round((a[0]+b_[0])/2,1),round(a[2],1),round(-(a[1]+b_[1])/2,1)] for a,b_ in (cen[i] for i in range(len(cen)))]
    return b,struct.pack(f'<{len(idx)}H',*idx),C,len(out),len(idx)
import gzip
def pack(names,out):
    head={};blob=b''
    for n in names:
        v,i,C,nv,ni=bake(n)
        if len(i)%4: i+=b'\0\0'
        head[n]=[len(blob),nv,ni,C]; blob+=v+i; print(n,nv,ni//3,len(C))
    h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); z=gzip.compress(struct.pack('<I',len(h))+h+blob,9,mtime=0); open(out,'wb').write(z); print(out,len(z)//1024,'KB')
# g_mosque هو نفسه مسجد المشهد
pack([n for n in M if not n.startswith('g_') and n!='island'],OUT+'/world.bin'); pack([n for n in M if (n.startswith('g_') and n!='g_mosque') or n=='island'],OUT+'/goals.bin')
