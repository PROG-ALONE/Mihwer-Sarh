"""يطابق نصوص src/deen.ts على كتب الحديث. python tools/adhkar.py مجلد فيه bukhari.json و muslim.json و abudawud.json و tirmidhi.json (github.com/AhmedBaset/hadith-json)"""
import json,re,sys
def norm(s):
    s=re.sub('[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]','',s); s=re.sub('[إأآٱ]','ا',s)
    for a,b in(('ى','ي'),('ة','ه'),('ؤ','و'),('ئ','ي')): s=s.replace(a,b)
    return re.sub(' +',' ',re.sub('[^\u0621-\u064a ]',' ',s)).strip()
B={'البخاري':'bukhari','مسلم':'muslim','أبي داود':'abudawud','الترمذي':'tirmidhi'}; T={k:[norm(h['arabic']) for h in json.load(open(f'{sys.argv[1]}/{v}.json'))['hadiths']] for k,v in B.items()}
s=open('src/deen.ts').read(); bad=0; r=open('src/rise.ts').read(); U=re.search(r"const UMM = '([^']+)'",r).group(1); m=open('src/miss.ts').read()
xs=re.findall(r"t: '([^']+)', n: \d+, s: '([^']+)'",s)+re.findall(r"src\('([^']+)', '([^']+)'\)",s)
xs+=[(a,U if b=='UMM' else b.strip("'")) for a,b in re.findall(r"s: '([^']+)', src: ('[^']+'|UMM)",r)]+re.findall(r'<blockquote>([^<]+)<small>([^<]+)</small>',m)
xs+=re.findall(r'<blockquote>([^<]+)<small>([^<]+)</small>',open('src/worship.ts').read())
for t,src in xs:
    q=norm(t); books=[k for k in B if k in src.replace('والترمذي','الترمذي').replace('الترمذي','الترمذي')]; hit=[k for k in books if any(q in h for h in T[k])]; bad+=not hit; print('PASS' if hit else 'FAIL',hit or books,q[:70])
sys.exit(bad>0)
