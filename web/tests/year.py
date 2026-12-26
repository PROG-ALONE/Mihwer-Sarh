"""محاكاة سنة: مستخدمون حقيقيون على الواجهة، ساعة متقدمة يوماً يوماً، وحساب مستقل لكل رقم. يحتاج tests/serve.sh"""
import random,re,json,sys,time,datetime as D,subprocess
from playwright.sync_api import sync_playwright as P
U='http://127.0.0.1:4180/'; START=D.date(2025,12,26); DAYS=int(sys.argv[2]) if len(sys.argv)>2 else 365; who=sys.argv[1]; bad=[]; checks=0
def ok(n,c,x=''):
    global checks; checks+=1
    if not c: bad.append(n); print('FAIL',n,x,flush=True)
def sql(q): return subprocess.run(['psql','-h','/tmp','-p','5599','-U','postgres','-d','mhsim','-Atc',q],capture_output=True,text=True).stdout.strip()
MON=['كانون الثاني','شباط','آذار','نيسان','أيار','حزيران','تموز','آب','أيلول','تشرين الأول','تشرين الثاني','كانون الأول']
class H:  # الحساب المستقل
    def __init__(s,name,kind,goal,frm,ws=5): s.n=name;s.k=kind;s.g=goal;s.f=frm;s.v={};s.skip=set();s.ws=ws
    def wk(s,d): return d-D.timedelta((d.weekday()-s.ws)%7)
    def met(s,d): return d in s.v and (s.v[d]<=s.g if s.k=='quit' else s.v[d]>=s.g)
    def ratio(s,d): return (1 if s.met(d) else 0) if s.k=='quit' else min(1,s.v.get(d,0)/s.g)
    def inw(s,a,b): return sum(s.met(a+D.timedelta(i)) for i in range((b-a).days+1))
    def must(s,d):
        if d<s.f or d in s.skip: return False
        if s.k!='week': return True
        a=s.wk(d); b4=s.inw(a,d-D.timedelta(1)) if d>a else 0
        if d not in s.v and b4>=s.goalw: return False
        return s.met(d) or 7-(d-a).days<=s.goalw-b4
    def stats(s,t):
        cur=best=tot=n=0
        if s.k=='week':
            a=s.wk(s.f); seq=[]
            while a<=t:
                e=a+D.timedelta(6); good=s.inw(a,min(e,t))>=s.goalw; seq.append(True if good else (None if e>=t else False)); a+=D.timedelta(7)
        else:
            seq=[True if s.met(s.f+D.timedelta(i)) else (None if s.f+D.timedelta(i) in s.skip or s.f+D.timedelta(i)==t else False) for i in range((t-s.f).days+1)]
        for x in seq:
            if x is None: continue
            n+=1
            if x: cur+=1;tot+=1;best=max(best,cur)
            else: cur=0
        return cur,best,tot,round(100*tot/n+1e-9) if n else 0
def score(hs,d):
    m=[h for h in hs if h.must(d)]; return sum(h.ratio(d) for h in m)/len(m) if m else None
def js_round(x): return int(x+0.5)
def month(hs,t):
    a=t.replace(day=1); xs=[score(hs,a+D.timedelta(i)) for i in range(t.day)]; xs=[x for x in xs if x is not None]; return (js_round(100*sum(xs)/len(xs)) if xs else 0, sum(1 for x in xs if x>1-1e-9))
def page(b,W,tz,hh,off): 
    c=b.new_context(viewport={'width':W,'height':844},timezone_id=tz,locale='ar-IQ',has_touch=W<700,service_workers='block',reduced_motion='reduce'); c.grant_permissions(['notifications'],origin=U[:-1]); c.add_init_script("localStorage.mh_morn='9999';const o=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return k==='webgl'?null:o.call(this,k,...a)}"); g=c.new_page(); g.errs=[]; g.on('pageerror',lambda e:g.errs.append(str(e))); g.set_default_timeout(8000)
    g.clock.install(time=D.datetime.fromisoformat(f'{START}T{hh}:00{off}')); return g
