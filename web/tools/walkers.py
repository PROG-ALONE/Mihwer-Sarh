"""يرسم من يمشي على المسار: 10 شخصيات، 10 لقطات مشي ولقطة وقوف ولقطة فرح. python tools/walkers.py OUT [شخصية] [لقطة]
الثوب والبشرة يُرسمان رماديين، ولونهما يُضاف في التطبيق من طبقة القناع."""
import bpy, math, sys, os
from mathutils import Vector, Matrix
OUT=sys.argv[1]; ONLY=sys.argv[2] if len(sys.argv)>2 else ''; FR=[int(x) for x in sys.argv[3].split(',')] if len(sys.argv)>3 else range(12)
W,H=240,300
# BACK=1: من خلفه وهو يمشي نحو الأفق
BACK=Matrix.Rotation(math.radians(106),4,'Z') if os.environ.get('BACK') else Matrix()
# الاسم: الطول، نسبة الرأس، اللباس، غطاء الرأس، لحية/شيب، عصا
V={'m-kid':(.72,1.42,'shirt','hair',0,0),'m-teen':(.9,1.14,'shirt','hair',0,0),'m-adult-a':(1,1,'shirt','hair',1,0),'m-adult-b':(1,1,'thobe','shemagh',1,0),'m-kid-b':(.72,1.42,'thobe','cap',0,0),'m-elder':(.95,1.02,'thobe','shemagh',2,1),
   'f-kid':(.71,1.42,'dress','hijab',0,0),'f-teen':(.88,1.14,'dress','hijab',0,0),'f-adult-a':(.95,1.02,'dress','hijab',0,0),'f-adult-b':(.95,1.02,'abaya','hijab',0,0),'f-elder':(.9,1.04,'abaya','hijab',0,1)}
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.use_denoising=True; S.render.film_transparent=True; S.render.resolution_x=W; S.render.resolution_y=H; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Standard'; S.render.threads_mode='FIXED'; S.render.threads=2
def mat(n,c,r=.75,sheen=.0):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r
    if 'Sheen Weight' in b.inputs: b.inputs['Sheen Weight'].default_value=sheen
    return m
M={'cloth':mat('cloth',(.72,)*3,.85,.3),'skin':mat('skin',(.74,)*3,.55),'hair':mat('hair',(.018,.013,.01),.5),'grey':mat('grey',(.6,.6,.6),.7),'dark':mat('dark',(.035,.045,.07),.8),'white':mat('white',(.86,.85,.82),.85,.3),'ivory':mat('ivory',(.80,.70,.58),.85,.3),'red':mat('red',(.42,.05,.05),.85),'shoe':mat('shoe',(.10,.045,.02),.45),'eye':mat('eye',(.01,.008,.008),.2),'black':mat('black',(.012,)*3,.6),'wood':mat('wood',(.2,.09,.035),.6),'lip':mat('lip',(.36,.12,.1),.6),'gold':mat('gold',(.75,.42,.08),.35)}
def emi(n,c):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*c,1); o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],o.inputs[0]); return m
F={'cloth':emi('fc',(1,0,0)),'skin':emi('fs',(0,1,0))}; FB=emi('fb',(0,0,0))
objs=[]
def mesh(n,vs,fs,m,sub=0):
    me=bpy.data.meshes.new(n); me.from_pydata(vs,[],fs); me.materials.append(M[m]); me['m']=m
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new(n,me); S.collection.objects.link(o)
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    objs.append(o); return o
def ball(c,r,m,rot=None,seg=28):
    """كرة بأنصاف أقطار مختلفة"""
    vs=[];fs=[];R=seg//2
    for i in range(R+1):
        a=math.pi*i/R
        for j in range(seg):
            b=2*math.pi*j/seg; p=Vector((math.sin(a)*math.cos(b)*r[0],math.sin(a)*math.sin(b)*r[1],math.cos(a)*r[2]))
            if rot: p=rot@p
            vs.append(p+Vector(c))
    for i in range(R):
        for j in range(seg): fs.append((i*seg+j,(i+1)*seg+j,(i+1)*seg+(j+1)%seg,i*seg+(j+1)%seg))
    return mesh('b',vs,fs,m)
