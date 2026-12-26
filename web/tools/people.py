"""شخصيات ثلاثية الأبعاد بمفاصلها: يبني walkers.py كل لقطة بنقاط ثابتة العدد، ونحفظ مواضعها ليمزج التطبيق بينها. python tools/people.py public"""
import sys,os,struct,gzip,json,math
OUT=sys.argv[1]; src=open(os.path.join(os.path.dirname(__file__),'walkers.py')).read(); src=src[:src.index("def light(n,loc")]
DST=OUT; sys.argv=['w','/tmp']; exec(src); OUT=DST
from mathutils import Vector
COL={'cloth':(255,255,255,1),'skin':(255,255,255,2),'hair':(44,34,28,0),'grey':(196,196,196,0),'dark':(52,60,80,0),'white':(240,238,232,0),'ivory':(228,212,190,0),'red':(150,50,50,0),'shoe':(78,52,36,0),'eye':(24,20,20,0),'black':(30,30,34,0),'wood':(122,80,46,0),'lip':(168,96,86,0),'gold':(214,162,60,0)}
LOW=False; _b,_l,_r=ball,limb,robe
def ball(c,r,m,rot=None,seg=28):
    s=max(r)
    if LOW and s<.03 and m!='skin': return
    return _b(c,r,m,rot,6 if s<.03 else (8 if LOW else 14))
def limb(ps,rs,m,seg=20):
    if LOW and max(rs)<.02: return
    v=_l(ps,rs,m,5 if LOW else (6 if max(rs)<.02 else 10)); return v
def robe(rows,m,seg=56,fold=0.,legs=None,open_=None):
    o=_r(rows,m,14 if LOW else 34,fold,legs,open_); o.modifiers.clear(); return o
def thin(s):
    # عدد أقل من الحلقات في الأنابيب والأغطية
    return s.replace('P=[];Q=[];n=10','P=[];Q=[];n=(1 if LOW else 3)').replace('seg=64;R=30;','seg=(16 if LOW else 34);R=(8 if LOW else 16);').replace("s=o.modifiers.new('t','SOLIDIFY'); s.thickness=.02*r/.08; s.offset=0; b=o.modifiers.new('sm','SMOOTH'); b.factor=.5; b.iterations=5; u=o.modifiers.new('s','SUBSURF'); u.levels=u.render_levels=1",'').replace('n=40; pts','n=(10 if LOW else 22); pts').replace('range(10)','range(6)').replace('i*10+j,((i+1)%n)*10+j,((i+1)%n)*10+(j+1)%10,i*10+(j+1)%10','i*6+j,((i+1)%n)*6+j,((i+1)%n)*6+(j+1)%6,i*6+(j+1)%6').replace('t=2*math.pi*j/10','t=2*math.pi*j/6')
t=thin(src); ns=globals(); a=t.index('def limb('); b=t.index('def robe('); exec(t[a:b],ns); _l=ns['limb']
def limb(ps,rs,m,seg=20):
    if LOW and max(rs)<.02: return
    return _l(ps,rs,m,5 if LOW else (6 if max(rs)<.02 else 10))
exec(t[t.index('def build('):],ns)
def frame(name,fr):
    for o in objs: bpy.data.objects.remove(o,do_unlink=True)
    objs.clear(); cane=V[name][5]; build(name,10 if cane and fr==11 else fr); s=V[name][0]; P=[];N=[];C=[];I=[]
    for o in objs:
        me=o.data; b0=len(P); me.update()
        for v,n in zip(me.vertices,me.vertex_normals):
            # الوجه نحو +X في Blender، ويصير نحو -z: مبتعداً عن الناظر
            p=v.co; P.append((p.y*-1*s,p.z*s,-p.x*s)); q=n.vector; N.append((-q.y,q.z,-q.x)); C.append(COL[me['m']])
        for f in me.polygons:
            vs=list(f.vertices)
            for i in range(1,len(vs)-1): I+=[b0+vs[0],b0+vs[i],b0+vs[i+1]]
    return P,N,C,I
def bake(name,frames):
    F=[frame(name,f) for f in frames]; n=len(F[0][0]); assert all(len(f[0])==n and len(f[3])==len(F[0][3]) for f in F),(name,[len(f[0]) for f in F]); I=F[0][3]
    v=b''.join(struct.pack('<hhhhbbbb',*(round(c*24000) for c in p),0,*(int(max(-1,min(1,c))*127) for c in q),0) for f in F for p,q in zip(f[0],f[1])); c=b''.join(struct.pack('<BBBB',*x) for x in F[0][2]); i=struct.pack(f'<{len(I)}H',*I)
    if len(i)%4: i+=b'\0\0'
    return v+c+i,n,len(I)
def save(out,xs):
    h={};b=b''
    for k,name,fr in xs: d,n,ni=bake(name,fr); h[k]=[len(b),n,ni,len(fr)]; b+=d; print(k,n,ni//3)
    j=json.dumps(h,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); z=gzip.compress(struct.pack('<I',len(j))+j+b,9,mtime=0); open(out,'wb').write(z); print(out,len(z)//1024,'KB')
os.makedirs(OUT+'/people',exist_ok=True)
for name in V: save(f'{OUT}/people/{name}.bin',[('hero',name,range(12))])
LOW=True; save(OUT+'/people/crowd.bin',[(n,n,range(0,11)) for n in('m-adult-a','m-adult-b','f-adult-a','f-adult-b','m-kid','f-kid')])
