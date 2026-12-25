"""فحص الواجهة كاملة: دخول، مهام، عادات، رؤية، تذكير، جهازان، أدمن، إنجليزي. يحتاج tests/serve.sh"""
import re,json,urllib.request
from datetime import datetime
from playwright.sync_api import sync_playwright as P
U='http://127.0.0.1:4180/'; R=[]
def ok(n,c,x=''): R.append((bool(c),n)); print(('PASS ' if c else 'FAIL ')+n,'' if c else x)
def ctx(b,W=390,h=844,t='2026-12-25T14:20:00+03:00',loc='ar-IQ'):
    c=b.new_context(viewport={'width':W,'height':h},timezone_id='Asia/Baghdad',locale=loc,has_touch=W<700,service_workers='block'); g=c.new_page(); g.errs=[]
    g.on('pageerror',lambda e:g.errs.append(str(e))); g.clock.install(time=datetime.fromisoformat(t)); return g
def login(g,m):
    g.goto(U); g.fill('[name=m]',m); g.click('[type=submit]'); g.wait_for_selector('[name=c]'); g.fill('[name=c]','١٢٣٤٥٦' if m.startswith('ar') else '123456'); g.click('[type=submit]')
def go(g,t): g.click(f'#nav [data-v={t}]'); g.clock.run_for(400)
def swipe(g,sel,dx,ms=80,steps=6):
    x=g.locator(sel).first; x.scroll_into_view_if_needed(); b=x.bounding_box(); X=b['x']+b['width']/2; Y=b['y']+b['height']/2; g.mouse.move(X,Y); g.mouse.down()
    for i in range(1,steps+1): g.mouse.move(X+dx*i/steps,Y); g.clock.run_for(ms//steps); 
    g.mouse.up(); g.clock.run_for(500)
with P() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    g=ctx(b); g.goto(U); ok('شاشة الدخول',g.locator('.au h1').inner_text()=='مِحوَر'); g.screenshot(path='/tmp/auth.png')
    g.fill('[name=m]','x@limit.io'); g.click('[type=submit]'); g.wait_for_timeout(300); ok('حد الإرسال يظهر',"انتظر" in g.locator('.err').inner_text())
    login(g,'ar1@t.io'); g.wait_for_selector('.sh h2'); ok('ترحيب أول مرة','أهلاً' in g.locator('.sh h2').inner_text()); g.clock.run_for(400); g.screenshot(path='/tmp/wel.png')
    g.click('[data-a=city]'); g.clock.run_for(400); g.fill('#cq','الرم'); g.click('.sh:last-of-type .opts button'); g.clock.run_for(400); g.click('[data-a=next]'); g.clock.run_for(100); g.screenshot(path='/tmp/wel2.png'); g.click('[data-a=done]'); g.clock.run_for(600)
    ok('المسار ظاهر',g.locator('#road li').count()>=7,g.locator('#road li').count())
    # صلاة
    g.click('.st.pray .dot >> nth=0'); g.clock.run_for(300); ok('تسجيل صلاة',g.locator('.st.pray.done').count()==1)
    g.click('#toast button'); g.clock.run_for(300); ok('تراجع',g.locator('.st.pray.done').count()==0)
    # مهام
    go(g,'tasks'); g.fill('.quick input','راجع الطبيب غداً 5 م'); g.clock.run_for(50); ok('تلميح الكتابة','غداً' in g.locator('.qh').inner_text() and '5:00 م' in g.locator('.qh').inner_text()); g.press('.quick input','Enter'); g.clock.run_for(300)
    g.fill('.quick input','تسليم التقرير الساعة 4 م عاجل'); g.press('.quick input','Enter'); g.clock.run_for(300); ok('مهمة اليوم',g.locator('.bar >> text=تسليم التقرير').count()==1)
    ok('القادمة',g.locator('[data-g=soon]').count()==1)
    swipe(g,'.bar[data-id]',-180); ok('سحب ينجز',g.locator('.bar.done').count()==1); go(g,'path'); ok('المهمة على المسار منجزة',g.locator('.st.task.done').count()==1); go(g,'tasks')
    g.click('.bar.done .bar-c'); g.clock.run_for(300); ok('إلغاء الإنجاز',g.locator('.bar.done').count()==0)
    g.locator('.bar-t').first.click(); g.clock.run_for(400); 
    for s in ('أ','ب'): g.fill('#ns',s); g.press('#ns','Enter'); g.clock.run_for(60)
    g.click('[data-a=rep][data-v=w]'); g.click('.sh [data-a=ok]'); g.clock.run_for(500); ok('خطوات فرعية','0/2' in g.locator('.bar').first.inner_text(),g.locator('.bar').first.inner_text())
    g.locator('.bar .bar-c').first.click(); g.clock.run_for(400); g.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); ok('المتكررة تصنع التالية',g.locator('[data-g=soon] .bar').count()==2,g.locator('[data-g=soon]').inner_text())
    swipe(g,'.bar[data-id]',120); ok('سحب عكسي يفتح الأزرار',g.locator('.bar.open').count()==1); g.click('.bar.open [data-a=t-del]'); g.clock.run_for(300); ok('حذف مهمة',g.locator('#toast.on').inner_text().startswith('حُذفت')); g.click('#toast button'); g.clock.run_for(300)
    # عادات
    go(g,'habits'); n=g.locator('.bar.h').count(); ok('عادات البداية',n==3,n)
    w='.bar.h:has-text("شرب الماء")'; swipe(g,w,-150); ok('سحب يضيف كوباً','1/8' in g.locator(w).inner_text(),g.locator(w).inner_text())
    swipe(g,w,-180,1200,12); t=g.locator(w).inner_text(); m=int(re.search(r'(\d+)/8',t)[1]); ok('سحب بطيء يحدد الكمية',m in(4,5,6),t)
    g.click(w+' .bar-t'); g.clock.run_for(400); g.click('.sh [data-a=full]'); g.clock.run_for(600); ok('حلقة 8/8',g.locator('.hv').inner_text()=='8'); g.click('.sh [data-a=memo]'); g.clock.run_for(400); g.fill('#memo','بعد الرياضة <b>'); g.click('.moods button >> nth=3'); g.click('.sh:last-of-type [data-a=ok]'); g.clock.run_for(400); ok('الملاحظة محفوظة ومؤمّنة','بعد الرياضة <b>' in g.locator('.mm').inner_text()); g.screenshot(path='/tmp/hab2.png')
    g.click('.sh [data-a=stat]'); g.clock.run_for(400); g.screenshot(path='/tmp/stat2.png'); g.keyboard.press('Escape'); g.clock.run_for(400); g.keyboard.press('Escape'); g.clock.run_for(400); ok('Escape يغلق',g.locator('.sh').count()==0)
    # عادة خاصة
    g.click('#fab'); g.clock.run_for(400); g.click('[data-a=own]'); g.clock.run_for(400); g.fill('#hn','حفظ قصيدة'); g.click('[data-a=goal]'); g.clock.run_for(400); g.click('.sh:last-of-type [data-a=n]'); g.clock.run_for(400)
    for k in '15': g.click(f'.keys [data-v="{k}"]')
    g.click('.keys .ok'); g.clock.run_for(400); g.click('.sh:last-of-type .chips [data-v="صفحة"]'); g.click('.sh:last-of-type [data-a=ok]'); g.clock.run_for(400); g.click('[data-a=days]'); g.clock.run_for(400); g.click('.sh:last-of-type [data-v=nw]'); g.clock.run_for(50); g.click('.sh:last-of-type [data-a=ok]'); g.clock.run_for(400); g.click('[data-a=rem]'); g.clock.run_for(100); g.screenshot(path='/tmp/form2.png'); g.click('.sh.form > section [data-a=ok]'); g.clock.run_for(500); ok('عادة خاصة',g.locator('.bar.h:has-text("حفظ قصيدة")').count()==1 and '/15 صفحة' in g.locator('.bar.h:has-text("حفظ قصيدة")').inner_text())
    # رؤية
    go(g,'vision'); g.click('[data-a=v-new] >> nth=0'); g.clock.run_for(400); g.click('.sh [data-a=own]'); g.clock.run_for(500); g.fill('#gn','أتعلم الإنجليزية'); g.fill('#gw','لعملي'); g.click('.mg [data-v="0"]'); g.click('.mg [data-v="11"]'); g.fill('#gs','الأصوات\nألف كلمة\nمحادثة\nاختبار'); g.click('[data-a=spread]'); g.clock.run_for(100); ok('التوزيع على الأشهر',g.eval_on_selector_all('select[data-m]','e=>e.map(x=>x.value)')==['0','3','6','9'],g.eval_on_selector_all('select[data-m]','e=>e.map(x=>x.value)')); g.click('.sh [data-a=ok]'); g.clock.run_for(500); ok('الهدف على العجلة',g.locator('.wheel g.hit[data-a=v-goal]').count()==1 and g.locator('.mc').count()==12)
    g.click('.note[data-a=v-move]'); g.clock.run_for(400); ok('نقل المتأخر',g.locator('.mc[data-m="11"] .st1').count()==4)
    g.click('.mc[data-m="11"] .bar-t >> nth=0'); g.clock.run_for(400); g.click('.sh [data-a=task]'); g.clock.run_for(500); go(g,'tasks'); ok('الخطوة صارت مهمة',g.locator('.bar >> text=الأصوات').count()==1); g.locator('.bar:has-text("الأصوات") .bar-c').click(); g.clock.run_for(400); go(g,'vision'); ok('إنجازها يملأ الهدف',g.locator('.st1.done').count()==1 and '25%' in g.locator('.wy').text_content(),g.locator('.wy').text_content())
    # أهداف رقمية وهدف من عادة
    g.click('#fab'); g.clock.run_for(400); g.click('.sh .opts [data-v="0"]'); g.clock.run_for(500); g.click('.sh.form .mg [data-v="0"]'); g.click('.sh.form .mg [data-v="11"]'); g.click('.sh.form [data-a=ok]'); g.clock.run_for(500); B='.gb:has-text("أقرأ 12")'; ok('هدف رقمي جاهز','0/12 كتاب' in g.locator(B).inner_text(),g.locator(B).inner_text())
    swipe(g,B,-150); g.clock.run_for(400); g.click('.keys [data-v="3"]'); g.click('[data-a=ps]'); g.click('.keys .ok'); g.clock.run_for(400); ok('السحب يفتح الأرقام ويملأ الهدف','3/12' in g.locator(B).inner_text(),g.locator(B).inner_text())
    g.locator(B+' .bar-t').click(); g.clock.run_for(400); g.click('.sh.habit [data-a=plus]'); g.clock.run_for(200); ok('حلقة الهدف',g.locator('.sh.habit .hv').inner_text()=='4'); g.click('.sh.habit [data-a=add]'); g.clock.run_for(400); ok('الرقم المحفوظ يظهر',g.locator('.pres [data-a=pn]').count()==1); g.click('.pres [data-a=pn]'); g.clock.run_for(400); ok('يزيد بالمحفوظ',g.locator('.sh.habit .hv').inner_text()=='7',g.locator('.sh.habit .hv').inner_text()); g.click('#toast button'); g.clock.run_for(300); ok('تراجع الهدف',g.locator('.sh.habit .hv').inner_text()=='4'); g.keyboard.press('Escape'); g.clock.run_for(400)
    g.click('#fab'); g.clock.run_for(400); g.click('.sh [data-a=own]'); g.clock.run_for(500); g.fill('#gn','أشرب أكثر'); g.click('[data-a=how][data-v=hab]'); g.click('[data-a=hab]'); g.clock.run_for(400); g.click('.sh:last-of-type .opts button:has-text("شرب الماء")'); g.clock.run_for(400); g.click('[data-a=val]'); g.clock.run_for(400); g.click('.sh:last-of-type [data-a=n]'); g.clock.run_for(400)
    for k in '16': g.click(f'.keys [data-v="{k}"]')
    g.click('.keys .ok'); g.clock.run_for(400); g.click('.sh:last-of-type [data-a=ok]'); g.clock.run_for(400); g.click('.sh.form > section > .sh-b > [data-a=ok]'); g.clock.run_for(500); C='.gb:has-text("أشرب أكثر")'; ok('هدف يمتلئ من عادة','8/16 كوب' in g.locator(C).inner_text(),g.locator(C).inner_text())
    # مزاج، تقرير، مجموعات، إجازة
    go(g,'habits'); g.click('.top [data-a=mood]'); g.clock.run_for(400); g.click('.moods button >> nth=1'); g.click('.sh [data-a=ok]'); g.clock.run_for(400); ok('المزاج يظهر',g.locator('.md').inner_text()=='🙂'); g.click('[data-v=grid]'); g.clock.run_for(100); ok('المزاج في التقرير',g.locator('.mo:has-text("🙂")').count()==1); g.click('[data-a=rep][data-v=m]'); ok('تقرير الشهر',g.locator('.mrow').count()==4 and g.locator('.mrow').first.locator('.mdots button').count()==31); g.click('[data-a=rep][data-v=y]'); ok('تقرير السنة',g.locator('.yt tbody tr').count()==4)
    with g.expect_download() as dl: g.click('[data-a=rshare]')
    ok('التقرير صورة',open(dl.value.path(),'rb').read(4)==b'\x89PNG'); g.click('[data-a=htab][data-v=today]'); g.clock.run_for(100)
    g.click('.bar.h:has-text("حفظ قصيدة") .bar-t'); g.clock.run_for(400); g.click('.sh [data-a=edit]'); g.clock.run_for(600); g.click('[data-a=grp]'); g.clock.run_for(400); g.fill('#gx','<i>أدب'); g.click('.sh:last-of-type [data-a=ok]'); g.clock.run_for(400); g.click('[data-a=color]'); g.clock.run_for(400); g.click('.sh:last-of-type .cols >> nth=1 >> button >> nth=0'); g.clock.run_for(400); g.click('.sh.form > section > .sh-b > [data-a=ok]'); g.clock.run_for(500); g.click('[data-a=hrange]:has-text("أدب")'); g.clock.run_for(100); ok('مجموعة ولون',g.locator('.bar.h').count()==1 and '#FF5A5F' in g.locator('.bar.h').get_attribute('style') and g.locator('.fil i').count()==0); g.click('[data-a=hrange][data-v=any]')
    g.click('[data-a=h-order]'); g.clock.run_for(400); g.click('[data-a=vac]'); g.clock.run_for(100); g.keyboard.press('Escape'); g.clock.run_for(400); ok('وضع الإجازة','إجازة' in g.locator('#v .note').inner_text()); g.click('[data-a=h-order]'); g.clock.run_for(400); g.click('[data-a=vac]'); g.keyboard.press('Escape'); g.clock.run_for(400); ok('العودة من الإجازة',g.locator('#v .note').count()==0)
    # تذكير
    go(g,'remind'); g.fill('.quick input','حليب 2، خبز، طماطم 1 كغم'); g.press('.quick input','Enter'); g.clock.run_for(300); ok('ثلاثة أغراض في أقسامها',g.locator('.by').count()==3 and g.locator('.shop .card').count()==2); ok('بلا مبالغ',not re.search('سعر|د\\.ع|مبلغ',g.locator('#v').inner_text()))
    g.click('[data-a=b-when]'); g.clock.run_for(400); g.click('.sh .opts button >> nth=0'); g.clock.run_for(500); ok('تذكير القائمة','سأذكّرك اليوم 5:00 م' in g.locator('.note').inner_text(),g.locator('.note').inner_text())
    g.click('.ck >> nth=0'); g.clock.run_for(500); ok('اشتريته',g.locator('.by').count()==2 and g.locator('.again button').count()==1); g.click('.again button'); g.clock.run_for(300); ok('إعادته للقائمة',g.locator('.by').count()==3)
    g.click('[data-v=sub]'); g.clock.run_for(100); g.click('[data-a=s-new]'); g.clock.run_for(400); g.click('.sh [data-a=pre] >> nth=0'); g.fill('#ud','2026-12-27'); g.click('.sh [data-a=ok]'); g.clock.run_for(500); ok('اشتراك قريب',g.locator('.sub.hot').count()==1 and 'يومان' in g.locator('.sub').inner_text()); g.click('[data-a=s-ok]'); g.clock.run_for(300); ok('جدّدته ينقل شهراً','27 كانون الثاني' in g.locator('.sub').inner_text(),g.locator('.sub').inner_text())
    # مزامنة وجهاز ثانٍ
    g.clock.run_for(2500); g.wait_for_timeout(500); g.clock.run_for(500); ok('حُفظ في الخادم',g.get_attribute('#sync','data-s')=='ok',g.get_attribute('#sync','data-s'))
    h=ctx(b,1280,900); login(h,'ar1@t.io'); h.wait_for_selector('#nav'); h.clock.run_for(1500); h.wait_for_timeout(400); ok('جهاز ثانٍ بلا ترحيب',h.locator('.sh').count()==0); go(h,'habits'); ok('البيانات على الجهاز الثاني','8/8' in h.locator(w).inner_text()); go(h,'vision'); ok('الأهداف على الجهاز الثاني',h.locator('.gb').count()==3 and '4/12' in h.locator('.gb:has-text("أقرأ 12")').inner_text(),h.locator('.gbs').inner_text())
    g.reload(); g.clock.run_for(1200); g.wait_for_selector('#nav'); ok('يبقى بعد إعادة الفتح',g.locator('.sub').count()+g.locator('.by').count()>0)
    # انقطاع
    g.context.set_offline(True); g.clock.run_for(100); go(g,'tasks'); g.fill('.quick input','مهمة بلا إنترنت'); g.press('.quick input','Enter'); g.clock.run_for(1500); ok('حالة بلا إنترنت',g.get_attribute('#sync','data-s')=='off'); g.context.set_offline(False); g.evaluate("dispatchEvent(new Event('online'))"); g.wait_for_timeout(500); g.clock.run_for(1500); g.wait_for_timeout(300); ok('رُفعت بعد العودة',g.get_attribute('#sync','data-s')=='ok'); h.evaluate("dispatchEvent(new Event('online'))"); h.wait_for_timeout(400); h.clock.run_for(500); go(h,'tasks'); ok('وصلت للجهاز الثاني',h.locator('.bar >> text=مهمة بلا إنترنت').count()==1)
    # إعدادات، كود
    g.click('[data-a=settings]'); g.clock.run_for(400); ok('مدة التجربة','تجربة تنتهي بعد' in g.locator('.pill').first.inner_text(),g.locator('.pill').first.inner_text()); g.click('[data-a=theme][data-v=dark]'); g.clock.run_for(200); g.screenshot(path='/tmp/dark.png'); g.keyboard.press('Escape'); g.clock.run_for(400); go(g,'habits'); g.screenshot(path='/tmp/dark2.png')
    # أدمن
    a=ctx(b,1100,900); login(a,'boss@test.io'); a.wait_for_selector('#adm .ag'); ok('الأدمن لوحة فقط',a.locator('#nav').count()==0 and a.locator('.ak b').first.inner_text()=='1',a.locator('.ak b').first.inner_text()); a.screenshot(path='/tmp/adm1.png'); a.click('[data-v=acc]'); a.wait_for_selector('.ac'); a.screenshot(path='/tmp/adm2.png'); a.click('[data-v=code]'); a.wait_for_selector('[data-a=new]'); a.click('[data-a=new]'); a.clock.run_for(400); a.fill('#kl','تجربة'); a.click('.sh [data-a=ok]'); a.wait_for_selector('.code'); code=a.locator('.code').inner_text(); a.keyboard.press('Escape'); a.clock.run_for(400); a.screenshot(path='/tmp/adm3.png')
    g.click('[data-a=settings]'); g.clock.run_for(400); g.click('text=لدي كود تفعيل'); g.fill('#cd','AAAA-BBBB'); g.click('.sh [data-a=redeem]'); g.wait_for_timeout(300); ok('كود خطأ','غير صحيح' in g.locator('.sh .err').inner_text()); g.fill('#cd',code.lower()); g.click('.sh [data-a=redeem]'); g.wait_for_timeout(600); g.clock.run_for(500); g.click('[data-a=settings]'); g.clock.run_for(400); ok('تفعيل دائم','مفعّل دائماً' in g.locator('.pill').first.inner_text(),g.locator('.pill').first.inner_text())
    g.click('.sh [data-a=fb]'); g.clock.run_for(400); g.fill('#ft','<img src=x onerror=alert(1)> رائع'); g.click('.sh:last-of-type [data-a=ok]'); g.wait_for_timeout(400); a.click('[data-v=note]'); a.wait_for_selector('.nt'); ok('الملاحظة تصل بلا حقن',a.locator('.nt img').count()==0 and 'رائع' in a.locator('.nt').inner_text())
    # إيقاف ثم قراءة فقط
    a.click('[data-v=acc]'); a.wait_for_selector('.ac'); a.click('.ac'); a.clock.run_for(400); a.click('.sh [data-v=stopped]'); a.clock.run_for(400); a.click('.sh [data-a=yes]'); a.wait_for_timeout(400); g.keyboard.press('Escape'); g.clock.run_for(400); g.evaluate("dispatchEvent(new Event('mh-me'))"); g.wait_for_timeout(400); g.clock.run_for(400); go(g,'tasks'); g.fill('.quick input','ممنوع'); g.press('.quick input','Enter'); g.clock.run_for(500); ok('الموقوف يقرأ فقط','موقوف' in g.locator('.sh h2').inner_text() and g.locator('.bar >> text=ممنوع').count()==0)
    # إنجليزي
    e=ctx(b,390,844,loc='en-GB'); e.goto(U); e.evaluate("localStorage.mh_lang='en'"); login(e,'en@t.io'); e.wait_for_selector('.sh h2'); e.clock.run_for(400); e.click('[data-a=next]'); e.click('[data-a=done]'); e.clock.run_for(600); ok('الإنجليزية من اليسار',e.evaluate('document.documentElement.dir')=='ltr'); e.screenshot(path='/tmp/en1.png'); go(e,'habits'); swipe(e,'.bar.h',150); e.screenshot(path='/tmp/en2.png'); ok('لا عربي في الإنجليزية',not re.search('[\u0621-\u064a]',e.locator('body').inner_text()),re.findall('[\u0621-\u064a ]+',e.locator('body').inner_text())[:5]); ok('السحب معكوس لليسار','1/8' in e.locator('.bar.h').first.inner_text())
    # المساعد والصوت
    q=ctx(b); q.add_init_script("""window.SpeechRecognition=undefined;window.webkitSpeechRecognition=class{start(){setTimeout(()=>{const r=[Object.assign([{transcript:window.__say||'ذكرني أن أشتري الدواء غداً الساعة خمسة ونص العصر'}],{isFinal:true})];this.onresult({resultIndex:0,results:r});this.onend()},200)}stop(){}abort(){}}"""); login(q,'voice@t.io'); q.wait_for_selector('.sh h2'); q.click('[data-a=next]'); q.click('[data-a=done]'); q.clock.run_for(600)
    q.click('[data-a=chat]'); q.clock.run_for(700); x=q.locator('.cd2').inner_text(); ok('الصوت يصير مهمة بوقتها','أشتري الدواء' in x and 'غداً' in x and '5:30 م' in x,x); q.click('.cd2 [data-a=c-ok]'); q.clock.run_for(300)
    def say(t): q.fill('#ci',t); q.press('#ci','Enter'); q.clock.run_for(200); return q.locator('.ms1').last.inner_text()
    ok('المساعد يسجل العادة','3/8' in say('شربت ثلاثة أكواب ماء'),q.locator('.ms1').last.inner_text()); ok('المساعد يجيب عن الغد','أشتري الدواء' in say('ماذا عندي غداً؟')); ok('لا حقن في المحادثة',(say('<img src=x onerror=alert(1)>') or 1) and q.locator('.chat-l img').count()==0); ok('خارج نطاقه يعتذر','لا أجيب' in say('كيف حال الطقس؟')); q.keyboard.press('Escape'); q.clock.run_for(400); go(q,'tasks'); q.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); ok('المهمة في القائمة',q.locator('.bar >> text=أشتري الدواء').count()==1)
    # معاً: زوجان على هاتفين
    w2=ctx(b); login(w2,'wife@t.io'); w2.wait_for_selector('.sh h2'); w2.click('[data-a=next]'); w2.click('[data-a=done]'); w2.clock.run_for(600)
    go(q,'habits'); q.click('[data-a=htab][data-v=both]'); q.wait_for_timeout(300); q.clock.run_for(200); q.click('#v [data-a=tg-new] >> nth=0'); q.clock.run_for(400); q.fill('#gk','علي'); q.click('.sh [data-a=ok]'); q.wait_for_selector('.code'); inv=q.locator('.code').inner_text(); q.keyboard.press('Escape'); q.clock.run_for(400)
    q.click('[data-a=tg-add]'); q.clock.run_for(400); q.click('.sh [data-a=r][data-v="0"]'); q.wait_for_timeout(500); q.clock.run_for(600); ok('عادة مشتركة أُنشئت',q.locator('.tgh').count()==1 and q.locator('.tm').count()==1)
    w2.goto(U+'?j#join='+inv); w2.clock.run_for(1200); w2.wait_for_selector('#gc'); ok('رابط الدعوة يحمل الكود',w2.input_value('#gc')==inv); w2.fill('#gk','<b>زهراء</b>'); w2.click('.sh [data-a=ok]'); w2.wait_for_timeout(500); w2.clock.run_for(500); w2.click('[data-a=tg-take]'); w2.clock.run_for(300); go(w2,'habits'); w2.click('[data-a=htab][data-v=today]'); w2.click('.bar.h:has-text("نمشي معاً") .bar-c'); w2.clock.run_for(3000); w2.wait_for_timeout(600); w2.clock.run_for(500)
    q.clock.run_for(31000); q.wait_for_timeout(500); q.clock.run_for(300); t=q.locator('.tgh').inner_text(); ok('كلٌّ يرى تقدم الآخر','30/30' in t and '0/30' in t and '<b>زهراء</b>' in t,t); q.click('.tm [data-a=h-done]'); q.clock.run_for(400); ok('معاً يوم','معاً يوم' in q.locator('.tgh').inner_text(),q.locator('.tgh').inner_text()); q.click('.chr button >> nth=1'); q.wait_for_timeout(300); w2.click('[data-a=htab][data-v=both]'); w2.clock.run_for(31000); w2.wait_for_timeout(500); w2.clock.run_for(200); ok('التشجيع يصل','علي' in w2.locator('.got').inner_text())
    # الربط بصَرح: نافذة يفتحها موقع صَرح
    import http.server,threading,base64
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(s): s.send_response(200); s.send_header('content-type','text/html'); s.end_headers(); s.wfile.write(b'<button onclick="p=window.open(U,\'m\');setInterval(()=>p.postMessage({type:\'sarh:session\',token:T},\'http://127.0.0.1:4180\'),300)">x</button><script>addEventListener("message",e=>{window.R=e.data});</script>')
        def log_message(s,*a): pass
    hs=http.server.ThreadingHTTPServer(('127.0.0.1',4190),H); threading.Thread(target=hs.serve_forever,daemon=True).start(); j=base64.urlsafe_b64encode(json.dumps({'sub':'22222222-0000-0000-0000-000000000009'}).encode()).decode().rstrip('=')
    o=w2.context.new_page(); o.goto('http://127.0.0.1:4190/'); o.evaluate(f"window.U='http://127.0.0.1:4180/sarh-link.html?x';window.T='h.{j}.good'")
    with o.expect_popup() as pp: o.click('button')
    v=pp.value; v.wait_for_selector('.sh h2'); v.wait_for_timeout(700); v.clock.run_for(500); v.click('.sh [data-a=ok]'); v.wait_for_selector('.sh [data-a=end]'); o.wait_for_timeout(200); ok('ترخيص صَرح يفعّل محور','مفعّل لك دائماً' in v.locator('.sh').inner_text() and o.evaluate('R.licence')=='lifetime',v.locator('.sh').inner_text())
    # حذف الحساب
    e.click('[data-a=settings]'); e.clock.run_for(400); e.click('.sh [data-a=kill]'); e.clock.run_for(400); e.click('.sh [data-a=yes]'); e.wait_for_selector('.au'); a.click('[data-v=num]'); a.click('[data-a=re]'); a.wait_for_timeout(500); ok('حذف الحساب من الخادم',a.locator('.ak b').first.inner_text()=='3',a.locator('.ak b').first.inner_text())
    for n,x in (('ar',g),('ar2',h),('adm',a),('en',e),('صوت',q),('معاً',w2)): ok('لا أخطاء '+n,not x.errs,x.errs[:3])
    b.close()
f=[n for c,n in R if not c]; print(len(R)-len(f),'/',len(R),f)