def limb(ps,rs,m,seg=20):
    """أنبوب ناعم يمر بالنقاط بأنصاف أقطار متغيرة، بنهايتين كرويتين"""
    P=[];Q=[];n=10
    pts=[Vector(p) for p in ps]
    for i in range(len(pts)-1):
        a=pts[max(0,i-1)];b=pts[i];c=pts[i+1];d=pts[min(len(pts)-1,i+2)]
        for k in range(n):
            t=k/n; P.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)); Q.append(rs[i]+(rs[i+1]-rs[i])*(t*t*(3-2*t)))
    P.append(pts[-1]);Q.append(rs[-1])
    d0=(P[0]-P[1]).normalized(); d1=(P[-1]-P[-2]).normalized(); cap=[math.radians(x) for x in(80,55,30)]
    P=[P[0]+d0*Q[0]*math.sin(a) for a in cap]+P+[P[-1]+d1*Q[-1]*math.sin(a) for a in reversed(cap)]; Q=[Q[0]*math.cos(a) for a in cap]+Q+[Q[-1]*math.cos(a) for a in reversed(cap)]
    vs=[];fs=[];up=Vector((.13,1,.07)).normalized()
    for i,p in enumerate(P):
        t=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized(); u=t.cross(up).normalized(); w=t.cross(u)
        for j in range(seg): a=2*math.pi*j/seg; vs.append(p+(u*math.cos(a)+w*math.sin(a))*Q[i])
    for i in range(len(P)-1):
        for j in range(seg): fs.append((i*seg+j,(i+1)*seg+j,(i+1)*seg+(j+1)%seg,i*seg+(j+1)%seg))
    fs+= [tuple(range(seg)),tuple(range(len(vs)-seg,len(vs)))]
    return mesh('l',vs,fs,m)
def robe(rows,m,seg=56,fold=0.,legs=None,open_=None):
    """ثوب: حلقات من أعلى إلى أسفل (ارتفاع، عرض، عمق، إزاحة أمامية). legs يدفع القماش مع الخطوة"""
    vs=[];fs=[]
    for i,(z,rx,ry,ox) in enumerate(rows):
        k=i/(len(rows)-1)
        for j in range(seg):
            a=2*math.pi*j/seg; f=1+fold*k*k*math.sin(a*9+1.3)+fold*.6*k*k*math.sin(a*5); x=math.cos(a)*rx*f+ox; y=math.sin(a)*ry*f
            if legs and k>.35:
                q=((k-.35)/.65)**1.4; l=legs[0] if y>0 else legs[1]; x+=l*q*(.35+.65*abs(math.sin(a)))
            vs.append((x,y,z))
    for i in range(len(rows)-1):
        for j in range(seg): fs.append((i*seg+j,(i+1)*seg+j,(i+1)*seg+(j+1)%seg,i*seg+(j+1)%seg))
    o=mesh('r',vs,fs,m,1); s=o.modifiers.new('t','SOLIDIFY'); s.thickness=.008; return o