def login(g,m): g.goto(U); g.fill('[name=m]',m); g.click('[type=submit]'); g.fill('[name=c]','123456'); g.click('[type=submit]'); g.wait_for_selector('#nav')
def go(g,t):
    if t=='remind': g.click('#nav [data-v=tasks]'); g.click('.todo [data-r=buy]')
    else: g.click(f'#nav [data-v={t}]')
    g.clock.run_for(40)
def plus(g): g.click('#fab',button='right'); g.click('#hold [data-a=h-text]')
def bar(n): return f'.bar.h:has(b:text-is("{n}"))'
def done(g,n): g.click(bar(n)+' .bar-c'); g.clock.run_for(30)
def dismiss(g):
    while g.locator('.sh').count(): g.keyboard.press('Escape'); g.clock.run_for(20)
def pad(g,v):
    for c in str(v): g.click(f'.keys [data-v="{c}"]')
    g.click('.keys .ok'); g.clock.run_for(40)
def menu(g,n,a): g.evaluate("""([n,a])=>{const b=[...document.querySelectorAll('.bar.h')].find(x=>x.querySelector('b').textContent===n);b.classList.add('open');b.querySelector(`[data-a=${a}]`).click()}""",[n,a]); g.clock.run_for(40)
def settle(g): 
    for _ in range(30):
        g.clock.run_for(1000); g.wait_for_timeout(25)
        if g.get_attribute('#sync','data-s')=='ok': return True
    return False
def compare(g,hs,t,tag):
    go(g,'habits'); g.click('[data-a=htab][data-v=stats]'); g.clock.run_for(40); k=g.eval_on_selector_all('.card.mid .kp b','e=>e.map(x=>x.textContent)'); r,pf=month(hs,t); ok(f'{tag} نسبة الشهر',g.locator('.card.mid .ring b').text_content()==f'{r}%',(g.locator('.card.mid .ring b').text_content(),r)); ok(f'{tag} الأيام الكاملة',k[1]==str(pf),(k,pf)); ok(f'{tag} أفضل سلسلة',k[0]==str(max(h.stats(t)[1] for h in hs)),(k[0],[h.stats(t)[1] for h in hs]))
    for h in hs:
        g.click(f'.ln[data-a=h-stat]:has-text("{h.n}")'); g.clock.run_for(40); v=g.eval_on_selector_all('.sh .kps .kp b','e=>e.map(x=>x.textContent)'); s=h.stats(t); ok(f'{tag} {h.n}',(v[1],v[2],v[3])==(str(s[2]),str(s[0]),str(s[1])),(v,s)); 
        if h.k!='week': tt=re.search(r'(?:المجموع|Total) ([\d,.]+)',g.locator('.sh .card:has(.ht) .mut').text_content())[1].replace(',',''); ok(f'{tag} مجموع {h.n}',float(tt)==sum(q for d,q in h.v.items() if d.year==t.year),(tt,sum(q for d,q in h.v.items() if d.year==t.year))); ok(f'{tag} المجموع الكلي {h.n}',abs(float(v[5].replace(',',''))-sum(h.v.values()))<.06,(v[5],sum(h.v.values())))
        dismiss(g)
    g.click('[data-a=htab][data-v=today]'); g.clock.run_for(30)
def dbitems(m): return {r.split('|',1)[0]:json.loads(r.split('|',1)[1]) for r in sql(f"select i.id||'|'||jsonb_build_object('k',kind,'d',data,'g',gone) from mh.items i join auth.users u on u.id=i.user_id where u.email='{m}'").split('\n') if r}
def localitems(g): return {i['id']:{'k':i['kind'],'d':i['data'],'g':i['gone']} for i in g.evaluate("JSON.parse(localStorage[Object.keys(localStorage).find(k=>/^mh:/.test(k))]).items")}

