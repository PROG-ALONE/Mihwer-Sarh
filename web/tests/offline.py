"""يفتح نسخة الإنتاج ثم يقطع الشبكة ويعيد فتحها. يحتاج: npm run build && npx vite preview --port 4173"""
from playwright.sync_api import sync_playwright as P
with P() as p:
    b = p.chromium.launch(channel='chrome'); c = b.new_context(); g = c.new_page(); g.goto('http://127.0.0.1:4173/'); g.wait_for_timeout(2500)
    c.set_offline(True); g.goto('http://127.0.0.1:4173/'); g.click('[data-a=demo]'); assert g.locator('#road li').count() > 6; print('PASS بلا إنترنت')