def build(name,fr):
    hgt,hr,fit,head,age,cane=V[name]; fem=name[0]=='f'; kid=hr>1.3
    walk=fr<10; ph=2*math.pi*fr/10 if walk else 0; cheer=fr==11; long=fit!='shirt'
    st=(.40 if not long else .24)*(1 if walk else 0)*(.75 if cane else 1); bob=(abs(math.cos(ph))*.018 if walk else 0)+(.03 if cheer else 0)
    # القياسات لطول 1. الوجه نحو +X، والجانبان على Y
    leg=.47 if not kid else .40; hipz=leg+bob; sh=.80 if not kid else .73; sw=(.115 if fem else .135)*(1.0 if not kid else .92); hz=(.893 if not kid else .872)+bob; r=(.1 if not kid else .102)*hr
    lean=.03 if not cane else .09
    T=lambda z:lean*max(0,(z-hipz))/.4
    feet=[]
    for s,p in((1,ph),(-1,ph+math.pi)):
        a=math.sin(p)*st; kn=max(0,math.sin(p+math.pi*.62))*(.85 if not long else .55)*(1 if walk else 0); L1=(leg-.03)*.5; L2=(leg-.03)*.5; hp=Vector((0,s*.052,hipz))
        k=hp+Vector((math.sin(a),0,-math.cos(a)))*L1; an=k+Vector((math.sin(a-kn),0,-math.cos(a-kn)))*L2
        if walk and an.z<.045: an.z=.045
        if not walk: an=Vector((0,s*.055,.045+(0.03 if cheer and s>0 else 0))); k=(hp+an)/2+Vector((.012,0,0))
        rr=.052 if not kid else .05
        limb([hp,k,an+Vector((0,0,.015))] if not long else [k,(k+an)/2,an+Vector((0,0,.015))],[rr*1.12,rr*.9,rr*.68] if not long else [rr*.5,rr*.6,rr*.6],'dark' if not fem else 'black'); d=Matrix.Rotation(-(a-kn)*.55 if walk else 0,3,'Y'); ball(an+Vector((.028,0,-.018)),(.058,.03,.027),'shoe',d); feet.append(an)
    lg=(feet[0].x*.62,feet[1].x*.62)
    if fit=='shirt':
        robe([(sh+.035+bob,.03,.045,T(sh)),(sh+.015+bob,.055,.10,T(sh)),(sh-.03+bob,.078,sw+.012,T(sh)),(.66+bob,.08,sw-.002,T(.66)),(.56+bob,.075,sw-.012,T(.56)),(hipz-.015,.08,sw-.008,0),(hipz-.055,.082,sw-.004,0)],'cloth')
        ball((T(hipz),0,hipz-.02),(.072,.105 if not kid else .095,.06),'dark')
    else:
        lo=.075 if fit!='abaya' else .05; bw={'thobe':.115,'dress':.15,'abaya':.16}[fit]*(1 if not kid else .95); wa=sw-(.018 if fem else .002)
        robe([(sh+.035+bob,.03,.045,T(sh)),(sh+.015+bob,.055,.10,T(sh)),(sh-.03+bob,.08,sw+.012,T(sh)),(.67+bob,.085,sw,T(.67)),(.57+bob,.08,wa,T(.57)),(hipz,.092,wa+.012,0),(.33,(.092+bw*.8)/2+.012,bw*.92,0),(.2,bw*.80,bw*1.0,0),(lo,bw*.88,bw*1.06,0)],'cloth' if fit!='abaya' else 'cloth',fold=.035 if fem else .015,legs=lg)
    # الذراعان
    for s,p in((1,ph+math.pi),(-1,ph)):
        a=math.sin(p)*(.42 if walk else 0)*(.8 if long else 1); S0=Vector((T(sh),s*(sw-.012),sh-.03+bob)); wide=1.25 if fit=='abaya' else 1
        if cheer: E1=S0+Vector((.03,s*.085,.085)); H1=E1+Vector((.03,s*.015,.125))
        elif cane and s<0 and not cheer: E1=S0+Vector((.02,s*.03,-.13)); H1=E1+Vector((.13,0,-.05))
        else: E1=S0+Vector((math.sin(a)*.14,s*.022,-math.cos(a)*.14)); H1=E1+Vector((math.sin(a+.38)*.135,-s*.006,-math.cos(a+.38)*.135))
        limb([S0,E1,H1],[.040*wide,.038*wide,.036*wide],'cloth'); d=(H1-E1).normalized(); ball(H1+d*.034,(.027,.022,.032),'skin')
        if cane and s<0 and not cheer: g=H1+d*.036; b=Vector((g.x+.05+(math.sin(ph)*.03 if walk else 0),g.y,.0)); limb([g+Vector((-.02,0,.045)),g+Vector((.02,0,.05)),g+Vector((.026,0,0)),b],[.0085,.0085,.0085,.007],'wood')
    # الرأس
    hx=T(.95)+.012; C=Vector((hx,0,hz+r*.35)); limb([(T(sh),0,sh+bob),(hx-.004,0,hz-r*.5)],[.04,.036],'skin' if head!='hijab' else 'ivory'); fc=(r*.93,r*.86,r*1.05); ball(C,fc,'skin',seg=40)
    f=lambda y,z,o=0:C+Vector((fc[0]*math.sqrt(max(0,1-(y/fc[1])**2-(z/fc[2])**2))+o,y,z))
    es=.115 if kid else .09
    for s in(1,-1):
        ball(f(s*r*.34,r*.04,-.002),(r*.07,r*es,r*es*1.35),'eye'); ball(f(s*r*.30,r*.10,.004),(r*.03,r*.03,r*.035),'white')
        limb([f(s*r*.50,r*.27,.002),f(s*r*.35,r*.315,.003),f(s*r*.2,r*.28,.002)],[r*.022]*3,'grey' if age==2 else 'hair')
        if head not in('hijab','shemagh'): ball(C+Vector((-r*.02,s*r*.87,-r*.05)),(r*.13,r*.08,r*.2),'skin')
    ball(f(0,-r*.12,.004),(r*.11,r*.09,r*.1),'skin'); limb([f(-r*.2,-r*.40,.001),f(0,-r*.47,.003),f(r*.2,-r*.40,.001)],[r*.026]*3,'lip')
    if age and not fem:
        g='hair' if age==1 else 'grey'; vs=limb([f(-r*.62,-r*.30,-r*.02),f(-r*.45,-r*.66,.0),f(0,-r*.82,r*.06),f(r*.45,-r*.66,.0),f(r*.62,-r*.30,-r*.02)],[r*.06,r*.15,r*(.19 if age==1 else .27),r*.15,r*.06],g); limb([f(-r*.3,-r*.33,.0),f(0,-r*.285,.004),f(r*.3,-r*.33,.0)],[r*.04,r*.055,r*.04],g)
    if head=='hair':
        ball(C+Vector((-r*.16,0,r*.22)),(r*1.0,r*.96,r*.98),'hair',Matrix.Rotation(.22,3,'Y'),36)
        ball(C+Vector((r*.36,-r*.12,r*.74)),(r*.66,r*.74,r*.32),'hair',Matrix.Rotation(.34,3,'Y')@Matrix.Rotation(.16,3,'X'),36)
    if head=='cap': ball(C+Vector((-r*.06,0,r*.5)),(r*.95,r*.9,r*.68),'white',seg=36)
    if head=='shemagh':
        cover(C,r,'white',False); 
        for z in(.60,.72): ring(C+Vector((-r*.06,0,r*z)),r*(1.03-(z-.6)*.6),r*.98*(1.0-(z-.6)*.6),r*.055,'black')
    if head=='hijab': cover(C,r,'ivory',True)
