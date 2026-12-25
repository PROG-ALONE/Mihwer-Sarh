// يأخذ نص الآيات من حزمة quran-json كما هو: node tools/quran.mjs package/dist/quran.json
import fs from 'node:fs'; const q = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), v = (s, a, b) => q[s - 1].verses.slice(a - 1, b).map(x => x.text);
fs.writeFileSync('src/ayat.json', JSON.stringify({ kursi: v(2, 255, 255), baqara: v(2, 285, 286), ikhlas: v(112, 1, 4), falaq: v(113, 1, 5), nas: v(114, 1, 6) }, null, 1));
