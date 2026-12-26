"""صورتا المدينة للخلفية الاحتياطية وللمشاركة، من مشهد التطبيق نفسه. python tools/shots.py (يحتاج vite dev على 4300)"""
from playwright.sync_api import sync_playwright as P
import subprocess
with P() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for n,w,h,k in(('world',540,960,2),('og',1200,630,1)):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=k,locale='ar',service_workers='block',timezone_id='Asia/Baghdad'); g=c.new_page(); g.clock.set_fixed_time('2026-12-26T16:35:00+03:00'); g.goto('http://127.0.0.1:4300/'); g.wait_for_timeout(5000)
        g.add_style_tag(content='.au-b{visibility:hidden}'+('.au-t0{visibility:hidden}' if n=='world' else '.au{justify-content:start!important;padding-top:40px!important}.au-t0{zoom:1.5}')); g.wait_for_timeout(300); g.screenshot(path=f'/tmp/{n}.png')
subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/world.png','-q:v','74','public/world.webp']); subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/og.png','-q:v','3','public/og.jpg'])