def ring(c,a,b,w,m):
    n=40; pts=[c+Vector((math.cos(2*math.pi*i/n)*a,math.sin(2*math.pi*i/n)*b,-math.cos(2*math.pi*i/n)*w*.8)) for i in range(n)]; vs=[];fs=[]
    for i,p in enumerate(pts):
        o=(p-c); o.z=0; o.normalize()
        for j in range(10): t=2*math.pi*j/10; vs.append(p+o*math.cos(t)*w+Vector((0,0,math.sin(t)*w)))
    for i in range(n):
        for j in range(10): fs.append((i*10+j,((i+1)%n)*10+j,((i+1)%n)*10+(j+1)%10,i*10+(j+1)%10))
    mesh('ring',vs,fs,m)
def cover(C,r,m,hij):
    """غطاء الرأس: قشرة حول الرأس مفتوحة عند الوجه وتنسدل على الكتفين"""
    seg=64;R=30;vs=[];fs=[];top=1.16;low=-2.05 if hij else -1.75
    for i in range(R+1):
        k=i/R; z=top+(low-top)*k; 
        for j in range(seg):
            a=2*math.pi*j/seg-math.pi; fa=abs(a)
            if z>0: w=math.sqrt(max(0,1-(z/top)**2)); rx,ry=1.10*w,1.03*w
            elif hij: q=min(1,-z/2.05); rx,ry=1.10-.22*math.sin(min(1,q*2)*math.pi*.5)+.34*max(0,q-.4)**1.2*1.6,1.03-.2*math.sin(min(1,q*2)*math.pi*.5)+.78*max(0,q-.4)**1.1*1.45
            else: q=min(1,-z/1.75); rx,ry=1.10+.12*q,1.05+.55*q
            x=math.cos(a)*rx-.05; y=math.sin(a)*ry
            vs.append(C+Vector((x*r,y*r,z*r)))
    def hole(i,j):
        k=(i+.5)/R; z=top+(low-top)*k; a=abs(2*math.pi*(j+.5)/seg-math.pi)
        if hij: return (z-.02)**2/(.80**2)+(a/.93)**2<1
        return z<.62 and a<(1.0 if z>-.7 else 1.0+(-.7-z)*.35)
    for i in range(R):
        for j in range(seg):
            if not hole(i,j): fs.append((i*seg+j,(i+1)*seg+j,(i+1)*seg+(j+1)%seg,i*seg+(j+1)%seg))
    o=mesh('cv',vs,fs,m); s=o.modifiers.new('t','SOLIDIFY'); s.thickness=.02*r/.08; s.offset=0; b=o.modifiers.new('sm','SMOOTH'); b.factor=.5; b.iterations=5; u=o.modifiers.new('s','SUBSURF'); u.levels=u.render_levels=1
