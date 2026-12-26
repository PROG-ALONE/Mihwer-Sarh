"""السؤال الذي ينتظر جواباً: وضوء ثم صلاة ثم أذكار، وأزرار الإشعار، والجدول. python tests/ask.py (يحتاج serve.sh)"""
import sys
from playwright.sync_api import sync_playwright as P
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('PASS' if c else 'FAIL',n,'' if c else x)
with P() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1.4,locale='ar',service_workers='block',timezone_id='Asia/Baghdad'); g=c.new_page(); E=[]; g.on('pageerror',lambda e:E.append(str(e)))
    U='http://127.0.0.1:4180/?noscene'; g.clock.install(time='2026-12-26T15:10:00+03:00'); g.goto(U); g.clock.run_for(500); g.fill('[name=m]','ask@t.io'); g.click('[type=submit]'); g.wait_for_selector('[name=c]'); g.fill('[name=c]','123456'); g.click('[type=submit]'); g.wait_for_selector('.sh',timeout=20000)
    g.click('.sh [data-a=who]'); g.click('.sh [data-a=next]'); g.click('.sh [data-a=done]'); g.clock.run_for(1000); T=lambda: g.locator('.must h2').inner_text() if g.locator('.must').count() else ''
    g.clock.fast_forward(61000); g.clock.run_for(300); ok('يسأل عن الوضوء وقت العصر','وضوء' in T(),T()); g.keyboard.press('Escape'); g.mouse.click(195,30); g.clock.run_for(500); ok('لا تُغلق إلا بجواب',g.locator('.must').count()==1 and g.locator('.must [data-x]').count()==0); g.screenshot(path='/tmp/q0.png')
    n0=0; g.click('.must [data-a=w1]'); g.clock.run_for(1500); ok('الأذكار بعد الوضوء','المساء' in T(),T()); g.screenshot(path='/tmp/q1.png'); g.click('.must [data-a=d0]'); g.clock.run_for(1500); ok('الصلاة تنتظر 12 دقيقة بعد الوضوء',T()=='',T())
    g.clock.fast_forward(13*60000); g.clock.run_for(300); ok('ثم يسأل عن الصلاة','صليت' in T(),T()); g.screenshot(path='/tmp/q2.png'); g.click('.must [data-a=p0]'); g.clock.run_for(1500); g.clock.fast_forward(16*60000); g.clock.run_for(300); ok('ويعود بعد التأجيل',T()!='',T()); s=T(); g.click('.must [data-a='+('p0' if 'صليت' in s else 'd1')+']'); g.clock.run_for(1500)
    pts=g.locator('.pl0[data-a=pts] b').inner_text(); ok('نقاط الوضوء بلا نسبة',int(pts)>=3,pts)
    g.evaluate("location.hash='#do=p1:2026-12-26:a'"); g.clock.run_for(800); ok('زر الإشعار يسجل الصلاة',g.locator('.st.pray.done').count()==1); g.evaluate("location.hash='#do=p1:2026-12-20:f'"); g.clock.run_for(400); ok('ولا يسجل يوماً آخر',g.locator('.st.pray.done').count()==1)
    print('أخطاء',E); ok('بلا أخطاء',not E)
sys.exit(bad>0)
