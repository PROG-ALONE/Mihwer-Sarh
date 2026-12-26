"""يصوّر دليل محور من التطبيق نفسه: python tools/guide.py ar|en [login] [quick]  (يحتاج tests/serve.sh و ffmpeg). الناتج public/guide-ar.mp4 وصورته"""
import sys,subprocess,json,math,wave,struct,os,datetime as D
from playwright.sync_api import sync_playwright as P
import numpy as np
A=sys.argv[1]=='ar'; L=lambda a,e:a if A else e; FPS=24; U='http://127.0.0.1:4180/'+('?noscene' if 'login' in sys.argv else ''); TMP='/tmp/gv-'+'-'.join(sys.argv[1:]); os.makedirs(TMP,exist_ok=True); LOGIN='login' in sys.argv; QUICK='quick' in sys.argv
def sql(q): r=subprocess.run(['psql','-h','/tmp','-p','5599','-U','postgres','-d','mhsim','-v','ON_ERROR_STOP=1','-Atc',q],capture_output=True,text=True); assert not r.returncode,r.stderr; return r.stdout.strip()
MAIL='haider@example.com' if A else 'adam@example.com'
sql("delete from auth.users where email like '%@example.com' or email like '%@demo.x'")
for i,(n,p,c,t,h) in enumerate([('زهراء',245,96,6,5),('علي حسين',210,90,6,4),('مريم',150,78,4,4),('نور',95,60,2,3)] if A else [('Zahra',245,96,6,5),('Ali',210,90,6,4),('Maryam',150,78,4,4),('Noor',95,60,2,3)]):
    u=sql(f"insert into auth.users(email,email_confirmed_at) values('b{i}@demo.x',now()) returning id").split()[0]; sql(f"insert into mh.board(user_id,name) values('{u}','{n}'); insert into mh.board_days values(mh.today(),'{u}',{p},{c},{t},{h})")
