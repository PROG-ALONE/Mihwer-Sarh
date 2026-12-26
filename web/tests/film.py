"""يسجّل قصة هدف فيديو في الزمن الحقيقي ويتحقق من الملف. يحتاج خادم التطوير على 4300"""
import subprocess,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']); c=b.new_context(viewport={'width':390,'height':844},locale='ar',service_workers='block'); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); g.goto('http://127.0.0.1:4300/'); g.wait_for_timeout(900); g.click('[data-a=demo]'); g.wait_for_timeout(1500); g.click('#nav [data-v=vision]'); g.wait_for_timeout(1500); g.click('.nsky-g button >> nth=2'); g.wait_for_timeout(600); req=[]; g.on('request',lambda r:req.append(r.url) if '4300' not in r.url and not r.url.startswith(('blob','data')) else 0); g.click('[data-a=story]'); g.wait_for_selector('#story')
    with g.expect_download(timeout=240000) as d: g.click('[data-y=vid]')
    f='/tmp/story.'+d.value.suggested_filename.split('.')[-1]; d.value.save_as(f); print(d.value.suggested_filename,'طلبات خارجية:',len(req)); b.close()
print(subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_type,codec_name,width,height:format=size,duration','-of','compact',f],capture_output=True,text=True).stdout)