def heavy(b):
    R=random.Random(1); m='sana1@t.io'; g=page(b,390,'Asia/Baghdad','20:00','+03:00'); login(g,m); sql("update mh.accounts set plan='paid'"); g.wait_for_selector('.sh'); g.click('[data-a=who]'); g.click('[data-a=next]'); g.click('.sh [data-v="0:4"]'); g.click('[data-a=h][data-v="1:0"]'); g.click('[data-a=h][data-v="1:1"]'); g.click('[data-a=done]'); g.clock.run_for(100); go(g,'habits'); plus(g); g.click('.sh [data-a=c][data-v="6"]'); g.click('.sh [data-a=h][data-v="1"]'); g.clock.run_for(30); g.click('.sh.form [data-a=ok]'); g.clock.run_for(60)
    W=H('شرب الماء','day',8,START);Q=H('قراءة كتاب','day',20,START);A=H('أذكار الصباح','day',1,START);T=H('تمرين','week',1,START);T.goalw=4;C=H('كافيين أقل','quit',2,START); hs=[W,Q,A,T,C]
    go(g,'tasks'); 
    for t,rep in (('مراجعة الأسبوع اليوم','w'),('دفع الإيجار 31','m')):
        g.fill('.quick input',t); g.press('.quick input','Enter'); g.clock.run_for(30)
    g.locator('.bar:has-text("مراجعة") .bar-t').click(); g.click('.sh [data-a=rep][data-v=w]'); g.click('.sh [data-a=ok]'); g.clock.run_for(30); g.locator('.bar:has-text("الإيجار") .bar-t').click(); g.fill('#td','2026-01-31'); g.click('.sh [data-a=rep][data-v=m]'); g.click('.sh [data-a=ok]'); g.clock.run_for(30)
    go(g,'remind'); g.click('[data-r=sub]'); g.clock.run_for(20)
    for n,d,k in (('الإنترنت','2026-01-31','m1'),('النادي','2026-01-10','m3'),('سنوية السيارة','2026-03-15','y1')):
        plus(g); g.click(f'.sh [data-a=pre]:has-text("{n}")'); g.fill('#ud',d); g.click(f'.sh [data-a=k][data-v={k}]'); g.click('.sh [data-a=r][data-v="3"]'); g.click('.sh .btn.c'); g.clock.run_for(60)
    dismiss(g); subs={'الإنترنت':[D.date(2026,1,31),1,31],'النادي':[D.date(2026,1,10),3,10],'سنوية السيارة':[D.date(2026,3,15),12,15]}; ren={k:0 for k in subs}
    rent=[D.date(2026,1,31)]; review=[START]; ntask=0; taskdone={}; taskall={}; pr={}; steps=0
    g.evaluate("localStorage.mh_push='1'"); prev=None; t0=time.time()
    for i in range(DAYS):
        t=START+D.timedelta(i)
        if i: g.clock.fast_forward(86400000); g.clock.run_for(30)
        go(g,'habits'); ok(f'{t} اليوم الصحيح',g.locator('.strip [aria-pressed=true]').get_attribute('data-v')==str(t),g.locator('.strip [aria-pressed=true]').get_attribute('data-v'))
        if R.random()<.03:
            for h in (W,Q,A): menu(g,h.n,'h-skip'); h.skip.add(t)
        else:
            if R.random()<.86: done(g,A.n); A.v[t]=1
            x=R.random()
            if x<.7: done(g,W.n); W.v[t]=8
            elif x<.9:
                n=R.randint(1,3)
                for _ in range(n): menu(g,W.n,'h-add')
                W.v[t]=n
            if R.random()<.8: menu(g,Q.n,'h-add'); v=R.choice([5,12,20,24,30]); pad(g,v); Q.v[t]=v; 
        if g.locator(bar(T.n)).count() and R.random()<.62: done(g,T.n); T.v[t]=1
        x=R.random()
        if x<.8: done(g,C.n); C.v[t]=0
        elif x<.95:
            n=R.randint(1,3)
            for _ in range(n): menu(g,C.n,'h-add')
            C.v[t]=n
        go(g,'tasks')
        if R.random()<.6:
            ntask+=1; n=f'مهمة رقم {ntask}'; g.fill('.quick input',f'{n} الساعة {R.choice(["9:15","16:30","21:00"])}'); g.press('.quick input','Enter'); g.clock.run_for(30); taskall.setdefault(t,[]).append(n)
            if R.random()<.8: g.click(f'.bar:has(b:text-is("{n}")) .bar-c'); g.clock.run_for(30); taskdone.setdefault(t,[]).append(n)
        if t==review[-1]: g.locator(f'.bar:not(.done):has-text("مراجعة الأسبوع") .bar-c').first.click(); g.clock.run_for(30); review.append(t+D.timedelta(7))
        if t==rent[-1]:
            g.locator('.bar:not(.done):has-text("دفع الإيجار") .bar-c').first.click(); g.clock.run_for(30); y,mm=(t.year,t.month+1) if t.month<12 else (t.year+1,1); last=(D.date(y+(mm==12),mm%12+1,1)-D.timedelta(1)).day; rent.append(D.date(y,mm,min(31,last)))
        if i%7==0:
            go(g,'remind'); g.click('[data-r=buy]'); g.clock.run_for(20); g.fill('.quick input','حليب 2، خبز، خيار 1 كغم'); g.press('.quick input','Enter'); g.clock.run_for(30); ok(f'{t} القائمة بلا تكرار',g.locator('.by').count()==3,g.locator('.by').count())
            for _ in range(3): g.click('.by .ck >> nth=0'); g.clock.run_for(250)
            ok(f'{t} اشتُريت كلها',g.locator('.by').count()==0 and g.locator('.again button').count()==3,(g.locator('.by').count(),g.locator('.again button').count()))
        near=[k for k,(d,_,_) in subs.items() if (d-t).days<=3]
        if near:
            go(g,'remind'); g.click('[data-r=sub]'); g.clock.run_for(20); ok(f'{t} تنبيه الاشتراك',g.locator('.sub.hot').count()==len(near),(g.locator('.sub.hot').count(),near))
            for k in near:
                if subs[k][0]==t or R.random()<.3:
                    g.click(f'.sub:has-text("{k}") [data-a=s-ok]'); g.clock.run_for(40); d,n,a=subs[k]; q=d.year*12+d.month-1+n; y,mm=divmod(q,12); last=(D.date(y+(mm==11),(mm+1)%12+1,1)-D.timedelta(1)).day; subs[k][0]=D.date(y,mm+1,min(a,last)); ren[k]+=1; e=subs[k][0]; s=g.locator(f'.sub:has-text("{k}") .sub-d').inner_text(); n=(e-t).days; ok(f'{t} {k} القادم',(f'{e.day} {MON[e.month-1]}' in s) or n<7,(s,e))
        if R.random()<.25:
            go(g,'path'); n=R.randint(1,5)
            for _ in range(n): g.click('.st.pray:not(.done) .dot >> nth=0'); g.clock.run_for(520); (dismiss(g) if g.locator('.slh').count() else 0)
            pr[str(t)]=n; ok(f'{t} صلوات',g.locator('.st.pray.done').count()==n)
        if (t+D.timedelta(1)).day==1 or i==DAYS-1:
            dismiss(g); compare(g,hs,t,str(t)); go(g,'path'); g.click('[data-a=cal]'); g.click('.sh [data-a=per][data-v=month]'); g.clock.run_for(40)
            tot=[]
            for j in range(t.day):
                d=t.replace(day=1)+D.timedelta(j)
                if d<START: continue
                m_=[h for h in hs if h.must(d)]; parts=[h.ratio(d) for h in m_]+[1.0 if n in taskdone.get(d,[]) else 0.0 for n in taskall.get(d,[])]+[1.0]*(d in review and d<=t and d!=review[-1])+[1.0]*(d in rent and d!=rent[-1])+([1.0]*pr.get(str(d),0)+[0.0]*(5-pr.get(str(d),0)) if pr and str(d)>=min(pr) else [])
                if parts: tot.append(sum(parts)/len(parts))
            e=js_round(100*sum(tot)/len(tot)); s=g.locator('.hero.slim p').inner_text(); ok(f'{t} شهر المسار',f'{e}%' in s,(s,e)); g.click('[data-a=per][data-v=day]'); g.clock.run_for(30)
            ok(f'{t} حُفظ',settle(g)); print(t,'فحوص',checks,'فشل',len(bad),f'{time.time()-t0:.0f}s',flush=True)
    L_,B_=localitems(g),dbitems(m); ok('الجهاز يطابق الخادم',L_==B_,(len(L_),len(B_),[k for k in set(L_)|set(B_) if L_.get(k)!=B_.get(k)][:3])); ok('سجلات العادات',sum(1 for x in B_.values() if x['k']=='log' and not x['g'])==sum(len(h.v)+len(h.skip) for h in hs)); ok('الصلوات',sum(len(x['d']['x']) for x in B_.values() if x['k']=='pray')==sum(pr.values())); ok('مرات المراجعة',sum(1 for x in B_.values() if x['k']=='task' and x['d'].get('t','').startswith('مراجعة'))==len(review)); ok('الإيجار في مواعيده',sorted(x['d']['d'] for x in B_.values() if x['k']=='task' and 'الإيجار' in x['d'].get('t',''))==[str(x) for x in rent],rent)
    ms=[]; 
    for tb in 'path tasks habits vision board habits path'.split(): ms.append(g.evaluate(f"""()=>{{const t=performance.timeOrigin;const b=document.querySelector('#nav [data-v={tb}]');const c=Date;b.click();return 0}}""")); g.clock.run_for(30)
    c=g.context.new_cdp_session(g); c.send('Performance.enable'); q=lambda:{x['name']:x['value'] for x in c.send('Performance.getMetrics')['metrics']}; a=q(); 
    for tb in 'path tasks habits vision remind board'.split(): go(g,tb)
    z=q(); per=1000*(z['TaskDuration']-a['TaskDuration'])/6; ok('السرعة بعد سنة',per<250,per); print('سرعة فتح القسم بعد سنة ms',round(per),'سجلات',len(B_),'حجم التخزين KB',g.evaluate("Object.values(localStorage).reduce((a,x)=>a+x.length,0)")//1024)
    rm=sql("select count(*),min(at at time zone 'Asia/Baghdad'),max(at at time zone 'Asia/Baghdad') from mh.reminders"); print('تذكيرات قادمة في الخادم:',rm); ok('التذكيرات وصلت الخادم',DAYS<365 or int(rm.split('|')[0])>0,rm); g.screenshot(path='/tmp/year-path.png'); go(g,'habits'); g.screenshot(path='/tmp/year-hab.png'); ok('لا أخطاء',not g.errs,g.errs[:3])
def twin(b):
    """حساب واحد على هاتف وحاسوب، مع أيام بلا إنترنت وتعديل السجل نفسه من الجهازين"""
    R=random.Random(2); m='sana2@t.io'; g=page(b,390,'Asia/Baghdad','19:00','+03:00'); login(g,m); g.wait_for_selector('.sh'); g.click('[data-a=who]'); g.click('[data-a=next]'); g.click('[data-a=h][data-v="1:0"]'); g.click('[data-a=h][data-v="1:1"]'); g.click('[data-a=done]'); settle(g); h=page(b,1280,'Asia/Baghdad','19:00','+03:00'); login(h,m); settle(h); sql("update mh.accounts set plan='paid'"); W=H('شرب الماء','day',8,START);Q=H('قراءة كتاب','day',20,START);A=H('أذكار الصباح','day',1,START); hs=[W,Q,A]; offl=0; go(g,'habits'); go(h,'habits')
    for i in range(DAYS):
        t=START+D.timedelta(i)
        if i:
            for x in (g,h): x.clock.fast_forward(86400000); x.clock.run_for(30)
        if offl==0 and R.random()<.06: offl=R.randint(2,6); g.context.set_offline(True)
        x=R.random()
        if x<.85: done(g,A.n); A.v[t]=1
        if R.random()<.8: h.clock.run_for(100); menu(h,Q.n,'h-add'); v=R.choice([10,20,25]); pad(h,v); Q.v[t]=v
        # السجل نفسه: الهاتف أولاً ثم الحاسوب بعده بدقيقة، فيبقى ما كُتب أخيراً
        if R.random()<.5: menu(g,W.n,'h-add'); W.v[t]=1
        if R.random()<.5: h.clock.run_for(61000); done(h,W.n); W.v[t]=8; g.clock.run_for(61000)
        if offl: offl-=1; 
        if offl==0: g.context.set_offline(False)
        if offl==0 and i%5==0 or i==DAYS-1:
            g.context.set_offline(False); offl=0
            for y in (g,h,g): y.evaluate("dispatchEvent(new Event('online'))"); y.wait_for_timeout(40); settle(y)
            a,b_=localitems(g),localitems(h); ok(f'{t} الجهازان متطابقان',a==b_,[ (k,a.get(k),b_.get(k)) for k in set(a)|set(b_) if a.get(k)!=b_.get(k)][:2])
        if (t+D.timedelta(1)).day==1 and offl==0 and i%2==0 or i==DAYS-1:
            for y in (g,h,g): y.evaluate("dispatchEvent(new Event('online'))"); y.wait_for_timeout(40); settle(y)
            compare(h,hs,t,f'{t} حاسوب'); compare(g,hs,t,f'{t} هاتف'); print(t,'فحوص',checks,'فشل',len(bad),flush=True)
    ok('الخادم يطابق الجهازين',localitems(g)==dbitems(m)==localitems(h)); ok('لا أخطاء',not g.errs and not h.errs,(g.errs+h.errs)[:3])
def london(b):
    """إنجليزي في لندن: توقيت صيفي، أسبوع يبدأ الإثنين، استعمال متقطع، وتعديل أيام سابقة"""
    R=random.Random(3); m='sana3@t.io'; g=page(b,390,'Europe/London','23:30','+00:00'); g.goto(U); g.evaluate("localStorage.mh_lang='en'"); login(g,m); g.wait_for_selector('.sh'); g.click('[data-a=who]'); g.click('[data-a=next]'); g.click('[data-a=h][data-v="1:0"]'); g.click('[data-a=h][data-v="1:1"]'); g.click('[data-a=done]'); g.clock.run_for(50); sql("update mh.accounts set plan='paid'"); g.click('[data-a=settings]'); g.click('.sh [data-a=sec][data-v=look]'); g.click('.sh [data-a=ws]'); g.click('.sh:last-of-type [data-v="1"]'); dismiss(g); W=H('Drink water','day',8,START,0);Q=H('Read a book','day',20,START,0);A=H('Morning adhkar','day',1,START,0); hs=[W,Q,A]; go(g,'habits')
    for i in range(DAYS):
        t=START+D.timedelta(i)
        if i:
            # نبقى عند 23:30 بالتوقيت المحلي حتى يوم تغيير الساعة
            h=24+(1 if t==D.date(2026,10,25) else -1 if t==D.date(2026,3,29) else 0); g.clock.fast_forward(h*3600000); g.clock.run_for(30); ok(f'{t} يوم صحيح',g.locator('.strip [aria-pressed=true]').get_attribute('data-v')==str(t),g.locator('.strip [aria-pressed=true]').get_attribute('data-v')); ok(f'{t} بداية الأسبوع',D.date.fromisoformat(g.locator('.strip button').first.get_attribute('data-v')).weekday()==0)
        if R.random()<.5: continue
        for h_ in (W,A):
            if R.random()<.9: done(g,h_.n); h_.v[t]=h_.g
        if i>2 and R.random()<.4:  # يسجّل أمس
            y=t-D.timedelta(1)
            if y.weekday()!=6 and y not in A.v: g.click(f'.strip [data-v="{y}"]'); g.clock.run_for(20); done(g,A.n); A.v[y]=1; g.click(f'.strip [data-v="{t}"]'); g.clock.run_for(20)
        if (t+D.timedelta(1)).day<3: compare(g,hs,t,f'{t} لندن')
    compare(g,hs,t,'آخر السنة لندن'); ok('حُفظ',settle(g)); ok('لا أخطاء',not g.errs,g.errs[:3])
def buyer(b):
    """تجربة 48 ساعة تنتهي، يقرأ ولا يكتب، ثم يُفعّل بكود ويكمل السنة على هدف بـ12 خطوة"""
    m='sana4@t.io'; g=page(b,390,'Asia/Baghdad','18:00','+03:00'); login(g,m); g.wait_for_selector('.sh'); g.click('[data-a=who]'); g.click('[data-a=next]'); g.click('[data-a=h][data-v="1:0"]'); g.click('[data-a=h][data-v="1:1"]'); g.click('[data-a=done]'); g.clock.run_for(50); settle(g); a=page(b,1100,'Asia/Baghdad','18:00','+03:00'); a.goto(U); a.fill('[name=m]','boss@test.io'); a.click('[type=submit]'); a.fill('[name=c]','123456'); a.click('[type=submit]'); a.wait_for_selector('.ag')
    sql(f"update mh.accounts set trial_until=now()-interval '1 minute' where user_id=(select id from auth.users where email='{m}')"); g.clock.fast_forward(172800000); g.evaluate("dispatchEvent(new Event('mh-me'))"); g.wait_for_timeout(300); g.clock.run_for(300); go(g,'habits'); ok('يرى بياناته بعد التجربة',g.locator('.bar.h').count()==3); n=len(dbitems(m)); g.click('.bar.h .bar-c >> nth=0'); g.clock.run_for(60); ok('لوحة التفعيل','انتهت مدة التجربة' in g.locator('.sh h2').inner_text()); ok('لم يُكتب شيء',len(dbitems(m))==n)
    a.click('#at [data-v=code]'); a.click('[data-a=new]'); a.clock.run_for(30); a.click('.sh [data-a=d][data-v="365"]'); a.click('.sh [data-a=ok]'); a.wait_for_selector('.code'); g.fill('#cd',a.locator('.code').inner_text()); g.click('[data-a=redeem]'); g.wait_for_timeout(400); g.clock.run_for(100); dismiss(g); ok('سنة مفعّلة',sql(f"select round(extract(epoch from paid_until-now())/86400) from mh.accounts a join auth.users u on u.id=a.user_id where email='{m}'")=='365')
    g.clock.fast_forward(432000000); g.clock.run_for(60); go(g,'vision'); 
    while g.locator('.mv2 b').inner_text()!='2026': g.click('[data-a=v-year][data-v="1"]'); g.clock.run_for(30)
    g.click('[data-a=v-new] >> nth=0'); g.clock.run_for(400); g.click('.sh [data-a=own]'); g.clock.run_for(400); g.fill('#gn','12 كتاباً'); g.click('.mg [data-v="0"]'); g.click('.mg [data-v="11"]'); g.fill('#gs','\n'.join(f'كتاب {i+1}' for i in range(12))); g.click('.sh [data-a=ok]'); g.clock.run_for(60); ok('خطوة لكل شهر',all(g.locator(f'.mc[data-m="{k}"] .st1').count()==1 for k in range(12)))
    for k in range(12):
        ok(f'شهر {k+1} على العجلة',g.locator('.mc.cur').get_attribute('data-m')==str(k),g.locator('.mc.cur').get_attribute('data-m')); g.click(f'.mc[data-m="{k}"] .bar-c'); g.clock.run_for(60); e=js_round(100*(k+1)/12); ok(f'نسبة شهر {k+1}',g.locator('.wy').text_content()==f'{e}%',(g.locator('.wy').text_content(),e))
        if k<11:
            for _ in range(31 if k in(0,2,4,6,7,9) else 28 if k==1 else 30): g.clock.fast_forward(86400000)
            g.clock.run_for(60)
    g.screenshot(path='/tmp/year-vision.png'); ok('وصل إلى هدفه','وصلت' in g.locator('.gbs').inner_text()); ok('لا أخطاء',not g.errs and not a.errs,(g.errs+a.errs)[:3])
with P() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    try: {'heavy':heavy,'twin':twin,'london':london,'buyer':buyer}[who](b)
    except Exception as e: bad.append('توقف'); print('توقف',str(e)[:900])
    b.close()
print(f'{who}: {checks-len(bad)} نجاح، {len(bad)} فشل',bad[:12])