TODAY=D.date.fromisoformat(sql('select mh.today()')); START=TODAY-D.timedelta(9)
caps=[];snds=[];n=0
JS="""(()=>{const h=document.documentElement;const f=document.createElement('div');f.id='fg';f.style.cssText='position:fixed;z-index:9999;left:0;top:0;width:46px;height:46px;margin:-23px;border-radius:50%;background:rgba(255,255,255,.55);border:2.5px solid rgba(15,60,70,.75);box-shadow:0 6px 18px rgba(0,0,0,.35);pointer-events:none;transform:translate(195px,900px);opacity:0';h.append(f);const s=document.createElement('style');s.textContent='::-webkit-scrollbar{display:none}';h.append(s);window.__f=(x,y,k,o)=>{f.style.transform=`translate(${x}px,${y}px) scale(${k})`;f.style.opacity=o}})()"""
with P() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars']); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1.5,locale='ar-IQ' if A else 'en-GB',timezone_id='Asia/Baghdad',service_workers='block',has_touch=True); c.add_init_script(f"localStorage.mh_lang='{'ar' if A else 'en'}';localStorage.mh_held='1'"); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e))
    ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-r',str(FPS),'-i','-','-c:v','libx264','-preset','veryfast','-crf','14','-pix_fmt','yuv444p',f'{TMP}/raw.mp4'],stdin=subprocess.PIPE)
    X=[195,900]; vis=0.
    def fr(k=1):
        global n
        for _ in range(k):
            g.clock.run_for(1000//FPS+(1 if n%3<2 else 0)); n+=1
            if not QUICK or n%12==0: ff.stdin.write(g.screenshot(type='jpeg',quality=93))
    def wait(s): fr(int(s*FPS))
    def cap(t): caps.append((n,t))
    def snd(k): snds.append((n,k))
    def fg(s=1,o=1): g.evaluate(f'__f&&__f({X[0]},{X[1]},{s},{o})')
    def move(x,y,k=11):
        x0,y0=X
        for i in range(1,k+1): e=i/k; e=e*e*(3-2*e); X[0]=x0+(x-x0)*e; X[1]=y0+(y-y0)*e; fg(1,min(1,i/4+ (1 if k<11 else 0))); fr()
    def at(sel,i=0):
        q=g.locator(sel).nth(i)
        if sel.startswith('.st'): q.evaluate('e=>e.focus({preventScroll:true})'); fr(6)
        else: q.scroll_into_view_if_needed()
        bb=q.bounding_box(); return bb['x']+bb['width']/2,bb['y']+bb['height']/2
    def tap(sel,i=0,s='tap',hold=.35,act=True):
        x,y=at(sel,i); move(x,y); fg(.78); fr(3); snd(s)
        if act: g.locator(sel).nth(i).click()
        fg(1); fr(3); wait(hold)
    def typ(sel,t):
        g.focus(sel)
        for ch in t: g.keyboard.type(ch); fr(1 if len(t)>14 else 2)
    def hide(): fg(1,0)
    def swipe(sel,dx,i=0):
        x,y=at(sel,i); move(x-dx/2,y); g.mouse.move(X[0],y); g.mouse.down(); fg(.8)
        for k in range(1,9): X[0]=x-dx/2+dx*k/8; g.mouse.move(X[0],y); fg(.8); fr()
        g.mouse.up(); snd('done'); fg(1)
    def scroll(to,s):
        a=g.evaluate('scrollY'); k=int(s*FPS)
        for i in range(1,k+1): e=i/k; e=e*e*(3-2*e); g.evaluate(f'scrollTo(0,{a+(to-a)*e})'); fr()
    g.clock.install(time=f'{START}T15:05:00+03:00'); g.goto(U); g.wait_for_timeout(1500); g.evaluate(JS); g.clock.run_for(800); g.wait_for_timeout(500)
    if LOGIN:
        def code(): tap('[type=submit]',hold=.1); g.wait_for_selector('[name=c]')
        cap(L('اكتب بريدك، ثم أرسل رمز الدخول','Type your email, then send the code')); wait(1.6); tap('[name=m]'); typ('[name=m]',MAIL); fr(5); code()
        cap(L('افتح رسالتك وانسخ الرمز','Open the message and copy the code')); hide()
        MAILBOX="""t=>{const d=document.createElement('div');d.id='mb';d.style.cssText='position:fixed;z-index:9000;left:16px;right:16px;top:70px;padding:18px 20px;border-radius:24px;background:#fff;color:#1c2730;box-shadow:0 20px 50px -14px rgba(0,0,0,.6);display:grid;gap:6px;transition:transform .5s cubic-bezier(.2,.9,.3,1.1);transform:translateY(-320px)';d.innerHTML=t;document.body.append(d);d.offsetWidth;d.style.transform='none'}"""
        g.evaluate(MAILBOX,L('<small style="color:#5b6b78">رسالة من محور</small><b style="font-size:19px">رمز دخولك</b><p style="font:700 34px/1.3 Readex Pro Variable;letter-spacing:.2em;direction:ltr;text-align:center">123456</p>','<small style="color:#5b6b78">Message from Mihwar</small><b style="font-size:19px">Your sign-in code</b><p style="font:700 34px/1.3 Readex Pro Variable;letter-spacing:.2em;text-align:center">123456</p>')); snd('add'); wait(2.6); g.evaluate("document.querySelector('#mb').style.transform='translateY(-320px)'"); wait(.6); g.evaluate("document.querySelector('#mb').remove()")
        cap(L('اكتب الرمز هنا، فتدخل بلا كلمة سر','Enter it here. No password needed')); tap('[name=c]'); typ('[name=c]','123456'); fr(6); tap('[type=submit]',s='add',hold=.1); g.wait_for_selector('.sh',timeout=20000); hide(); wait(2)
        cap(L('أو بضغطة واحدة: حسابك في Google','Or one tap: your Google account')); g.context.clear_cookies(); g.evaluate("localStorage.removeItem('mh_auth');localStorage.removeItem('mh_me')"); g.goto(U); g.wait_for_timeout(1500); g.evaluate(JS); g.clock.run_for(900); g.wait_for_timeout(500); g.evaluate("document.querySelectorAll('.gg,.gg0').forEach(b=>b.hidden=false)"); wait(1.3); tap('.gg',s='open',hold=.2,act=False); hide()
        cap(L('تفتح صفحة Google نفسها، فاختر حسابك هناك','Google opens its own page. Choose your account there'))
        g.evaluate("""t=>{const d=document.createElement('div');d.id='mb';d.style.cssText='position:fixed;z-index:9000;inset:0;background:#eef2f3;color:#1c2730;display:grid;place-content:center;justify-items:center;gap:16px;text-align:center;padding:30px';d.innerHTML='<svg width="150" height="150" viewBox="0 0 48 48" fill="none" stroke="#1f7f86" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="21" fill="#fff"/><circle cx="24" cy="19" r="6"/><path d="M13 36c1.500-6 6-8.500 11-8.500S33.500 30 35 36"/></svg><small style="color:#5b6b78">'+t[0]+'</small><b style="font-size:21px">'+t[1]+'</b>';document.body.append(d)}""",L(['رسم توضيحي','اختر حسابك، ثم «متابعة»'],['Illustration','Choose your account, then continue'])); wait(2.8)
        g.evaluate("document.querySelector('#mb').style.zIndex=9000"); g.fill('[name=m]','x'+MAIL); g.evaluate("document.querySelector('.au form [type=submit]').click()"); g.wait_for_selector('[name=c]',state='attached'); g.fill('[name=c]','123456',force=True); g.evaluate("document.querySelector('.au form [type=submit]').click()"); g.wait_for_selector('.sh',timeout=20000,state='attached'); g.wait_for_timeout(600); g.evaluate("document.querySelector('#mb')?.remove()"); snd('done')
        cap(L('وصلت. هذا أول يومك على الطريق','You are in. Day one on your road')); wait(2.6); ff.stdin.close(); ff.wait(); print('لقطات',n,'مدة',n/FPS)
    else:
        cap(L('افتح محور واكتب بريدك، ولا كلمة سر تحفظها','Open Mihwar and type your email. No password')); wait(1.2); tap('[name=m]'); typ('[name=m]',MAIL); tap('[type=submit]',hold=.1); g.wait_for_selector('[name=c]'); cap(L('اكتب الرمز الذي وصلك في الرسالة','Enter the code from your inbox')); wait(1); typ('[name=c]','123456'); tap('[type=submit]',s='add',hold=.1); g.wait_for_selector('.sh h2'); g.wait_for_timeout(700); g.evaluate("document.querySelector('#fg')||0"); 
        cap(L('اختر من يمشي في مسارك: عمره ولباسه','Choose who walks your road')); wait(1.4); tap('#wa'); typ('#wa','28'); g.press('#wa','Tab'); fr(4); tap('.sh [data-a=w-f][data-v=b]',s='pop',hold=.9); g.wait_for_timeout(300); wait(.8); tap('.sh [data-a=who]',hold=.4)
        cap(L('مدينتك تحدد مواقيت الصلاة ومنظر السماء','Your city sets prayer times and the scenery')); wait(.8); tap('.sh [data-a=city]',s='open',hold=.6); tap('#cq'); typ('#cq',L('الرمادي','Ramadi')); tap('.sh:last-of-type #cl button',s='pop',hold=.6); tap('.sh [data-a=next]',hold=.4)
        cap(L('ابدأ بثلاث عادات تكفيك','Start with three habits')); wait(1); tap('.sh [data-a=h][data-v="0:2"]',s='pop',hold=.4); tap('.sh [data-a=done]',s='add',hold=.2); g.wait_for_timeout(1800); hide(); wait(1.2)
        cap(L('هذا يومك: طريق من الفجر إلى الليل، بسماء مدينتك','Your day is a road, from dawn to night')); wait(1.6); scroll(560,3.2); scroll(1080,3.2); wait(.4); scroll(0,1.6)
        cap(L('التاريخان في الأعلى، ونسبة يومك ونقاطك','Both dates on top, with your percent and points')); wait(2)
        cap(L('أنجزت؟ اضغط المحطة فيضيء الطريق','Done? Tap the stop and the road lights up')); tap('.st.pray .dot',0,'done',2)
        cap(L('عبادتي: تبدأ بالصلوات، ثم السنن، ثم الأذكار، خطوة خطوة','Worship grows step by step: prayers, sunnah, then adhkar')); g.evaluate('scrollTo(0,0)'); fr(4); tap('[data-a=worship]',s='open',hold=2.2); tap('.ldr [data-a=up][data-v=raw]',s='pop',hold=.9); g.keyboard.press('Escape'); snd('close'); wait(.7)
        cap(L('سجّل الفرض، ثم اختر كم صليت من السنن','Log the fard, then choose the sunnah you prayed')); tap('.st.pray .dot',1,'done',1.1); g.wait_for_selector('.slh'); wait(.4); tap('.slh [data-k=r2][data-v="4"]',s='pop',hold=.4); tap('.slh [data-k=r3][data-v="2"]',s='pop',hold=.8); tap('.slh [data-a=ok]',s='done',hold=1); hide(); g.evaluate('scrollTo(0,0)')
        cap(L('رفيق مساعدك: اكتب له كما تتكلم','Rafiq helps: write the way you speak')); tap('#fab',s='open',hold=.7); tap('#ci'); typ('#ci',L('ذكرني أتصل بالطبيب اليوم الساعة 6 مساء','remind me to call the doctor today at 6 pm')); g.keyboard.press('Enter'); snd('pop'); wait(1.5); tap('.cd2 [data-a=c-ok]',s='add',hold=.8); g.keyboard.press('Escape'); snd('close'); wait(.5)
        cap(L('واضغط رفيق مطولاً: سجّل بصوتك أو اكتب','Hold Rafiq: say it or write it')); x,y=at('#fab'); move(x,y); fg(.75); g.mouse.move(x,y); g.mouse.down(); fr(12); g.mouse.up(); snd('open'); fg(1); wait(1.7); g.keyboard.press('Escape'); fr(4)
        cap(L('المهام: اكتب المهمة ووقتها في سطر واحد','Tasks: type the task and its time on one line')); tap('#nav [data-v=tasks]',s='nav',hold=.5); tap('.quick input'); typ('.quick input',L('مراجعة الدرس 9 م','Review the lesson 9 pm')); g.keyboard.press('Enter'); snd('add'); wait(1); cap(L('اسحب الشريط لتنجزها','Swipe the bar to finish it')); swipe('.bar[data-id]',-210 if A else 210,1); wait(1.2)
        cap(L('العادات: كل سحبة كوب أو صفحة','Habits: each swipe adds a cup or a page')); tap('#nav [data-v=habits]',s='nav',hold=.6)
        for _ in range(3): swipe('.bar.h',-150 if A else 150,0); wait(.35)
        wait(.6); cap(L('الرؤية: كل هدف مجسم يكتمل أمامك','Vision: every goal is a 3D model that builds up')); tap('#nav [data-v=vision]',s='nav',hold=.6); tap('[data-a=v-new]',s='open',hold=.7); tap('.sh .opts [data-v="0"]',s='pop',hold=.6); tap('.sh.form [data-a=ok]',s='add',hold=.9); hide(); g.evaluate('scrollTo(0,0)'); wait(1); 
        g.evaluate("scrollTo(0,0)"); uid=sql(f"select id from auth.users where email='{MAIL}'"); g.wait_for_timeout(600); g.clock.run_for(2000); g.wait_for_timeout(600)
        # تسعة أيام من الاستعمال
        for k in range(1,9):
            d=START+D.timedelta(k); ms=lambda dd,h,m=0:int(D.datetime(dd.year,dd.month,dd.day,h,m,tzinfo=D.timezone(D.timedelta(hours=3))).timestamp()*1000); it=[(f's:{d}','sleep',{'d':str(d),'bed':ms(d-D.timedelta(1),23,(k*7)%30),'wake':ms(d,6,20+(k*5)%25),'nap':[0,20][k%2]}),(f'p:{d}','pray',{'d':str(d),'x':{x:ms(d,12) for x in ['f','d','a','m','i','am','pm'][:7 if k%3 else 5]}|{'r1':2,'r2':4,'r3':2,'r4':2,'r5':2}})]+[(f'gt{k}{j}','task',{'t':L('مهمة','Task'),'d':str(d),'p':0,'o':1,'done':ms(d,9+j)}) for j in range(3)]
            gid=[x.split('|') for x in sql(f"select id,data->>'goal' from mh.items where user_id='{uid}' and kind='habit'").split('\n')]
            for h,q in gid: it.append((f'l:{h}:{d}','log',{'h':h,'d':str(d),'v':float(q) if k!=3 else 1,'at':ms(d,10)}))
            for i,kd,x in it: sql(f"insert into mh.items(user_id,id,kind,data,mtime,rev) values('{uid}','{i}','{kd}','{json.dumps(x,ensure_ascii=False)}',{ms(d,20)},nextval('mh.rev')) on conflict do nothing")
        goal=sql(f"select id from mh.items where user_id='{uid}' and kind='goal' limit 1")
        if goal:
            for k in range(1,8): d=START+D.timedelta(k); sql(f"insert into mh.items(user_id,id,kind,data,mtime,rev) values('{uid}','l:{goal}:{d}','log','{json.dumps({'h':goal,'d':str(d),'v':1})}',5,nextval('mh.rev')) on conflict do nothing")
        cap(L('وبعد أيام يكبر مع كل خطوة','Days later it grows with every step')); g.clock.fast_forward(int(((TODAY-START).days*24-7.4)*3600*1000)); g.evaluate("dispatchEvent(new Event('online'))"); g.wait_for_timeout(1200); g.clock.run_for(600); g.wait_for_timeout(500); g.clock.run_for(300); wait(2.6)
        g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(300); g.clock.run_for(500)
        if g.locator('.sh').count(): cap(L('بعد أسبوع من المحافظة تُفتح لك درجة جديدة','After a week of keeping it, a new step opens')); wait(3); g.keyboard.press('Escape'); snd('close'); wait(.6)
        cap(L('ولكل هدف قصة تشاهدها وتنزلها فيديو','Each goal has a story you can watch and download as video')); tap('.nsky-g button',s='open',hold=.8); tap('[data-a=story]',s='open',hold=.1); hide(); g.wait_for_selector('#story'); wait(7.5); tap('.sty-x',s='close',hold=.3); g.keyboard.press('Escape'); wait(.4)
        cap(L('آخر الطريق بطاقة نومك وقيلولتك','At the end of the road: your sleep and nap')); tap('#nav [data-v=path]',s='nav',hold=.2); hide(); g.wait_for_timeout(500); wait(.8); y=g.evaluate("document.querySelector('#slc').getBoundingClientRect().top+scrollY-240"); scroll(y,2.6); tap('[data-a=sc-n][data-v="20"]',s='pop',hold=.4); tap('[data-a=sc-ok]',s='done',hold=1.2); hide(); scroll(0,1.2)
        cap(L('سجلّ عبادتك: صلواتك وسننك وأيامك','Your record: prayers, sunnah and days')); tap('[data-a=worship]',s='open',hold=1.2); hide()
        for i in range(1,45): g.evaluate(f"document.querySelector('.wsh .sh-b').scrollTop={i*16}"); fr()
        wait(1.4); g.keyboard.press('Escape'); snd('close'); wait(.5)
        cap(L('الصدارة: نقاطك بين الناس، بلا تفاصيلك','Board: your points, never your details')); tap('#nav [data-v=board]',s='nav',hold=.4); g.wait_for_timeout(500); wait(.8); tap('.joinb .btn',s='open',hold=.5); tap('#bn'); typ('#bn',L('حيدر','Adam')); tap('.sh [data-a=ok]',s='add',hold=.1); g.wait_for_timeout(1200); g.clock.run_for(300); g.wait_for_timeout(500); hide(); wait(1); scroll(330,1.4); wait(1.2); g.evaluate('scrollTo(0,0)')
        cap(L('المختبر: نمط النوم الأنسب لك، وتقاريرك وتصديرها','Lab: your best sleep rhythm, reports and export')); tap('[data-a=settings]',s='open',hold=.6); tap('.sh [data-a=lab]',s='open',hold=1.8); q=g.locator('.labs .sh-b'); 
        for i in range(1,37): g.evaluate(f"document.querySelector('.labs .sh-b, .labs section').scrollTop={i*15};[...document.querySelectorAll('.labs *')].forEach(e=>{{if(e.scrollHeight>e.clientHeight+80&&getComputedStyle(e).overflowY!='visible')e.scrollTop={i*15}}})"); fr()
        wait(1); g.keyboard.press('Escape'); g.keyboard.press('Escape'); hide(); fr(6); tap('#nav [data-v=path]',s='nav',hold=.1); hide(); g.wait_for_timeout(400)
        cap(L('محور: يومك طريق، فابدأ أول محطة','Mihwar: your day is a road. Take the first stop')); scroll(300,1.6); wait(2.2); ff.stdin.close(); ff.wait(); print('لقطات',n,'مدة',n/FPS)
    # بطاقات الشرح
    q=b.new_page(viewport={'width':720,'height':1480}); font=open('node_modules/@fontsource-variable/readex-pro/files/readex-pro-arabic-wght-normal.woff2','rb').read(); import base64; f2=open('node_modules/@fontsource-variable/readex-pro/files/readex-pro-latin-wght-normal.woff2','rb').read()
    q.set_content(f"<style>@font-face{{font-family:R;font-weight:160 700;src:url(data:font/woff2;base64,{base64.b64encode(font).decode()});unicode-range:U+0600-06FF,U+FE70-FEFF}}@font-face{{font-family:R;font-weight:160 700;src:url(data:font/woff2;base64,{base64.b64encode(f2).decode()});unicode-range:U+0000-00FF}}*{{margin:0}}body{{width:720px;height:1480px;background:radial-gradient(90% 40% at 50% 0,#14505c,transparent),linear-gradient(#0c3440,#071c26);font-family:R;color:#fff;direction:{'rtl' if A else 'ltr'}}}h1{{height:176px;display:grid;place-items:center;text-align:center;font-size:35px;line-height:1.5;font-weight:600;padding:0 44px;text-wrap:balance}}</style><h1></h1>"); q.wait_for_timeout(300)
    for i,(k,t) in enumerate(caps): q.evaluate("t=>{document.querySelector('h1').textContent=t}",t); q.screenshot(path=f'{TMP}/c{i}.png')
    b.close()
if QUICK: sys.exit()
# الصوت: النغمات نفسها التي في src/sound.ts
SR=44100; au=np.zeros(int(SR*(n/FPS+1.5))); P5=[293.7,329.6,392,440,523.3,587.3,659.3,784]
def note(f,at,v,ln=.42):
    for m,gn,l in((1,1,ln),(2.01,.22,ln*.5),(5.4,.1,.06)): t=np.arange(int(SR*l))/SR; e=np.minimum(t/.006,1)*np.exp(-t/l*6.5); i=int(at*SR); au[i:i+len(t)]+=np.sin(2*np.pi*f*m*t)*e*v*gn
for k,s in snds:
    t=k/FPS
    if s=='tap': note(P5[1],t,.06,.1)
    elif s in('nav','close'): note(P5[3 if s=='nav' else 2],t,.09,.2)
    elif s=='open': note(P5[3],t,.07,.2)
    elif s=='pop': note(P5[6],t,.11,.2)
    elif s=='add': note(P5[2],t,.12,.26); note(P5[4],t+.07,.12,.32)
    else: note(P5[4],t,.15,.34); note(P5[7],t+.085,.14,.55)
d=int(.11*SR); wet=au.copy(); wet[d:]+=au[:-d]*.22; wet[2*d:]+=au[:-2*d]*.07; w=wave.open(f'{TMP}/a.wav','wb'); w.setparams((1,2,SR,0,'NONE','')); w.writeframes((np.clip(wet*1.5,-1,1)*32767).astype('<i2').tobytes()); w.close()
with open(f'{TMP}/l.txt','w') as f:
    for i,(k,t) in enumerate(caps): f.write(f"file 'c{i}.png'\nduration {((caps[i+1][0] if i+1<len(caps) else n)-(k if i else 0))/FPS}\n")
    f.write(f"file 'c{len(caps)-1}.png'\n")
o=f"public/{'login' if LOGIN else 'guide'}-{sys.argv[1]}"
m=subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',f'{TMP}/l.txt','-i',f'{TMP}/raw.mp4','-i',f'{TMP}/a.wav','-filter_complex',f"[0]fps={FPS}[b];color=black:s=585x1266,format=gray,geq=lum='255*lte(hypot(max(0,34-min(X,584-X)),max(0,34-min(Y,1265-Y))),34)',trim=end_frame=1,loop=-1:1[m];[1]fps={FPS},format=yuva444p[v];[v][m]alphamerge[r];[b][r]overlay=(W-w)/2:184:shortest=1,format=yuv420p[o]",'-map','[o]','-map','2:a','-c:v','libx264','-preset','slow','-crf','25','-tune','animation','-c:a','aac','-b:a','80k','-movflags','+faststart','-t',str(n/FPS),o+'.mp4']); assert not m.returncode
subprocess.run(['ffmpeg','-y','-loglevel','error','-ss',str(caps[2 if LOGIN else 7][0]/FPS+1),'-i',o+'.mp4','-frames:v','1','-q:v','5',o+'.jpg'])