def light(n,loc,e,size,c):
    l=bpy.data.lights.new(n,'AREA'); l.energy=e; l.size=size; l.color=c; o=bpy.data.objects.new(n,l); o.location=loc; o.rotation_euler=(Vector((0,0,.5))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
light('k',(1.6,-2.0,2.4),70,1.4,(1,.95,.88)); light('f',(2.2,1.8,1.2),22,2,(.82,.9,1)); light('b',(-1.6,1.0,2.2),60,1,(1,.9,.75))
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.70,.82,1); w.node_tree.nodes['Background'].inputs[1].default_value=.42
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=1.25; co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co
az=math.radians(-52); el=math.radians(9); D=5; tgt=Vector((.0,0,.56)); co.location=tgt+Vector((math.cos(az)*math.cos(el),math.sin(az)*math.cos(el),math.sin(el)))*D; co.rotation_euler=(tgt-co.location).to_track_quat('-Z','Y').to_euler()
for name in V:
    if ONLY and name not in ONLY.split(','): continue
    for fr in FR:
        for o in objs: bpy.data.objects.remove(o,do_unlink=True)
        objs.clear(); build(name,fr); s=V[name][0]
        for o in objs: o.matrix_world=BACK@Matrix.Scale(s,4)@o.matrix_world
        S.cycles.samples=24; S.cycles.use_denoising=True; S.render.filepath=f'{OUT}/{name}_{fr:02d}.png'; bpy.ops.render.render(write_still=True)
        for o in objs: o.data.materials[0]=F.get(o.data['m'],FB)
        S.cycles.samples=12; S.cycles.use_denoising=False; S.render.filepath=f'{OUT}/{name}_{fr:02d}_m.png'; bpy.ops.render.render(write_still=True)
